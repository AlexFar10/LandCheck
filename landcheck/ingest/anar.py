"""Ingest the ANAR flood-hazard zones (1%, cycle II) for the Pechea pilot. Issue #37.

Usage:
    python -m landcheck.ingest.anar --raw data/anar --out datasets/pechea-anar-flood/v1

ANAR (Administratia Nationala "Apele Romane") publishes the Floods Directive hazard maps as
zipped File Geodatabases for all of Romania. No hazard is computed here: the polygons are ANAR's.
The command checks the pinned ZIP, reads the geodatabase with GDAL's OpenFileGDB driver, keeps
the polygons that touch the pilot area, cuts them to it, repairs invalid geometries, dissolves the
overlaps between them and simplifies the result to 1 m. Areas are measured in EPSG:32635. It writes
one layer in the shared format (docs/LAYER_FORMAT.md Section 5), the way cems.py does for the
Copernicus EMS products. Only the overlaps and the 1 m simplification change ANAR's geometry.

Coverage rule (AGENTS.md rule 1). The geodatabase gives only the hazard polygons, not the river
sectors that were modelled, so the layer's coverage is the polygons themselves. A click inside a
polygon is `observed`. A click anywhere else reads `no_coverage`, never "outside the flood zone".
The layer therefore stores no `not_observed` zones.
"""

from __future__ import annotations

import argparse
import json
import sys
import tempfile
import zipfile
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import geopandas as gpd
import shapely
from shapely.geometry import box
from shapely.geometry.base import BaseGeometry
from shapely.ops import unary_union

from landcheck.dataset_files import LayerFiles, write_dataset
from landcheck.ingest.cems import (
    METRIC_CRS,
    IngestError,
    area_ha,
    clean,
    feature_id,
    geojson_geometry,
    git_commit,
    sha256_file,
)

METHOD_VERSION = "anar-ingest-0.1"
DATASET_ID = "pechea-anar-flood"
DATASET_VERSION = "v1"
SOURCE_NAME = "ANAR flood-hazard zones, 1% probability, cycle II"
SOURCE_URL = "https://www.arcgis.com/home/item.html?id=80fd62722b334815aec9a889ef2e9f01"
PORTAL_URL = "https://anar-open-data-rowater.hub.arcgis.com/search?tags=natural%2520hazard%2520zones"
PORTAL_TITLE = "Descărcare Set de Date Hazard 1% - ciclul II"  # the portal item's own title
# The two credit lines go on the layer together (issue #37): the one ANAR's letter recommends
# (licence CC BY 4.0), and the older one from the dataset's own portal terms.
ATTRIBUTION = (
    f"Sursa: Administrația Națională \"Apele Române\", set de date «{PORTAL_TITLE}», "
    "licențiat sub CC BY 4.0. "
    "Datele aparțin Administrației Naționale \"Apele Române\" – http://www.rowater.ro/default.aspx"
)

PACKAGE = "NZ_HazardArea_1_Ciclul2.zip"
PACKAGE_SHA256 = "23923b10a45dbf78075141142e2ab9de229bf7e05880c914906b1c0ebdbef300"
PACKAGE_SIZE = 454_227_583
SOURCE_LAYER = "HazardArea"
EXPECTED_SOURCE_FEATURES = 535  # polygons for all of Romania
SOURCE_CRS = "EPSG:4258"  # ETRS89. Within about a metre of WGS84 here, so coordinates are kept
LAYER_ID = "flood_anar_hazard_1pct_cycle2"

# Pilot area: the union of the bounding boxes of the pilot-pechea/v4 layers' coverage
# (Pechea AOI03 and the Galati city ground layer), in WGS84 (west, south, east, north).
PILOT_BBOX = (27.611409, 45.389235, 28.211367, 45.740491)


@dataclass(frozen=True)
class Source:
    """What the pilot polygons must look like. Anything else stops the run."""

    category: str = "flood"
    probability_percent: float = 1.0


