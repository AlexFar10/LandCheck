"""Compare our Sentinel-1 flood mask with the CEMS First Estimate of 14 Sept 2024 (issue #25).

Usage:
    python -m landcheck.processing.s1_compare \
        --mask data/s1_flood/s1_flood_mask_2024-09-14.tif \
        --cems-zip data/cems/EMSR758_AOI03_FEP_PRODUCT_v1.zip --out data/s1_flood/s1_vs_cems_fep.json

Both maps come from the same Sentinel-1 acquisition (14 Sept 2024, 04:22), so agreement is
NOT independent validation. It only shows whether our simple method reproduces a
semi-automatic expert product. Compared only where we have data and inside the CEMS area of
interest. Areas are measured on the EPSG:32635 grid.
"""

import argparse
import json
import sys
import tempfile
import zipfile
from pathlib import Path
from typing import Any

import geopandas as gpd
import numpy as np
import rasterio
from rasterio.features import rasterize
from shapely.ops import unary_union

from landcheck.processing.s1_flood import (
    MASK_NODATA,
    METRIC_CRS,
    S1FloodError,
    ha,
    sha256_file,
)

# Pinned in PRD Section 7.3.
FEP_ZIP_SHA256 = "95e81d5839d3fd8b24ebb68651bc7f3b349168ac04847204a8e3dadc36df133b"
FEP_PREFIX = "EMSR758_AOI03_FEP_PRODUCT_"


def _read_cems(zip_path: Path, tmp: str) -> tuple[Any, Any]:
    if sha256_file(zip_path) != FEP_ZIP_SHA256:
        raise S1FloodError(f"{zip_path.name}: checksum differs from the pinned First Estimate package")
    with zipfile.ZipFile(zip_path) as z:
        for part in ("observedEventA", "areaOfInterestA"):
            for ext in ("shp", "shx", "dbf", "prj"):
                z.extract(f"{FEP_PREFIX}{part}_v1.{ext}", tmp)
    def read(part: str) -> Any:
        g = gpd.read_file(Path(tmp) / f"{FEP_PREFIX}{part}_v1.shp").to_crs(METRIC_CRS)
        geom = unary_union(g.geometry.make_valid())
        if geom.is_empty:
            raise S1FloodError(f"CEMS {part} is empty")
        return geom
    return read("observedEventA"), read("areaOfInterestA")


def compare(mask_path: Path, zip_path: Path) -> dict[str, Any]:
    with tempfile.TemporaryDirectory() as tmp:
        flood_geom, aoi_geom = _read_cems(Path(zip_path), tmp)
    with rasterio.open(mask_path) as src:
        if src.crs.to_string() != METRIC_CRS:
            raise S1FloodError(f"{Path(mask_path).name}: CRS is {src.crs}, expected {METRIC_CRS}")
        m = src.read(1)
        transform, shape = src.transform, src.shape
    if not np.isin(m, (0, 1, MASK_NODATA)).all():
        raise S1FloodError("mask has values other than 0, 1 and 255")
    have_data = m != MASK_NODATA
    ours = m == 1
    cems = rasterize([(flood_geom, 1)], out_shape=shape, transform=transform, fill=0, dtype="uint8").astype(bool)
    aoi = rasterize([(aoi_geom, 1)], out_shape=shape, transform=transform, fill=0, dtype="uint8").astype(bool)
    region = have_data & aoi
    if not region.any():
        raise S1FloodError("no overlap between our data and the CEMS area of interest")
    o, c = ours & region, cems & region
    tp, fp, fn = int((o & c).sum()), int((o & ~c).sum()), int((~o & c).sum())
    tn = int((region & ~o & ~c).sum())
    div = lambda a, b: round(a / b, 3) if b else None
    return {
        "reference": "CEMS EMSR758 AOI03 First Estimate, 2024-09-14 04:22, Sentinel-1 (not independent)",
        "cems_package_sha256": FEP_ZIP_SHA256,
        "compared_region_ha": ha(int(region.sum()), transform),
        "cems_vector_area_ha_in_epsg32635": round(flood_geom.area / 1e4, 1),
        "cems_ha_in_region": ha(int(c.sum()), transform),
        "ours_ha_in_region": ha(int(o.sum()), transform),
        "both_ha": ha(tp, transform),
        "ours_only_ha": ha(fp, transform),
        "cems_only_ha": ha(fn, transform),
        "recall_share_of_cems_we_found": div(tp, tp + fn),
        "precision_share_of_ours_in_cems": div(tp, tp + fp),
        "iou": div(tp, tp + fp + fn),
        "agreement_all_pixels": div(tp + tn, tp + fp + fn + tn),
        "caveats": [
            "Same Sentinel-1 scene as CEMS, so this is not validation.",
            "CEMS is a semi-automatic First Estimate, not ground truth.",
            "Our thresholds are unvalidated placeholders (config/thresholds.yaml, flood.s1).",
        ],
    }


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--mask", type=Path, required=True)
    ap.add_argument("--cems-zip", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    a = ap.parse_args(argv)
    try:
        r = compare(a.mask, a.cems_zip)
    except S1FloodError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    a.out.write_text(json.dumps(r, indent=2, sort_keys=True) + "\n")
    print(json.dumps(r, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
