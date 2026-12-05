"""Our Sentinel-1 flood map as a layer in the shared format (issue #26, docs/LAYER_FORMAT.md).

Takes the mask and the report written by `python -m landcheck.processing.s1_flood` and writes a
dataset folder with one grid layer. The dataset ID and version come from the output path.

    python -m landcheck.ingest.s1_cells \
        --mask data/s1_flood/s1_flood_mask_2024-09-14.tif \
        --report data/s1_flood/s1_flood_report.json \
        --out datasets/pechea-s1-flood/v1

Per 200 m cell (Section 7 of the format):
- valid pixels are the mask pixels that are not nodata (nodata = outside the scene footprint or
  without data in either scene). Pixels outside the raster count as not valid.
- a cell with less than `min_valid_share` valid pixels is left out, so it is `no_coverage`.
- `measurement` is the share of the valid pixels mapped as water, in %. A cell with water is
  `observed`, a cell where the sensor looked and mapped no water is `not_observed`.
- `classification` stays null: the method has no source category and its thresholds are
  unvalidated (AGENTS.md rule 3).
"""

import argparse
import hashlib
import json
import re
import sys
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import rasterio

from landcheck.core.config import thresholds
from landcheck.dataset_files import LayerFiles, write_dataset
from landcheck.grid import CellResult, Grid, LayerInfo, grid_layer, load_grid
from landcheck.ingest.egms_cells import git_commit
from landcheck.processing.s1_flood import (
    MASK_NODATA,
    METHOD_VERSION as S1_METHOD_VERSION,
)

CELLS_METHOD_VERSION = "cells-0.1"
METHOD_VERSION = f"{S1_METHOD_VERSION}+{CELLS_METHOD_VERSION}"
UNIT = "%"
SOURCE_URL = "https://sentinels.copernicus.eu/"
SOURCE_NAME = (
    "Land Check, Sentinel-1 flood extent (own processing of Copernicus Sentinel-1)"
)
ATTRIBUTION = (
    "Land Check processing of Copernicus Sentinel-1 data (© European Union, ESA), "
    "accessed through {access}. Permanent water removed with JRC Global Surface "
    "Water v1.5 (© European Commission JRC)."
)
# Text that depends on the event. Only events listed here become a layer: the wording says what the
# map was (or was not) checked against, so it is never guessed from the scene dates.
EVENTS: dict[str, dict[str, Any]] = {
    "2024-09-14": {
        "flood": "the 13-14 September 2024 flood near Pechea",
        "role": "It is a comparison layer for the CEMS reference layers, which stay the default.",
        "sensitivity": "about 330 to 1,080 ha",
        "own_limitations": [
            (
                "The CEMS First Estimate is also made from this Sentinel-1 scene. Agreement with "
                "it is not independent validation. Our map found about 58% of the CEMS area and "
                "nearly all of what it maps lies inside CEMS."
            ),
            "One radar image is one moment. It is not the flood peak.",
        ],
    },
    "2016-10-14": {
        "flood": "the October 2016 flood near Pechea (about 12-13 October, from news reports)",
        "role": (
            "It has no reference map, so it is a flood history layer next to the September 2024 "
            "layers and is not checked against anything."
        ),
        "sensitivity": None,  # taken from the sensitivity table of the report
        "own_limitations": [
            (
                "There is no reference map for this event (no Copernicus EMS activation was found "
                "for it), so the map has not been checked against anything."
            ),
            (
                "The scene is from 1 to 2 days after the flood peak. Water may already have left "
                "parts of the flooded area, so the real flood can be larger than the mapped one."
            ),
            (
                "The thresholds were set on a September 2024 pair. Soil moisture and vegetation "
                "in October 2016 were different, and they were not changed."
            ),
        ],
    },
}
SCENE_DATE = re.compile(r"_(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})_")


class S1CellsError(ValueError):
    """The mask or report cannot become a layer. Never continue past this."""


@dataclass(frozen=True)
class MaskCounts:
    """Pixel counts per grid cell, only for cells that have any valid pixel."""

    valid: dict[str, int]
    water: dict[str, int]
    pixels_per_cell: int
    pixel_m: float
    water_pixels: int
    valid_pixels: int
    nodata_pixels: int


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with Path(path).open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def scene_time(scene_id: str) -> datetime:
    m = SCENE_DATE.search(scene_id)
    if not m:
        raise S1CellsError(
            f"cannot read the acquisition time from scene ID {scene_id!r}"
        )
    return datetime(*(int(g) for g in m.groups()), tzinfo=timezone.utc)


