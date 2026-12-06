"""Add the full-resolution raster to a published Sentinel-1 flood layer (issue #86, #89).

The PDF map (PRD LC-34) shows a grid layer's source pixels where the layer has a raster
(docs/LAYER_FORMAT.md Section 9). For our Sentinel-1 flood map, the source is the 10 m water mask
that `s1_cells` counted the cells from. This command writes a new version of the dataset with the
same layers and features, plus `rasters/<layer_id>.tif` for the layer built from that mask:

    python -m landcheck.ingest.s1_raster \
        --dataset datasets/pechea-s1-flood/v1 \
        --mask data/s1_flood/s1_flood_mask_2024-09-14.tif \
        --out datasets/pechea-s1-flood/v2

The mask must be the file the layer was built from: its SHA-256 must equal the layer's
`provenance.mask_sha256`. Pixel classes: 1 = water mapped, 2 = no water mapped in the scene,
0 = nodata (outside the scene footprint or without data, or in a cell the layer leaves out
because too little of it has data, under the grid's min_valid_share). Before writing, the raster is turned
back into a mask and its cells are counted again with `s1_cells`. They must equal the published
cells exactly, so the PDF map can never show something the cells don't.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import sys
import tempfile
from dataclasses import replace
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import rasterio
from rasterio.io import MemoryFile

from landcheck.api.dataset import load_dataset
from landcheck.dataset_files import DatasetWriteError, write_dataset
from landcheck.grid import load_grid, zone_cell_id
from landcheck.ingest import s1_cells
from landcheck.ingest.egms_cells import git_commit
from landcheck.ingest.merge_datasets import _layers
from landcheck.rasters import NODATA, mask_cells_without_zone

WATER, DRY = 1, 2
# Layers built before #76 name their legend entries; later ones mark them with coverage_status.
LEGACY_LEGEND = {
    "observed": "Share of the cell mapped as water (%)",
    "not_observed": "In the scene, no water mapped",
}


class S1RasterError(ValueError):
    """The mask cannot become the layer's raster. Never continue past this."""