def read_geodatabase(gdb: Path) -> tuple[gpd.GeoDataFrame, int]:
    """The polygons that touch the pilot area, and the number of polygons in the whole layer."""
    import pyogrio

    info = pyogrio.read_info(gdb, layer=SOURCE_LAYER)
    gdf = gpd.read_file(gdb, layer=SOURCE_LAYER, bbox=PILOT_BBOX)
    crs = info["crs"]
    if crs != SOURCE_CRS:
        raise IngestError(f"{SOURCE_LAYER}: CRS is {crs}, expected {SOURCE_CRS}")
    # ETRS89 and WGS84 differ by about a metre in Romania. Not reprojected, recorded in the manifest.
    return gdf.set_crs("EPSG:4326", allow_override=True), int(info["features"])


def find_geodatabase(extract_dir: Path) -> Path:
    found = sorted(extract_dir.rglob("*.gdb"))
    if len(found) != 1:
        raise IngestError(f"expected exactly one .gdb in the package, found {len(found)}")
    return found[0]


def verify_package(raw_dir: Path) -> Path:
    path = raw_dir / PACKAGE
    if not path.is_file():
        raise IngestError(f"missing package: {path}")
    if path.stat().st_size != PACKAGE_SIZE:
        raise IngestError(f"{PACKAGE}: size {path.stat().st_size} != pinned {PACKAGE_SIZE}")
    digest = sha256_file(path)
    if digest != PACKAGE_SHA256:
        raise IngestError(f"{PACKAGE}: sha256 {digest} != pinned {PACKAGE_SHA256}")
    return path


def clip_and_repair(
    gdf: gpd.GeoDataFrame, bbox: tuple[float, float, float, float] = PILOT_BBOX
) -> tuple[list[tuple[int, BaseGeometry]], dict[str, Any]]:
    """Repair each polygon, cut it to the pilot area and keep the polygonal result.

    Returns (source featureId, geometry) pairs and the counts. A polygon that does not reach
    into the pilot area after the cut (its bounding box only touched it) is dropped."""
    window = box(*bbox)
    invalid = int((~gdf.geometry.is_valid).sum())
    area_before = area_ha(gdf.geometry)
    kept: list[tuple[int, BaseGeometry]] = []
    outside = 0
    for feature_id_, geom in zip(gdf["featureId"], gdf.geometry):
        if geom is None or geom.is_empty:
            outside += 1
            continue
        fixed = shapely.make_valid(geom) if not geom.is_valid else geom
        cut = clean(fixed.intersection(window))
        if cut is None:
            outside += 1
            continue
        kept.append((int(feature_id_), cut))
    bad = sum(not g.is_valid for _, g in kept)
    if bad:
        raise IngestError(f"{bad} geometries are still invalid after repair")
    area_after = area_ha(gpd.GeoSeries([g for _, g in kept], crs="EPSG:4326")) if kept else 0.0
    return kept, {
        "feature_count_in_pilot_bbox": len(gdf),
        "feature_count": len(kept),
        "dropped_outside_pilot_after_clip": outside,
        "invalid_geometries_repaired": invalid,
        "area_ha_before_repair_and_clip": round(area_before, 2),
        "area_ha_after_repair_and_clip": round(area_after, 2),
    }


SIMPLIFY_M = 1.0  # below the ~1 m ETRS89/WGS84 difference noted in the manifest


def merge_and_simplify(geoms: list[BaseGeometry]) -> list[BaseGeometry]:
    """Dissolve the overlaps between ANAR's polygons, simplify the result to SIMPLIFY_M metres
    and return its polygons. ANAR's polygons overlap where river sectors meet, so zones would
    draw twice and a click would find the same layer twice (review of #143)."""
    merged = unary_union(geoms)
    metric = gpd.GeoSeries([merged], crs="EPSG:4326").to_crs(METRIC_CRS)
    simple = metric.simplify(SIMPLIFY_M, preserve_topology=True).to_crs("EPSG:4326").iloc[0]
    if not simple.is_valid:
        simple = shapely.make_valid(simple)
    cleaned = clean(simple)
    if cleaned is None:
        raise IngestError("nothing left after merging and simplifying")
    parts = list(cleaned.geoms) if cleaned.geom_type == "MultiPolygon" else [cleaned]
    bad = sum(not p.is_valid for p in parts)
    if bad:
        raise IngestError(f"{bad} polygons are invalid after simplifying")
    return parts