def count_cells(mask_path: Path, grid: Grid) -> MaskCounts:
    """Count valid and water pixels in every grid cell. Pixels belong to the cell that holds
    their centre. The raster must be in the grid CRS, 10 m, aligned so no pixel is split."""
    with rasterio.open(mask_path) as src:
        if src.count != 1 or str(src.dtypes[0]) != "uint8":
            raise S1CellsError(f"{Path(mask_path).name}: expected one uint8 band")
        if src.crs is None or src.crs.to_string() != grid.crs:
            raise S1CellsError(
                f"{Path(mask_path).name}: CRS is {src.crs}, grid is {grid.crs}"
            )
        t = src.transform
        if t.b or t.d or t.a <= 0 or t.e >= 0 or abs(t.a + t.e) > 1e-9:
            raise S1CellsError(
                f"{Path(mask_path).name}: expected a north-up grid with square pixels"
            )
        pixel = float(t.a)
        if src.nodata != MASK_NODATA:
            raise S1CellsError(
                f"{Path(mask_path).name}: nodata is {src.nodata}, expected {MASK_NODATA}"
            )
        data = src.read(1)
        left, top = float(t.c), float(t.f)
    size = grid.cell_size_m
    if size % pixel or left % pixel or top % pixel:
        raise S1CellsError(
            "pixels are not aligned to the grid, a pixel would be split between cells"
        )
    if not np.isin(data, (0, 1, MASK_NODATA)).all():
        raise S1CellsError(
            f"{Path(mask_path).name}: values other than 0, 1 and {MASK_NODATA}"
        )
    rows, cols = data.shape
    min_x, min_y, max_x, max_y = grid.extent_m
    if (
        left < min_x
        or top > max_y
        or left + cols * pixel > max_x
        or top - rows * pixel < min_y
    ):
        raise S1CellsError("the mask is not inside the grid extent")

    per = int(size // pixel)
    x_idx = ((left + (np.arange(cols) + 0.5) * pixel) // size).astype(np.int64)
    y_idx = ((top - (np.arange(rows) + 0.5) * pixel) // size).astype(np.int64)
    # Cells never split a pixel row or column, so counting per cell index is exact.
    key = y_idx[:, None] * 100000 + x_idx[None, :]
    valid_mask = data != MASK_NODATA
    water_mask = data == 1
    cell_keys, inverse = np.unique(key, return_inverse=True)
    inverse = inverse.reshape(key.shape)
    valid_counts = np.bincount(inverse[valid_mask], minlength=len(cell_keys))
    water_counts = np.bincount(inverse[water_mask], minlength=len(cell_keys))
    valid, water = {}, {}
    for k, v, w in zip(
        cell_keys.tolist(), valid_counts.tolist(), water_counts.tolist(), strict=True
    ):
        if v == 0:
            continue
        cell_id = f"E{(k % 100000) * size}_N{(k // 100000) * size}"
        valid[cell_id] = v
        water[cell_id] = w
    return MaskCounts(
        valid,
        water,
        per * per,
        pixel,
        int(water_mask.sum()),
        int(valid_mask.sum()),
        int((~valid_mask).sum()),
    )


def cell_results(counts: MaskCounts) -> list[CellResult]:
    out = []
    for cell_id in sorted(counts.valid):
        valid, water = counts.valid[cell_id], counts.water[cell_id]
        share = valid / counts.pixels_per_cell
        if water:
            out.append(
                CellResult(
                    cell_id,
                    "observed",
                    share,
                    None,
                    round(100 * water / valid, 2),
                    UNIT,
                )
            )
        else:
            out.append(CellResult(cell_id, "not_observed", share))
    return out


def _sensitivity_text(report: dict[str, Any]) -> str:
    """The range of the mapped area over the threshold grid of the report, rounded to 10 ha."""
    areas = [float(x["area_ha"]) for x in report.get("sensitivity", [])]
    if not areas:
        raise S1CellsError("the report has no sensitivity table")
    return f"about {round(min(areas), -1):,.0f} to {round(max(areas), -1):,.0f} ha"


def read_report(path: Path) -> dict[str, Any]:
    report = json.loads(Path(path).read_text(encoding="utf-8"))
    for key in (
        "method_version",
        "export_settings",
        "parameters",
        "inputs",
        "final_area_ha",
    ):
        if key not in report:
            raise S1CellsError(f"{Path(path).name}: missing {key!r}")
    if report["method_version"] != S1_METHOD_VERSION:
        raise S1CellsError(
            f"report method is {report['method_version']}, code is {S1_METHOD_VERSION}"
        )
    if report.get("validated") is not False:
        raise S1CellsError("the report must say validated: false")
    return report


def build(
    mask_path: Path,
    report_path: Path,
    out: Path,
    *,
    grid: Grid | None = None,
    code_commit: str | None = None,
    created_at: datetime | None = None,
) -> dict[str, Any]:
    """Write the dataset folder at out. out is datasets/<dataset_id>/<dataset_version>."""
    if out.exists() and any(out.iterdir()):
        raise S1CellsError(f"{out} is not empty. Write a new dataset version instead.")
    grid = grid or load_grid()
    report = read_report(report_path)
    counts = count_cells(mask_path, grid)

    pixel_ha = counts.pixel_m**2 / 1e4
    mask_ha = round(counts.water_pixels * pixel_ha, 2)
    if abs(mask_ha - report["final_area_ha"]) > 0.01:
        raise S1CellsError(
            f"mask has {mask_ha} ha of water, the report says "
            f"{report['final_area_ha']} ha. They are not from the same run"
        )

    settings = report["export_settings"]
    for key in ("scenes", "relative_orbit", "orbit_direction", "platform", "event_date"):
        if key not in settings:
            raise S1CellsError(f"{Path(report_path).name}: export_settings has no {key!r}")
    scenes = settings["scenes"]
    event_time = scene_time(scenes["event"])
    before_time = scene_time(scenes["before"])
    if event_time.date().isoformat() != settings["event_date"]:
        raise S1CellsError(
            f"event scene is from {event_time.date()}, the report says {settings['event_date']}"
        )
    event = EVENTS.get(settings["event_date"])
    if event is None:
        raise S1CellsError(
            f"no description for the event of {settings['event_date']} (EVENTS in s1_cells.py): "
            "say what the map was checked against before making a layer"
        )
    sensitivity = event["sensitivity"] or _sensitivity_text(report)
    access = str(settings["platform"]).split(",")[0]
    cfg = thresholds()
    if cfg["flood"]["s1"].get("status") != "unvalidated":
        raise S1CellsError(
            "flood.s1.status changed: update this layer's text before publishing"
        )
    layer_id = f"flood_s1_pechea_{event_time:%Y%m%d}"
    info = LayerInfo(
        layer_id=layer_id,
        hazard_type="flood_history",
        observation_date=event_time.date().isoformat(),
        source_name=SOURCE_NAME,
        source_url=SOURCE_URL,
        method_version=METHOD_VERSION,
        dataset_version=out.name,
        sample=False,
    )
    features, coverage = grid_layer(grid, info, cell_results(counts))
    flooded = [f for f in features if f["properties"]["coverage_status"] == "observed"]
    dropped = len(counts.valid) - len(features)
    min_pct = grid.min_valid_share * 100

    meta = {
        "layer_id": layer_id,
        "title": f"Flood extent, Land Check Sentinel-1 ({event_time.day} {event_time:%b %Y})",
        "hazard_type": "flood_history",
        "default_visible": False,
        "observation_date": info.observation_date,
        "sensor": f"Sentinel-1 (VV, IW, orbit {settings['relative_orbit']} {settings['orbit_direction']})",
        "source_name": SOURCE_NAME,
        "source_url": SOURCE_URL,
        "attribution": ATTRIBUTION.format(access=access),
        "meaning": (
            f"Land Check's own flood map for {event['flood']}, made "
            f"from the Sentinel-1 radar scene of {event_time.day} {event_time:%B %Y} "
            f"({event_time:%H:%M} UTC) compared "
            f"with the scene of {before_time.day} {before_time:%B}. Each 200 m cell shows the share of its valid radar "
            "area that was mapped as water. A cell with a value is 'observed'. A cell inside the "
            f"scene where no water was mapped is 'not observed'. {event['role']}"
        ),
        "limitations": [
            (
                "The thresholds are not validated. The mapped area changes a lot with them "
                f"({sensitivity} in our tests), so no total area from this layer is a flood size."
            ),
            event["own_limitations"][0],
            (
                "No water mapped is not the same as safe: radar can miss flooded vegetation, "
                "water between buildings and shallow water, and can mistake smooth surfaces for "
                "water."
            ),
            *event["own_limitations"][1:],
            (
                f"Cells with less than {min_pct:.0f}% valid radar data are left out. They show "
                "as no coverage, never as dry."
            ),
            (
                "Cells are 200 m squares. A small value can be a few pixels at the edge of a "
                "flooded area, so it does not show where inside the cell the water was."
            ),
            "Permanent water (JRC occurrence of 50% or more) and patches under 0.5 ha are removed.",
            "No terrain, vegetation or urban filters are applied yet.",
            "A screening indication, not an engineering or insurance assessment.",
        ],
        # The cells have no source class, so the colours follow coverage_status. The share of
        # water is the cell's measurement, shown in the evidence panel, not a colour scale.
        "legend": [
            {"label": "Water mapped in the cell", "color": "#0e7490", "coverage_status": "observed"},
            {
                "label": "In the scene, no water mapped",
                "color": "#64748b",
                "coverage_status": "not_observed",
            },
        ],
        "method_version": METHOD_VERSION,
        "grid_id": grid.grid_id,
        "acquired_at_as_published": event_time.isoformat().replace("+00:00", "Z"),
        "provenance": {
            "scene_ids": {"before": scenes["before"], "event": scenes["event"]},
            "scene_acquired_at": {
                "before": scene_time(scenes["before"])
                .isoformat()
                .replace("+00:00", "Z"),
                "event": event_time.isoformat().replace("+00:00", "Z"),
            },
            "scene_files_sha256": {
                "before": report["inputs"]["before"]["sha256"],
                "event": report["inputs"]["event"]["sha256"],
            },
            "jrc_sha256": report["inputs"]["jrc"]["sha256"],
            "export_settings": settings,
            "s1_method_version": S1_METHOD_VERSION,
            "cells_method_version": CELLS_METHOD_VERSION,
            "thresholds_version": str(cfg["version"]),
            "thresholds_status": "unvalidated",
            "parameters": report["parameters"],
            "mask_file": Path(mask_path).name,
            "mask_sha256": sha256_file(mask_path),
            "report_file": Path(report_path).name,
            "report_sha256": sha256_file(report_path),
            "footprint": "mask pixels that are not nodata, in both scenes",
            "grid_crs": grid.crs,
            "pixel_m": counts.pixel_m,
            "min_valid_share": grid.min_valid_share,
            "mask_water_ha": mask_ha,
            "mask_valid_ha": round(counts.valid_pixels * pixel_ha, 2),
            "mask_nodata_pixels": counts.nodata_pixels,
            "cells_with_valid_data": len(counts.valid),
            "cells_in_layer": len(features),
            "cells_observed": len(flooded),
            "cells_not_observed": len(features) - len(flooded),
            "cells_below_min_valid_share": dropped,
            "aggregation": "water pixels / valid pixels per cell, in %, rounded to 0.01",
        },
    }
    manifest = {
        "dataset_id": out.parent.name,
        "dataset_version": out.name,
        "method_version": METHOD_VERSION,
        "sample": False,
        "created_at": (created_at or datetime.now(timezone.utc)).isoformat(
            timespec="seconds"
        ),
        "code_commit": code_commit or git_commit(),
        "pilot_crs_metric": grid.crs,
    }
    write_dataset(
        out, manifest, [LayerFiles(meta=meta, coverage=coverage, features=features)]
    )
    return meta["provenance"] | {"layer_id": layer_id}


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--mask", type=Path, required=True)
    p.add_argument("--report", type=Path, required=True)
    p.add_argument("--out", type=Path, required=True)
    p.add_argument(
        "--code-commit", help="override the git commit recorded in the manifest"
    )
    a = p.parse_args(argv)
    try:
        info = build(a.mask, a.report, a.out, code_commit=a.code_commit)
    except (S1CellsError, OSError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    print(
        json.dumps(
            {
                k: info[k]
                for k in (
                    "layer_id",
                    "cells_in_layer",
                    "cells_observed",
                    "cells_not_observed",
                    "cells_below_min_valid_share",
                )
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