def marked_legend(legend: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The layer's legend with its entries marked by coverage_status (#76), as s1_cells writes it
    since #77. A layer built before that has the two LEGACY_LEGEND labels instead, so the map
    could not colour its cells: that legend is replaced. A marked legend is kept as it is."""
    if any(entry.get("coverage_status") for entry in legend):
        return legend
    if sorted(entry["label"] for entry in legend) != sorted(LEGACY_LEGEND.values()):
        raise S1RasterError(
            "the legend is neither marked with coverage_status nor the pre-#76 Sentinel-1 legend"
        )
    return [dict(entry) for entry in s1_cells.LEGEND]


def raster_classes(legend: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Water and no-water classes, each naming the layer's legend entry for it, so the raster
    takes the colours the map gives the cells."""
    labels = {}
    for status, legacy in LEGACY_LEGEND.items():
        marked = [e["label"] for e in legend if e.get("coverage_status") == status]
        named = [e["label"] for e in legend if e["label"] == legacy]
        found = marked or named
        if len(found) != 1:
            raise S1RasterError(f"the legend has no single entry for {status} cells")
        labels[status] = found[0]
    return [
        {"value": WATER, "label": "Water mapped", "legend_label": labels["observed"]},
        {
            "value": DRY,
            "label": "In the scene, no water mapped",
            "legend_label": labels["not_observed"],
        },
    ]


def class_raster(mask: bytes) -> bytes:
    """The water mask (1 water, 0 dry, 255 nodata) as a class raster (1, 2, 0 nodata).

    CRS, transform and size are kept, so every pixel stays where it was."""
    with MemoryFile(mask) as memfile, memfile.open() as src:
        if src.count != 1 or str(src.dtypes[0]) != "uint8":
            raise S1RasterError("the mask must have one uint8 band")
        if src.nodata != s1_cells.MASK_NODATA:
            raise S1RasterError(f"the mask nodata is {src.nodata}, expected {s1_cells.MASK_NODATA}")
        data = src.read(1)
        profile = {
            "driver": "GTiff",
            "width": src.width,
            "height": src.height,
            "count": 1,
            "dtype": "uint8",
            "crs": src.crs,
            "transform": src.transform,
            "nodata": NODATA,
            "compress": "deflate",
        }
    if not np.isin(data, (0, 1, s1_cells.MASK_NODATA)).all():
        raise S1RasterError(f"the mask has values other than 0, 1 and {s1_cells.MASK_NODATA}")
    out = np.full(data.shape, NODATA, dtype="uint8")
    out[data == 1] = WATER
    out[data == 0] = DRY
    with MemoryFile() as memfile:
        with memfile.open(**profile) as dst:
            dst.write(out, 1)
        return memfile.read()


def _as_mask(raster: bytes, path: Path) -> None:
    """Write the class raster back as a water mask, for counting its cells again."""
    with MemoryFile(raster) as memfile, memfile.open() as src:
        data = src.read(1)
        profile = {**src.profile, "nodata": s1_cells.MASK_NODATA}
    mask = np.full(data.shape, s1_cells.MASK_NODATA, dtype="uint8")
    mask[data == WATER] = 1
    mask[data == DRY] = 0
    with rasterio.open(path, "w", **profile) as dst:
        dst.write(mask, 1)


def _cells_of(raster: bytes, grid_id: str) -> dict[str, tuple[str, float | None]]:
    """The cells `s1_cells` would publish from this raster: id -> (coverage_status, measurement)."""
    grid = load_grid(grid_id)
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "mask.tif"
        _as_mask(raster, path)
        counts = s1_cells.count_cells(path, grid)
    out = {}
    for cell in s1_cells.cell_results(counts):
        if cell.valid_share >= grid.min_valid_share:
            out[cell.cell_id] = (cell.status, cell.measurement)
    return out


def _published_cells(features: list[dict[str, Any]]) -> dict[str, tuple[str, float | None]]:
    out = {}
    for feature in features:
        props = feature["properties"]
        cell_id = zone_cell_id(str(feature["id"]))
        out[cell_id] = (props["coverage_status"], props["measurement"])
    return out


def build(
    dataset: Path,
    mask_path: Path,
    out: Path,
    *,
    created_at: datetime | None = None,
    code_commit: str | None = None,
) -> dict[str, Any]:
    """Write `out`, a new version of `dataset` whose matching layer carries the raster."""
    if out.exists():
        raise S1RasterError(f"{out} already exists. Write a new dataset version instead.")
    source = load_dataset(dataset)
    if out.parent.name != source.manifest.dataset_id:
        raise S1RasterError(
            f"{out} is not a version of {source.manifest.dataset_id}: use "
            f"datasets/{source.manifest.dataset_id}/<version>"
        )
    mask = Path(mask_path).read_bytes()
    mask_sha = hashlib.sha256(mask).hexdigest()
    layers = _layers(dataset, out.name)
    matches = [
        layer
        for layer in layers
        if (layer.meta.get("provenance") or {}).get("mask_sha256") == mask_sha
    ]
    if len(matches) != 1:
        raise S1RasterError(
            f"{Path(mask_path).name} (sha256 {mask_sha[:12]}…) is the mask of "
            f"{len(matches)} layers in the dataset, expected exactly one. Use the mask the layer "
            "was built from."
        )
    layer = matches[0]
    layer_id = layer.meta["layer_id"]
    if layer.raster is not None:
        raise S1RasterError(f"{layer_id} already has a raster")

    published_ids = set(_published_cells(layer.features))
    # Pixels in cells the layer leaves out (under the grid's min_valid_share) are no_coverage:
    # the map must not draw what a click cannot explain (LAYER_FORMAT Section 9, issue #105).
    raster = mask_cells_without_zone(
        class_raster(mask), load_grid(layer.meta["grid_id"]), published_ids
    )
    rebuilt, published = _cells_of(raster, layer.meta["grid_id"]), _published_cells(layer.features)
    if rebuilt != published:
        differ = sorted(
            k for k in set(rebuilt) | set(published) if rebuilt.get(k) != published.get(k)
        )
        raise S1RasterError(
            f"the raster gives other cells than {layer_id} publishes ({len(differ)} differ, "
            f"for example {differ[:3]})"
        )

    legend_before = layer.meta["legend"]
    layer.meta["legend"] = marked_legend(legend_before)
    provenance = layer.meta["provenance"]
    pixel_m = float(provenance["pixel_m"])
    thresholds = provenance.get("thresholds_version")
    if not thresholds:
        raise S1RasterError(f"{layer_id}: the provenance has no thresholds_version")
    layer.meta["raster"] = {
        "crs": load_grid(layer.meta["grid_id"]).crs,
        "resolution_m": pixel_m,
        "method": (
            f"Sentinel-1 water mask at {pixel_m:g} m from {provenance['s1_method_version']}, the "
            "pixels the cells are counted from: water mapped, or no water mapped in the scene. "
            f"Thresholds unvalidated, config version {thresholds}"
        ),
        "classes": raster_classes(layer.meta["legend"]),
    }
    layer.meta["provenance"] = {
        **provenance,
        "raster_from_mask": {
            "mask_file": Path(mask_path).name,
            "mask_sha256": mask_sha,
            "classes": "mask 1 -> 1 water mapped, 0 -> 2 no water mapped, 255 -> 0 nodata",
            "masked": "pixels in cells without a zone set to 0 (nodata)",
            "check": "cells counted again from the raster equal the published cells",
        },
    }
    if layer.meta["legend"] != legend_before:
        layer.meta["provenance"]["legend_marked"] = (
            "legend entries replaced by the coverage_status entries of s1_cells (#76), so the map "
            f"colours the cells; before: {[e['label'] for e in legend_before]}"
        )
    layers[layers.index(layer)] = replace(layer, raster=raster)

    manifest = {
        "dataset_id": source.manifest.dataset_id,
        "dataset_version": out.name,
        "method_version": source.manifest.method_version,
        "sample": False,
        "created_at": (created_at or datetime.now(timezone.utc)).isoformat(timespec="seconds"),
        "code_commit": code_commit or git_commit(),
        "pilot_crs_metric": source.manifest.pilot_crs_metric,
    }
    try:
        write_dataset(out, manifest, layers)
        for path in sorted((dataset / "cells").glob("*")):
            (out / "cells").mkdir(exist_ok=True)
            shutil.copyfile(path, out / "cells" / path.name)
        load_dataset(out)  # the API must accept what we wrote
    except Exception:
        shutil.rmtree(out, ignore_errors=True)
        raise
    with MemoryFile(raster) as memfile, memfile.open() as src:
        data = src.read(1)
    return {
        "layer_id": layer_id,
        "water_pixels": int((data == WATER).sum()),
        "dry_pixels": int((data == DRY).sum()),
        "nodata_pixels": int((data == NODATA).sum()),
        "cells_checked": len(published),
    }


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--dataset", type=Path, required=True, help="published dataset folder")
    p.add_argument("--mask", type=Path, required=True, help="the layer's s1_flood_mask_*.tif")
    p.add_argument("--out", type=Path, required=True, help="new folder, e.g. datasets/x/v2")
    p.add_argument("--code-commit", help="override the git commit recorded in the manifest")
    args = p.parse_args(argv)
    try:
        result = build(args.dataset, args.mask, args.out, code_commit=args.code_commit)
    except (S1RasterError, DatasetWriteError, OSError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
