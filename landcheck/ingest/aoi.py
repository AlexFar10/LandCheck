"""Areas of interest for county-wide layers: the pinned outline and the grid cells it keeps.

The outline is ANCPI's official county boundary. ANCPI publishes it under CC BY 4.0 through its
INSPIRE service for administrative units (docs/galati/sources/ancpi-inspire-au.md). Every county
layer is cut to it, so all layers share the same edge.

Usage, once per outline version (from the repo root):
    python -m landcheck.ingest.aoi --county raw/county-172.geojson --uats raw/uat-172.geojson \
        --siruta raw/siruta_s1_2026.csv --out config/aoi

Writes galati-county.geojson, the outline, and galati-uats.geojson, the 65 administrative units
(UAT) with their official names and SIRUTA codes. Both record their source, version and input
checksums. The commands that build layers read the outline with load_aoi() and pick their cells
with cells_in_aoi().

Rule for grid layers: a cell belongs to the area when at least half of it lies inside the
outline. That is the share min_valid_share asks for (config/grid.yaml), so a cell on the edge is
never kept with less than half of it in the county.
"""

from __future__ import annotations

import argparse
import csv
import io
import json
import re
import sys
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import geopandas as gpd
import numpy as np
import shapely
from shapely.geometry import shape
from shapely.geometry.base import BaseGeometry

from landcheck.dataset_files import canonical_json
from landcheck.grid import Grid
from landcheck.ingest.cems import METRIC_CRS, IngestError, clean, geojson_geometry, sha256_file

AOI_DIR = Path(__file__).resolve().parents[2] / "config" / "aoi"
COUNTY_AOI = AOI_DIR / "galati-county.geojson"
COUNTY_UATS = AOI_DIR / "galati-uats.geojson"

COUNTY_CODE = "172"  # ANCPI national code and SIRUTA code of Galați County
SERVICE_URL = "https://geoportal.ancpi.ro/inspireview/rest/services/AU/AU_View/MapServer"
SOURCE_URL = (
    "https://geoportal.ancpi.ro/inspiredownload/rest/directories/arcgisforinspire/AU/"
    "AU_Download_MapServer/Main_ATOM_AU.xml"
)
LICENCE = "CC BY 4.0, https://creativecommons.org/licenses/by/4.0/"
ATTRIBUTION = (
    "Administrative boundaries: Agenția Națională de Cadastru și Publicitate Imobiliară (ANCPI), "
    "INSPIRE Administrative Units, CC BY 4.0."
)
SIRUTA_ATTRIBUTION = "Names and codes: Institutul Național de Statistică (INS), SIRUTA, CC BY 4.0."
REQUIRED = ("aoi_id", "name", "source_name", "source_version", "source_url", "licence",
            "attribution", "raw_sha256")

# Romanian letters with a cedilla, as older registers write them, to the comma-below letters.
CEDILLA = str.maketrans("ŞşŢţ", "ȘșȚț")


@dataclass(frozen=True)
class Aoi:
    aoi_id: str
    name: str
    geometry: BaseGeometry  # WGS84
    metric: BaseGeometry  # EPSG:32635
    properties: dict[str, Any]
    sha256: str  # of the committed file

    def provenance(self) -> dict[str, Any]:
        """What a layer's manifest records about the outline it was cut to."""
        return {
            "aoi_id": self.aoi_id,
            "aoi_sha256": self.sha256,
            "aoi_source_version": self.properties["source_version"],
            "aoi_cell_rule": "a cell is kept when at least half of its area is inside the outline",
        }


