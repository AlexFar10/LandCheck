"""Vegetation class per grid cell and year from summer NDVI (Sentinel-2). Issue #28.

Usage (from the repo root):
    python -m landcheck.ingest.ndvi_cells --input data/landuse/cdse \
        --out datasets/pechea-landuse/v1

Input: one GeoTIFF per year, pechea_ndvi_summer_<year>.tif, made by
docs/landuse/export_ndvi_cdse.py on Copernicus Data Space (openEO). Each file has two bands:
NDVI (median of the clear June-August pixels) and CLEAR (number of clear observations per
pixel, after masking SCL classes 0, 1, 3, 8, 9, 10 and 11). data/ is gitignored, so the rasters
are never committed. Their SHA-256 goes into the manifest.

Output: a dataset folder in the shared layer format (docs/LAYER_FORMAT.md), one grid layer per
year. Per 200 m cell:
- measurement: mean NDVI of the valid pixels in the cell, unit NDVI;
- classification: a vegetation class from the NDVI bands in config/thresholds.yaml
  (landuse.ndvi_cell). It describes how green the cell was in summer. It is NOT a land-use or
  crop type, and NOT a risk level;
- a pixel is valid if NDVI is finite and CLEAR >= landuse.ndvi_cell.min_clear_observations;
- cells with less than min_valid_share of valid pixels are left out, so they read as
  no_coverage, never as "no vegetation" (AGENTS.md rule 1). Values are never filled or carried
  over from another year.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import rasterio

from landcheck.core.config import thresholds
from landcheck.dataset_files import LayerFiles, write_dataset
from landcheck.grid import CellResult, Grid, LayerInfo, grid_layer, load_grid

METHOD_VERSION = "landuse-ndvi-summer-cells-0.1"
UNIT = "NDVI"
SOURCE_URL = "https://dataspace.copernicus.eu/"
SOURCE_NAME = "Copernicus Sentinel-2 L2A via Copernicus Data Space (openEO), summer NDVI"
ATTRIBUTION = (
    "Contains modified Copernicus Sentinel data {year}, processed through the Copernicus Data "
    "Space Ecosystem."
)
MAX_OUT_OF_RANGE_SHARE = 0.001  # more than 0.1% of pixels outside -1..1 = broken export
FILE_RE = re.compile(r"^pechea_ndvi_summer_(\d{4})\.tif$")


class NdviError(ValueError):
    """The input cannot be turned into a valid layer. Raised loudly, never skipped."""


@dataclass(frozen=True)
class NdviClass:
    label: str
    max_ndvi: float | None  # None = no upper bound (last class)


@dataclass(frozen=True)
class CellParams:
    min_clear_observations: int
    classes: tuple[NdviClass, ...]
    classes_source: str
    thresholds_version: str


def cell_params(cfg: dict[str, Any] | None = None) -> CellParams:
    cfg = cfg or thresholds()
    try:
        c = cfg["landuse"]["ndvi_cell"]
        classes = tuple(NdviClass(k["label"], k["max_ndvi"]) for k in c["classes"])
        params = CellParams(
            min_clear_observations=int(c["min_clear_observations"]),
            classes=classes,
            classes_source=str(c["classes_source"]),
            thresholds_version=str(cfg["version"]),
        )
    except (KeyError, TypeError) as exc:
        raise NdviError(f"config/thresholds.yaml landuse.ndvi_cell is incomplete: {exc}") from exc
    if params.min_clear_observations < 1:
        raise NdviError("landuse.ndvi_cell.min_clear_observations must be at least 1")
    bounds = [k.max_ndvi for k in classes]
    if not classes or bounds[-1] is not None or any(b is None for b in bounds[:-1]):
        raise NdviError("landuse.ndvi_cell.classes: only the last class may have no max_ndvi")
    if bounds[:-1] != sorted(bounds[:-1]):
        raise NdviError("landuse.ndvi_cell.classes must be ordered by max_ndvi")
    return params


def classify(ndvi: float, params: CellParams) -> str:
    """The first class whose max_ndvi is above the value. The last class has no upper bound."""
    for k in params.classes:
        if k.max_ndvi is None or ndvi < k.max_ndvi:
            return k.label
    raise AssertionError("unreachable: the last class has no upper bound")


@dataclass(frozen=True)
class YearRaster:
    year: int
    path: Path
    sha256: str
    crs: str
    pixel_m: float
    aligned: bool
    stats: pd.DataFrame  # index cell_id; columns valid_pixels, mean_ndvi
    pixels_out_of_range: int


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def find_inputs(inputs: list[Path]) -> list[tuple[int, Path]]:
    found: dict[int, Path] = {}
    for p in inputs:
        files = sorted(p.glob("*.tif")) if p.is_dir() else [p]
        for f in files:
            m = FILE_RE.match(f.name)
            if not m:
                if not p.is_dir():
                    raise NdviError(f"{f.name}: expected pechea_ndvi_summer_<year>.tif")
                continue
            year = int(m[1])
            if year in found:
                raise NdviError(f"year {year} is given twice: {found[year]} and {f}")
            found[year] = f
    if not found:
        raise NdviError("no pechea_ndvi_summer_<year>.tif file found")
    return sorted(found.items())


def read_year(year: int, path: Path, grid: Grid, params: CellParams) -> YearRaster:
    """Aggregate the valid pixels of one year per grid cell, by pixel centre."""
    with rasterio.open(path) as src:
        if src.count != 2 or tuple(src.descriptions) != ("NDVI", "CLEAR"):
            raise NdviError(f"{path.name}: expected 2 bands NDVI and CLEAR, got {src.descriptions}")
        if src.crs is None or src.crs.to_string() != grid.crs:
            raise NdviError(f"{path.name}: CRS is {src.crs}, the grid is {grid.crs}")
        t = src.transform
        if t.b != 0 or t.d != 0 or abs(t.a) != abs(t.e):
            raise NdviError(f"{path.name}: rotated or non-square pixels are not supported")
        pixel = float(t.a)
        if grid.cell_size_m % pixel:
            raise NdviError(f"{path.name}: pixel {pixel} m does not divide the {grid.cell_size_m} m cell")
        ndvi = src.read(1, masked=True).astype("float64").filled(np.nan)
        clear = src.read(2, masked=True).astype("float64").filled(0)
    # After the -1000 reflectance offset, very dark pixels (deep water, shadow) can have a
    # slightly negative band value, which pushes NDVI just outside -1..1. Such pixels have no
    # meaningful NDVI: they are masked and counted, never clipped. Many of them means a wrong
    # export (for example a missing offset or the wrong bands), so the ingest stops.
    out_of_range = np.isfinite(ndvi) & (np.abs(ndvi) > 1.0)
    n_out = int(out_of_range.sum())
    if n_out > MAX_OUT_OF_RANGE_SHARE * np.isfinite(ndvi).sum():
        raise NdviError(f"{path.name}: {n_out} pixels have NDVI outside -1..1, check the export")
    ndvi[out_of_range] = np.nan
    aligned = (t.c % pixel == 0) and (t.f % pixel == 0)

    rows, cols = ndvi.shape
    xs = t.c + (np.arange(cols) + 0.5) * t.a
    ys = t.f + (np.arange(rows) + 0.5) * t.e
    valid = np.isfinite(ndvi) & (clear >= params.min_clear_observations)
    r, c = np.nonzero(valid)
    size = grid.cell_size_m
    cx = (np.floor(xs[c] / size) * size).astype(np.int64)
    cy = (np.floor(ys[r] / size) * size).astype(np.int64)
    min_x, min_y, max_x, max_y = grid.extent_m
    inside = (cx >= min_x) & (cx < max_x) & (cy >= min_y) & (cy < max_y)
    df = pd.DataFrame({"cx": cx[inside], "cy": cy[inside], "ndvi": ndvi[r, c][inside]})
    g = df.groupby(["cx", "cy"])["ndvi"].agg(valid_pixels="size", mean_ndvi="mean")
    g.index = [f"E{x}_N{y}" for x, y in g.index]
    return YearRaster(year, path, sha256_file(path), grid.crs, pixel, aligned, g.sort_index(),
                      n_out)


def cell_results(raster: YearRaster, grid: Grid, params: CellParams) -> list[CellResult]:
    per_cell = (grid.cell_size_m / raster.pixel_m) ** 2
    results = []
    for cell_id, row in raster.stats.iterrows():
        value = round(float(row["mean_ndvi"]), 3) + 0.0  # no -0.0
        results.append(
            CellResult(
                cell_id=str(cell_id),
                status="observed",
                valid_share=min(1.0, float(row["valid_pixels"]) / per_cell),
                classification=classify(value, params),
                measurement=value,
                unit=UNIT,
            )
        )
    return results


def layer_id_for(year: int) -> str:
    return f"landuse_ndvi_summer_{year}_v1"


def git_commit() -> str:
    try:
        out = subprocess.run(["git", "rev-parse", "HEAD"], capture_output=True, text=True,
                             check=True)
    except (OSError, subprocess.CalledProcessError) as exc:
        raise NdviError("cannot read the git commit; pass --code-commit") from exc
    return out.stdout.strip()


def layer_files(raster: YearRaster, grid: Grid, params: CellParams, dataset_version: str,
                export_record: dict[str, Any] | None) -> LayerFiles:
    year = raster.year
    lid = layer_id_for(year)
    info = LayerInfo(
        layer_id=lid,
        hazard_type="land_use",
        observation_date=f"{year}-08-31",
        source_name=SOURCE_NAME,
        source_url=SOURCE_URL,
        method_version=METHOD_VERSION,
        dataset_version=dataset_version,
        sample=False,
    )
    results = cell_results(raster, grid, params)
    features, coverage = grid_layer(grid, info, results)
    class_counts: dict[str, int] = {}
    for f in features:
        k = f["properties"]["classification"]
        class_counts[k] = class_counts.get(k, 0) + 1
    meta = {
        "layer_id": lid,
        "title": f"Summer vegetation (NDVI), {year}",
        "hazard_type": "land_use",
        "default_visible": False,
        "observation_date": info.observation_date,
        "sensor": "Sentinel-2 MSI",
        "source_name": SOURCE_NAME,
        "source_url": SOURCE_URL,
        "attribution": ATTRIBUTION.format(year=year),
        "meaning": (
            f"How green the cell was in summer {year} (June to August): the mean NDVI of the "
            "cloud-free 20 m pixels in the cell, and a vegetation class from that value. Higher "
            "NDVI means denser green vegetation. The date is the last day of the period."
        ),
        "limitations": [
            "One summer value cannot tell a field from grassland or a forest, so the class is "
            "not a land-use or crop type.",
            "A low value in one year can come from drought, harvest or a fallow field, not only "
            "from a change of use. Compare several years before drawing a conclusion.",
            "The class boundaries are unvalidated placeholders (config/thresholds.yaml).",
            "Cells with too few cloud-free pixels are left out. They show as no coverage, which "
            "does not mean there is no vegetation.",
            "Not a hazard or risk level.",
        ],
        "legend": [
            {"label": k.label, "color": color}
            for k, color in zip(params.classes, ["#A6611A", "#DFC27D", "#018571"], strict=True)
        ],
        "method_version": METHOD_VERSION,
        "grid_id": grid.grid_id,
        "provenance": {
            "input_file": raster.path.name,
            "input_sha256": raster.sha256,
            "input_crs": raster.crs,
            "pixel_m": raster.pixel_m,
            "pixels_aligned_to_grid": raster.aligned,
            "period": [f"{year}-06-01", f"{year}-08-31"],
            "export": export_record,
            "aggregation": "mean NDVI of valid pixels per cell (by pixel centre), rounded to 0.001",
            "valid_pixel_rule": (
                f"NDVI finite, within -1..1, and CLEAR >= {params.min_clear_observations}"
            ),
            "pixels_ndvi_out_of_range_masked": raster.pixels_out_of_range,
            "cells_with_valid_pixels": len(raster.stats),
            "cells_in_layer": len(features),
            "cells_below_min_valid_share": len(raster.stats) - len(features),
            "class_counts": dict(sorted(class_counts.items())),
            "classes_source": params.classes_source,
            "thresholds_version": params.thresholds_version,
        },
    }
    return LayerFiles(meta=meta, coverage=coverage, features=features)


def build(inputs: list[Path], out: Path, *, grid: Grid | None = None,
          params: CellParams | None = None, code_commit: str | None = None,
          created_at: datetime | None = None) -> list[LayerFiles]:
    """Write the dataset at out (datasets/<dataset_id>/<dataset_version>)."""
    if out.exists() and any(out.iterdir()):
        raise NdviError(f"{out} is not empty. Write a new dataset version instead.")
    grid = grid or load_grid()
    params = params or cell_params()
    export_record = None
    for p in inputs:
        rec = p / "export_record.json" if p.is_dir() else None
        if rec and rec.exists():
            export_record = json.loads(rec.read_text())
    layers = [
        layer_files(read_year(year, path, grid, params), grid, params, out.name, export_record)
        for year, path in find_inputs(inputs)
    ]
    manifest = {
        "dataset_id": out.parent.name,
        "dataset_version": out.name,
        "method_version": METHOD_VERSION,
        "sample": False,
        "created_at": (created_at or datetime.now(timezone.utc)).isoformat(timespec="seconds"),
        "code_commit": code_commit or git_commit(),
        "pilot_crs_metric": grid.crs,
    }
    write_dataset(out, manifest, layers)
    return layers


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--input", type=Path, action="append", required=True,
                   help="a pechea_ndvi_summer_<year>.tif file or a folder of them (repeatable)")
    p.add_argument("--out", type=Path, required=True,
                   help="new folder datasets/<dataset_id>/<version>")
    p.add_argument("--code-commit", help="override the git commit recorded in the manifest")
    args = p.parse_args(argv)
    try:
        layers = build(args.input, args.out, code_commit=args.code_commit)
    except NdviError as exc:
        print(f"NDVI INGEST FAILED: {exc}", file=sys.stderr)
        return 1
    for layer in layers:
        prov = layer.meta["provenance"]
        print(f"{layer.meta['layer_id']}: {prov['cells_in_layer']} cells, {prov['class_counts']}")
    print(f"Wrote {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