def single_value(series, what: str) -> Any:
    values = sorted({v for v in series if v is not None and v == v}, key=str)
    if len(values) != 1:
        raise IngestError(f"expected one {what} among the pilot polygons, found {values}")
    return values[0]


def layer_meta() -> dict[str, Any]:
    return {
        "layer_id": LAYER_ID,
        "title": "Official flood-hazard zone, 1% probability (ANAR, cycle II)",
        "hazard_type": "flood_hazard_zone",
        "default_visible": False,
        "sensor": None,
        "source_name": SOURCE_NAME,
        "source_url": SOURCE_URL,
        "attribution": ATTRIBUTION,
        "meaning": (
            "Area that ANAR's hydraulic modelling shows would be covered by water in a flood "
            "with a 1% chance of happening in any year, about 1 in 100 years, as published for "
            "the Floods Directive (2007/60/EC), cycle II. It is a modelled scenario, not a "
            "flood that was observed."
        ),
        "limitations": [
            "A modelled scenario, not an observed flood and not a forecast.",
            "Not precise enough to design buildings, roads or other works; ANAR says local "
            "studies are needed for that.",
            "Only river sectors that ANAR rated as significant flood risk are mapped. A place "
            "outside the mapped zones can still flood, and the app shows it as no coverage.",
            "The date is the version date of ANAR's dataset record. The geodatabase does not "
            "give the date of the modelling.",
        ],
        "legend": [{"label": "Modelled 1% flood zone (ANAR)", "color": "#1d4ed8"}],
    }


def build_layer(gdf: gpd.GeoDataFrame, source_total: int, package_sha256: str = PACKAGE_SHA256,
                bbox: tuple[float, float, float, float] = PILOT_BBOX) -> LayerFiles:
    """Turn the polygons read from the geodatabase into the layer. Pure: no files are touched."""
    if len(gdf) == 0:
        raise IngestError("no ANAR polygon touches the pilot area")
    expected = Source()
    category = single_value(gdf["tOH_hazardCategory"], "tOH_hazardCategory")
    if category != expected.category:
        raise IngestError(f"hazard category is {category!r}, expected {expected.category!r}")
    probability = single_value(gdf["lOO_quantitative_probability"], "probability")
    if probability != expected.probability_percent:
        raise IngestError(f"probability is {probability}, expected {expected.probability_percent}")
    # One date for the layer (LAYER_FORMAT Section 2): ANAR's own version date of the records.
    versions = {pd_ts.date().isoformat() for pd_ts in gdf["beginLifespanVersion"]}
    if len(versions) != 1:
        raise IngestError(f"expected one beginLifespanVersion date, found {sorted(versions)}")
    observation_date = versions.pop()
    # The source category is kept verbatim. Pilot polygons all carry the same one.
    classification = single_value(gdf["tOH_specificHazardType"], "tOH_specificHazardType")

    geoms, stats = clip_and_repair(gdf, bbox)
    if not geoms:
        raise IngestError("no ANAR polygon reaches into the pilot area")
    source_ids = sorted(fid for fid, _ in geoms)
    area_sum = area_ha(gpd.GeoSeries([g for _, g in geoms], crs="EPSG:4326"))
    parts = merge_and_simplify([g for _, g in geoms])
    keyed = sorted(((feature_id(LAYER_ID, g), g) for g in parts), key=lambda t: t[0])
    ids = [k for k, _ in keyed]
    if len(set(ids)) != len(ids):
        raise IngestError("duplicate feature ids (identical geometries)")
    coverage = clean(unary_union([g for _, g in keyed]))
    if coverage is None:
        raise IngestError("empty coverage")

    props = {
        "layer_id": LAYER_ID,
        "hazard_type": "flood_hazard_zone",
        "classification": classification,
        "measurement": None,
        "unit": None,
        "observation_date": observation_date,
        "source_name": SOURCE_NAME,
        "source_url": SOURCE_URL,
        "coverage_status": "observed",
        "method_version": METHOD_VERSION,
        "dataset_version": DATASET_VERSION,
        "sample": False,
    }
    meta = {
        **layer_meta(),
        "observation_date": observation_date,
        "acquired_at_as_published": None,
        "source_package": PACKAGE,
        "source_package_sha256": package_sha256,
        "source_layer": SOURCE_LAYER,
        "invalid_geometries_repaired": stats["invalid_geometries_repaired"],
        "area_ha_before_repair": stats["area_ha_before_repair_and_clip"],
        "area_ha_after_repair": round(
            area_ha(gpd.GeoSeries([coverage], crs="EPSG:4326")), 2
        ),
        "provenance": {
            "source_item": SOURCE_URL,
            "source_portal": PORTAL_URL,
            "source_item_title": PORTAL_TITLE,
            "source_licence": "CC BY 4.0 (ANAR letter, December 2026); the portal item's own "
            "terms are older and allow only non-commercial reproduction (issue #37, PRD D-09)",
            "source_crs": SOURCE_CRS,
            "source_crs_note": "ETRS89, about one metre from WGS84 here; coordinates not shifted",
            "feature_count_source_all_romania": source_total,
            "feature_count_in_pilot_bbox": stats["feature_count_in_pilot_bbox"],
            "dropped_outside_pilot_after_clip": stats["dropped_outside_pilot_after_clip"],
            "pilot_bbox_wgs84": list(bbox),
            "source_feature_ids": source_ids,
            "area_ha_clipped_polygons_summed": round(area_sum, 2),
            "area_ha_after_clip_repair_only": stats["area_ha_after_repair_and_clip"],
            "merge": "overlaps between the polygons dissolved, one zone per separate area",
            "simplify_m": SIMPLIFY_M,
            "simplify_note": "Douglas-Peucker with topology kept, in EPSG:32635, after the merge",
            "date_field": "beginLifespanVersion",
            "date_note": "Version date of the records. The geodatabase has no modelling date.",
            "probability_percent": probability,
            "hazard_category": category,
            "coverage_rule": "coverage is the polygons themselves: the geodatabase does not "
            "give the modelled river sectors, so nothing is stored as not_observed",
            "coverage_area_ha": round(area_ha(gpd.GeoSeries([coverage], crs="EPSG:4326")), 2),
        },
    }
    return LayerFiles(
        meta=meta,
        coverage=geojson_geometry(coverage),
        features=[
            {"type": "Feature", "id": fid, "geometry": geojson_geometry(g), "properties": dict(props)}
            for fid, g in keyed
        ],
    )