def load_aoi(path: Path = COUNTY_AOI) -> Aoi:
    """Read one outline file and check it. Raises IngestError on anything unexpected."""
    if not path.is_file():
        raise IngestError(f"missing area of interest: {path}")
    data = json.loads(path.read_text(encoding="utf-8"))
    features = data.get("features", [])
    if data.get("type") != "FeatureCollection" or len(features) != 1:
        raise IngestError(f"{path.name}: expected exactly one outline, found {len(features)}")
    props = features[0].get("properties") or {}
    missing = [key for key in REQUIRED if not props.get(key)]
    if missing:
        raise IngestError(f"{path.name}: missing properties {', '.join(missing)}")
    geom = shape(features[0]["geometry"])
    if geom.geom_type not in ("Polygon", "MultiPolygon") or not geom.is_valid or geom.is_empty:
        raise IngestError(f"{path.name}: the outline is not a valid polygon")
    metric = gpd.GeoSeries([geom], crs="EPSG:4326").to_crs(METRIC_CRS).iloc[0]
    return Aoi(
        aoi_id=props["aoi_id"],
        name=props["name"],
        geometry=geom,
        metric=metric,
        properties=props,
        sha256=sha256_file(path),
    )


def cells_in_aoi(grid: Grid, aoi: Aoi, min_share: float = 0.5) -> list[str]:
    """IDs of the grid cells with at least `min_share` of their area inside the outline, in the
    grid's row order. An outline that sticks out of the grid extent is an error, because its
    cells there could never be built."""
    if grid.crs != METRIC_CRS:
        raise IngestError(f"the outline is measured in {METRIC_CRS}, the grid is in {grid.crs}")
    min_x, min_y, max_x, max_y = aoi.metric.bounds
    ex0, ey0, ex1, ey1 = grid.extent_m
    if min_x < ex0 or min_y < ey0 or max_x > ex1 or max_y > ey1:
        raise IngestError(f"{aoi.aoi_id} reaches outside the grid {grid.grid_id}")
    ids = list(grid.cells_in_bbox_m(aoi.metric.bounds))
    size = grid.cell_size_m
    lower_left = np.array([grid.cell_origin(cell) for cell in ids], dtype=np.float64)
    boxes = shapely.box(
        lower_left[:, 0], lower_left[:, 1], lower_left[:, 0] + size, lower_left[:, 1] + size
    )
    shapely.prepare(aoi.metric)
    share = shapely.contains_properly(aoi.metric, boxes).astype(np.float64)
    edge = (share == 0) & shapely.intersects(aoi.metric, boxes)
    share[edge] = shapely.area(shapely.intersection(boxes[edge], aoi.metric)) / size**2
    return [cell for cell, value in zip(ids, share) if value >= min_share]


def display_name(official: str) -> str:
    """'MUNICIPIUL GALAŢI' -> 'Galați', 'BEREŞTI-MERIA' -> 'Berești-Meria'."""
    name = re.sub(r"^(MUNICIPIUL|ORAŞUL|ORAŞ|ORAȘUL|ORAȘ|COMUNA)\s+", "", official.strip())
    return name.translate(CEDILLA).title()


def unit_kind(official: str) -> str:
    if official.startswith("MUNICIPIUL "):
        return "municipality"
    if re.match(r"^ORA[ŞȘ](UL)? ", official):
        return "town"
    return "commune"


def read_siruta(path: Path) -> dict[str, dict[str, str]]:
    """SIRUTA rows of the county's administrative units (NIV 2), by SIRUTA code."""
    text = path.read_text(encoding="utf-8-sig")
    rows = csv.DictReader(io.StringIO(text), delimiter=";")
    if rows.fieldnames is None or not {"SIRUTA", "DENLOC", "SIRSUP", "NIV"} <= set(rows.fieldnames):
        raise IngestError(f"{path.name}: not a SIRUTA file")
    return {r["SIRUTA"]: r for r in rows if r["NIV"] == "2" and r["SIRSUP"] == COUNTY_CODE}


def _feature_collection(features: list[dict[str, Any]]) -> bytes:
    return canonical_json({"type": "FeatureCollection", "features": features})