def run(raw_dir: Path, out_dir: Path, created_at: datetime | None = None,
        code_commit: str | None = None) -> dict[str, Any]:
    """Write a new dataset version and return the manifest."""
    if out_dir.exists():
        raise IngestError(f"{out_dir} already exists. Dataset versions are immutable: use a new version.")
    package = verify_package(raw_dir)
    with tempfile.TemporaryDirectory() as tmp:
        with zipfile.ZipFile(package) as z:
            z.extractall(tmp)
        gdf, total = read_geodatabase(find_geodatabase(Path(tmp)))
    if total != EXPECTED_SOURCE_FEATURES:
        raise IngestError(f"{total} polygons in {SOURCE_LAYER}, expected {EXPECTED_SOURCE_FEATURES}")
    layer = build_layer(gdf, total)
    created = (created_at or datetime.now(timezone.utc)).isoformat(timespec="seconds")
    write_dataset(out_dir, {
        "dataset_id": DATASET_ID,
        "dataset_version": DATASET_VERSION,
        "method_version": METHOD_VERSION,
        "sample": False,
        "created_at": created,
        "code_commit": code_commit or git_commit(),
        "pilot_crs_metric": METRIC_CRS,
    }, [layer])
    return json.loads((out_dir / "manifest.json").read_text(encoding="utf-8"))


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--raw", type=Path, required=True, help=f"folder with {PACKAGE}")
    p.add_argument("--out", type=Path, required=True,
                   help="new dataset folder, e.g. datasets/pechea-anar-flood/v1")
    args = p.parse_args(argv)
    try:
        report = run(args.raw, args.out)
    except IngestError as e:
        print(f"INGEST FAILED: {e}", file=sys.stderr)
        return 1
    for layer in report["layers"]:
        print(
            f"{layer['layer_id']}: {layer['feature_count']} polygons, "
            f"{layer['invalid_geometries_repaired']} repaired, "
            f"{layer['area_ha_before_repair']} -> {layer['area_ha_after_repair']} ha"
        )
    print(f"Wrote {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