def build(county: Path, uats: Path, siruta: Path, out: Path) -> dict[str, Any]:
    """Write the outline and the administrative units. Refuses to overwrite either file."""
    targets = [out / COUNTY_AOI.name, out / COUNTY_UATS.name]
    existing = [t.name for t in targets if t.exists()]
    if existing:
        raise IngestError(f"already exists: {', '.join(existing)}. Remove it to rebuild.")
    county_data = json.loads(county.read_text(encoding="utf-8"))
    rows = county_data.get("features", [])
    if len(rows) != 1 or str(rows[0]["properties"].get("nationalCode")) != COUNTY_CODE:
        raise IngestError(f"{county.name}: expected the one unit with national code {COUNTY_CODE}")
    outline = clean(shapely.make_valid(shape(rows[0]["geometry"])))
    if outline is None:
        raise IngestError(f"{county.name}: the outline has no area")
    version = str(rows[0]["properties"].get("id_versionId") or "")
    if not re.fullmatch(r"\d{14}", version):
        raise IngestError(f"{county.name}: no version in id_versionId")
    area = float(gpd.GeoSeries([outline], crs="EPSG:4326").to_crs(METRIC_CRS).area.iloc[0])
    built_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    common = {
        "source_version": f"{version[:4]}-{version[4:6]}-{version[6:8]}",
        "source_url": SOURCE_URL,
        "licence": LICENCE,
        "built_at": built_at,
    }

    units = json.loads(uats.read_text(encoding="utf-8")).get("features", [])
    names = read_siruta(siruta)
    unit_features = []
    for unit in units:
        code = str(unit["properties"]["nationalCode"])
        if code not in names:
            raise IngestError(f"administrative unit {code} is not in the SIRUTA list")
        official = names[code]["DENLOC"].strip()
        geom = clean(shapely.make_valid(shape(unit["geometry"])))
        if geom is None:
            raise IngestError(f"administrative unit {code} has no area")
        unit_features.append(
            {
                "type": "Feature",
                "id": code,
                "geometry": geojson_geometry(geom),
                "properties": {
                    "siruta": code,
                    "name": display_name(official),
                    "official_name": official,
                    "kind": unit_kind(official),
                },
            }
        )
    if len(unit_features) != len(names):
        raise IngestError(f"{len(unit_features)} units with a boundary, {len(names)} in SIRUTA")
    unit_features.sort(key=lambda f: int(f["id"]))

    out.mkdir(parents=True, exist_ok=True)
    targets[0].write_bytes(
        _feature_collection(
            [
                {
                    "type": "Feature",
                    "id": "galati-county",
                    "geometry": geojson_geometry(outline),
                    "properties": {
                        **common,
                        "aoi_id": f"galati-county-ancpi-{version[:8]}",
                        "name": "Galați County",
                        "nuts": "RO224",
                        "national_code": COUNTY_CODE,
                        "source_name": "ANCPI, INSPIRE Administrative Units, 2nd order",
                        "service_url": f"{SERVICE_URL}/6",
                        "attribution": ATTRIBUTION,
                        "raw_sha256": sha256_file(county),
                        "area_ha": round(area / 10_000, 1),
                    },
                }
            ]
        )
    )
    collection = {
        "type": "FeatureCollection",
        "properties": {
            **common,
            "source_name": "ANCPI, INSPIRE Administrative Units, 3rd order; INS, SIRUTA",
            "service_url": f"{SERVICE_URL}/5",
            "attribution": f"{ATTRIBUTION} {SIRUTA_ATTRIBUTION}",
            "raw_sha256": sha256_file(uats),
            "siruta_sha256": sha256_file(siruta),
        },
        "features": unit_features,
    }
    targets[1].write_bytes(canonical_json(collection))
    return {"area_ha": round(area / 10_000, 1), "units": len(unit_features), "version": version}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=(__doc__ or "").split("\n")[0])
    parser.add_argument("--county", type=Path, required=True)
    parser.add_argument("--uats", type=Path, required=True)
    parser.add_argument("--siruta", type=Path, required=True)
    parser.add_argument("--out", type=Path, default=AOI_DIR)
    args = parser.parse_args(argv)
    try:
        result = build(args.county, args.uats, args.siruta, args.out)
    except (IngestError, OSError, KeyError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    print(json.dumps(result))
    return 0


if __name__ == "__main__":
    sys.exit(main())
