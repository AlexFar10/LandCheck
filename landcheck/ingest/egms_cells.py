"""Ground stability per grid cell from EGMS Ortho (Level 3) vertical tiles. Issue #27.

Usage (from the repo root):
    python -m landcheck.ingest.egms_cells --input data/egms/galati --out datasets/galati-ground/v1 \
        --aoi config/aoi/galati-county.geojson --check-pid 40WKPSGf2W

With `--aoi`, only the cells of that outline are kept (at least half of the cell inside it, the rule
of landcheck.ingest.aoi), as in the other county layers. The pilot's layer was cut with `--bbox`.

Input: EGMS_L3_<tile>_100km_U_<start>_<end>_<version> as a .zip (the download, holding a .csv,
a .tif and an .xml) or as the unpacked .csv. `--input` takes files or folders. Only the vertical
component (U) is accepted: an east-west (E) file passed by name is refused, and one found in a
folder is skipped and reported.

Getting the data: data/ is gitignored, so the EGMS input is never committed (about 230 MB, own
licence terms). From egms.land.copernicus.eu download EGMS Ortho (Level 3), Vertical (U), release
2020-2025, tiles E56N26, E57N26, E56N27 and E57N27, and put the zip or CSV files in
data/egms/galati/. The .tiff, .xml and E (east-west) files are not needed. The two N26 tiles cover
Galați city, Pechea and most of the county, the two N27 tiles its northern edge (north of about
45.8-46.0° N).
Tests do not need the data: they build synthetic EGMS files.

Each CSV row is one EGMS 100 m cell: pid, easting, northing (EPSG:3035, the cell centre),
height, rmse, mean_velocity (mm/year), mean_velocity_std, acceleration, acceleration_std,
seasonality, seasonality_std, then one column per acquisition date (yyyymmdd). Only those 11
columns are read. The downloaded files name two of them height_ortho and rmse_ts, and add
gnss_velocity_* columns before the dates. Both layouts are accepted.

Output: a dataset folder in the shared layer format (docs/LAYER_FORMAT.md) with one grid layer.
Per 200 m cell: the median mean_velocity of the points whose centres fall in it, as the zone
measurement in mm/year. Cells with fewer than ground.cell.min_points points are left out, so they
read as no_coverage, never as stable. The per-cell point count, median mean_velocity_std, median
rmse and velocity range go to cells/<layer_id>.csv, whose checksum is in the manifest.

Thresholds come from config/thresholds.yaml (ground.cell). classification stays null unless the
velocity classes there cite a source (AGENTS.md rule 3). Until then the layer has one legend
entry, "Measured vertical velocity, not classified". Once a source is set, the legend is built
from the classes, so each legend label is a classification value.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import io
import math
import re
import sys
import zipfile
from collections.abc import Iterable, Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, TextIO

import numpy as np
import pandas as pd
from pyproj import Transformer

from landcheck.core.config import thresholds
from landcheck.dataset_files import LayerFiles, write_dataset
from landcheck.grid import CellResult, Grid, LayerInfo, grid_layer, load_grid
from landcheck.ingest.aoi import Aoi, cells_in_aoi, load_aoi
from landcheck.ingest.cems import IngestError
from landcheck.ingest.gitinfo import git_commit as shared_git_commit

SOURCE_CRS = "EPSG:3035"  # EGMS easting and northing, ETRS89-LAEA
EGMS_CELL_M = 100  # EGMS Ortho grid spacing
METHOD_VERSION = "ground-egms-cells-0.1"
UNIT = "mm/year"
SOURCE_URL = "https://egms.land.copernicus.eu/"
# The credit that the CLMS data policy asks for from a derived product, the product's DOI, and what was
# changed (https://land.copernicus.eu/en/data-policy).
ATTRIBUTION = (
    "Generated using European Union's Copernicus Land Monitoring Service information; "
    "https://doi.org/10.2909/4a14a29b-7db7-40e4-81ad-df3aa8dfbc6f. Changes by Land Check: the median "
    "of the EGMS Ortho points in each 200 m cell."
)

FILE_NAME = re.compile(
    r"^EGMS_L3_(?P<tile>E\d{2}N\d{2})_100km_(?P<component>[A-Z]+)_"
    r"(?P<start>\d{4})_(?P<end>\d{4})_(?P<version>[A-Za-z0-9.]+)$"
)
# The first 11 columns, in order. Alternatives are spellings seen in downloaded files.
COLUMNS: tuple[tuple[str, ...], ...] = (
    ("pid",),
    ("easting",),
    ("northing",),
    ("height", "height_ortho"),
    ("rmse", "rmse_ts"),
    ("mean_velocity",),
    ("mean_velocity_std",),
    ("acceleration",),
    ("acceleration_std",),
    ("seasonality",),
    ("seasonality_std",),
)
NAMES = tuple(c[0] for c in COLUMNS)
REQUIRED = ("pid", "easting", "northing", "rmse", "mean_velocity", "mean_velocity_std")
DATE_COLUMN = re.compile(r"^\d{8}$")
PID = re.compile(r"^[0-9A-Za-z]{10}$")


class EgmsError(ValueError):
    """The input does not match what this ingest expects. Never continue past this."""


# Inputs


@dataclass(frozen=True)
class TileFile:
    path: Path
    tile: str
    component: str
    release: str  # "2020_2025"
    version: str
    member: str | None  # CSV name inside the zip, None for a plain CSV

    @property
    def stem(self) -> str:
        return parse_name(self.path)[0]


def parse_name(path: Path) -> tuple[str, re.Match[str]]:
    stem = path.name[: -len(path.suffix)] if path.suffix.lower() in (".csv", ".zip") else ""
    match = FILE_NAME.match(stem)
    if not match:
        raise EgmsError(f"{path.name}: not an EGMS_L3_<tile>_100km_<U|E>_<start>_<end>_<v> file")
    return stem, match


def tile_file(path: Path) -> TileFile:
    """Check one input by its name, and for a zip, the CSV inside. Refuses non-vertical files."""
    suffix = path.suffix.lower()
    if suffix not in (".csv", ".zip"):
        raise EgmsError(f"{path.name}: expected a .csv or .zip file")
    stem, match = parse_name(path)
    if match["component"] != "U":
        raise EgmsError(
            f"{path.name}: component {match['component']!r}, only the vertical component (U) "
            "is accepted"
        )
    member = None
    if suffix == ".zip":
        with zipfile.ZipFile(path) as zf:
            csvs = [n for n in zf.namelist() if n.lower().endswith(".csv")]
        if len(csvs) != 1:
            raise EgmsError(f"{path.name}: expected one .csv inside, found {len(csvs)}")
        member = csvs[0]
        if Path(member).name != f"{stem}.csv":
            raise EgmsError(f"{path.name}: the CSV inside is {member!r}, expected {stem}.csv")
    return TileFile(
        path=path,
        tile=match["tile"],
        component=match["component"],
        release=f"{match['start']}_{match['end']}",
        version=match["version"],
        member=member,
    )


def find_inputs(paths: Iterable[Path]) -> tuple[list[TileFile], list[str]]:
    """Vertical tile files from files and folders, and notes on what was skipped.

    A file named explicitly must be a vertical EGMS file. In a folder (and its subfolders, where
    unpacked downloads land), EGMS files of other components are skipped. When a tile is there
    both as the .zip and as its unpacked .csv, the .zip is used: its checksum is the download's."""
    found: dict[str, TileFile] = {}
    notes: list[str] = []
    for path in paths:
        if path.is_dir():
            candidates = sorted(
                p for p in path.rglob("EGMS_L3_*") if p.suffix.lower() in (".csv", ".zip")
            )
            for p in candidates:
                if parse_name(p)[1]["component"] != "U":
                    notes.append(f"skipped {p.name}: not the vertical component (U)")
                    continue
                _add(found, tile_file(p), notes)
        elif path.is_file():
            _add(found, tile_file(path), notes)
        else:
            raise EgmsError(f"{path} does not exist")
    if not found:
        raise EgmsError("no vertical (U) EGMS L3 files found in the input")
    files = [found[k] for k in sorted(found)]
    releases = {f.release for f in files}
    versions = {f.version for f in files}
    if len(releases) != 1 or len(versions) != 1:
        raise EgmsError(f"inputs mix releases {sorted(releases)} or versions {sorted(versions)}")
    return files, notes


def _add(found: dict[str, TileFile], tf: TileFile, notes: list[str]) -> None:
    other = found.get(tf.stem)
    if other is None:
        found[tf.stem] = tf
        return
    if other.path.resolve() == tf.path.resolve():
        return
    zip_file, csv_file = (other, tf) if other.member else (tf, other)
    if zip_file.member is None or csv_file.member is not None:
        raise EgmsError(f"{tf.stem} is given twice: {other.path} and {tf.path}")
    notes.append(f"skipped {csv_file.path}: same tile as {zip_file.path.name}, using the zip")
    found[tf.stem] = zip_file


@contextmanager
def open_text(tf: TileFile) -> Iterator[TextIO]:
    if tf.member is None:
        with tf.path.open(newline="", encoding="utf-8") as f:
            yield f
    else:
        with zipfile.ZipFile(tf.path) as zf, zf.open(tf.member) as raw:
            yield io.TextIOWrapper(raw, encoding="utf-8", newline="")


def sha256_stream(chunks: Iterable[bytes]) -> str:
    h = hashlib.sha256()
    for chunk in chunks:
        h.update(chunk)
    return h.hexdigest()


def _chunks(f: Any) -> Iterator[bytes]:
    return iter(lambda: f.read(1 << 20), b"")


def checksums(tf: TileFile) -> dict[str, str]:
    with tf.path.open("rb") as f:
        out = {"file_sha256": sha256_stream(_chunks(f))}
    if tf.member is not None:
        with zipfile.ZipFile(tf.path) as zf, zf.open(tf.member) as f:
            out["csv_sha256"] = sha256_stream(_chunks(f))
    return out


# Reading


@dataclass(frozen=True)
class Header:
    columns: list[str]  # the 11 names as they appear in the file
    extra: list[str]  # non-date columns after the 11, such as gnss_velocity_u
    dates: list[date]


def read_header(tf: TileFile) -> Header:
    with open_text(tf) as f:
        header = next(csv.reader(f), None)
    if not header:
        raise EgmsError(f"{tf.path.name}: empty file")
    header = [h.strip() for h in header]
    if len(header) < len(COLUMNS):
        raise EgmsError(f"{tf.path.name}: {len(header)} columns, expected at least 11")
    for i, (name, allowed) in enumerate(zip(header, COLUMNS)):
        if name not in allowed:
            raise EgmsError(
                f"{tf.path.name}: column {i + 1} is {name!r}, expected {' or '.join(allowed)}"
            )
    rest = header[len(COLUMNS) :]
    first_date = next((i for i, c in enumerate(rest) if DATE_COLUMN.match(c)), len(rest))
    extra, date_cols = rest[:first_date], rest[first_date:]
    bad = [c for c in date_cols if not DATE_COLUMN.match(c)]
    if not date_cols or bad:
        raise EgmsError(f"{tf.path.name}: expected yyyymmdd date columns, found {bad or 'none'}")
    try:
        dates = [datetime.strptime(c, "%Y%m%d").date() for c in date_cols]
    except ValueError as exc:
        raise EgmsError(f"{tf.path.name}: invalid date column ({exc})") from exc
    if dates != sorted(dates) or len(set(dates)) != len(dates):
        raise EgmsError(f"{tf.path.name}: date columns are not strictly increasing")
    return Header(columns=header[: len(COLUMNS)], extra=extra, dates=dates)


def read_points(tf: TileFile, header: Header) -> pd.DataFrame:
    """The 11 point columns, renamed to NAMES. Fails on a missing required value."""
    dtypes = {name: "float64" for name in header.columns[1:]}
    dtypes[header.columns[0]] = "string"
    with open_text(tf) as f:
        df = pd.read_csv(
            f,
            usecols=header.columns,
            dtype=dtypes,
            keep_default_na=False,
            na_values={c: [""] for c in header.columns},
        )
    df = df[header.columns]
    df.columns = list(NAMES)
    if df.empty:
        raise EgmsError(f"{tf.path.name}: no points")
    for name in REQUIRED:
        missing = int(df[name].isna().sum())
        if missing:
            raise EgmsError(f"{tf.path.name}: {missing} rows without {name}")
    bad_pid = df.loc[~df["pid"].str.fullmatch(PID), "pid"]
    if len(bad_pid):
        raise EgmsError(f"{tf.path.name}: invalid pid {bad_pid.iloc[0]!r} (10-char base-62)")
    if df["pid"].duplicated().any():
        raise EgmsError(f"{tf.path.name}: repeated pid {df['pid'][df['pid'].duplicated()].iloc[0]}")
    numeric = df[list(REQUIRED[1:])].to_numpy()
    if not np.isfinite(numeric).all():
        raise EgmsError(f"{tf.path.name}: non-finite values in {', '.join(REQUIRED[1:])}")
    return df


# Cells


UNCLASSIFIED_LEGEND = {"label": "Measured vertical velocity, not classified", "color": "#8b7355"}


_HEX_COLOR = re.compile(r"#[0-9a-fA-F]{6}")


@dataclass(frozen=True)
class VelocityClass:
    label: str
    max_mm_yr: float | None  # None = no upper bound (the last class only)
    color: str


@dataclass(frozen=True)
class CellParams:
    min_points: int
    class_source: str | None
    classes: tuple[VelocityClass, ...]
    thresholds_version: str


def _check_classes(classes: tuple[VelocityClass, ...]) -> None:
    """Classes must cover every velocity exactly once and give each label one colour."""
    if not classes:
        raise EgmsError("ground.cell.vertical_classes has a source but no classes")
    bounds = [c.max_mm_yr for c in classes]
    if bounds[-1] is not None or None in bounds[:-1]:
        raise EgmsError("only the last vertical class may (and must) have max_mm_yr: null")
    finite = bounds[:-1]
    if any(nxt <= prev for prev, nxt in zip(finite, finite[1:])):
        raise EgmsError(f"vertical class max_mm_yr must increase strictly, got {bounds}")
    labels = [c.label for c in classes]
    if len(set(labels)) != len(labels):
        raise EgmsError(f"vertical class labels must be unique, got {labels}")
    bad = {c.label: c.color for c in classes if not _HEX_COLOR.fullmatch(c.color)}
    if bad:
        raise EgmsError(f"vertical class color must be #rrggbb, got {bad}")


def cell_params(config: dict[str, Any] | None = None) -> CellParams:
    config = thresholds() if config is None else config
    cell = (config.get("ground") or {}).get("cell") or {}
    if "min_points" not in cell:
        raise EgmsError("config/thresholds.yaml has no ground.cell.min_points")
    spec = cell.get("vertical_classes") or {}
    classes = tuple(
        VelocityClass(
            label=str(c["label"]),
            max_mm_yr=None if c.get("max_mm_yr") is None else float(c["max_mm_yr"]),
            color=str(c.get("color") or ""),
        )
        for c in spec.get("classes") or []
    )
    source = spec.get("source") or None
    if source is not None:
        _check_classes(classes)
    return CellParams(
        min_points=int(cell["min_points"]),
        class_source=source,
        classes=classes,
        thresholds_version=str(config.get("version")),
    )


def classify(velocity: float, params: CellParams) -> str | None:
    """The class label for a velocity, or None while the classes cite no source (rule 3).

    The first class whose max_mm_yr is above the velocity applies. A velocity exactly on a
    boundary goes to the class further from zero, so -5 and +5 land in the matching sinking and
    rising classes."""
    if not math.isfinite(velocity):
        raise EgmsError(f"cannot classify a non-finite velocity ({velocity} mm/year)")
    if params.class_source is None:
        return None
    for c in params.classes:
        if c.max_mm_yr is None:
            return c.label
        if velocity < c.max_mm_yr or (velocity == c.max_mm_yr and c.max_mm_yr <= 0):
            return c.label
    raise EgmsError(f"no velocity class covers {velocity} mm/year, add a class without max_mm_yr")


def legend(params: CellParams) -> list[dict[str, str]]:
    """One neutral entry while the classes cite no source, else one entry per class, labelled
    exactly as the classification values, so every legend entry can appear on the map."""
    if params.class_source is None:
        return [dict(UNCLASSIFIED_LEGEND)]
    return [{"label": c.label, "color": c.color} for c in params.classes]


def bbox_m(grid: Grid, bbox: tuple[float, float, float, float]) -> tuple[int, int, int, int]:
    """A WGS84 (west, south, east, north) box as whole cells in the grid's CRS: the extent of
    every cell that intersects it, clipped to the grid extent."""
    west, south, east, north = bbox
    if not (-180 <= west < east <= 180 and -90 <= south < north <= 90):
        raise EgmsError(f"--bbox {bbox} is not west,south,east,north in degrees")
    to_grid = Transformer.from_crs("EPSG:4326", grid.crs, always_xy=True)
    xs, ys = to_grid.transform([west, east, east, west], [south, south, north, north])
    size = grid.cell_size_m
    min_x, min_y, max_x, max_y = grid.extent_m
    box_m = (
        max(min_x, math.floor(min(xs) / size) * size),
        max(min_y, math.floor(min(ys) / size) * size),
        min(max_x, math.ceil(max(xs) / size) * size),
        min(max_y, math.ceil(max(ys) / size) * size),
    )
    if box_m[0] >= box_m[2] or box_m[1] >= box_m[3]:
        raise EgmsError(f"--bbox {bbox} does not overlap grid {grid.grid_id}")
    return box_m


def assign_cells(
    points: pd.DataFrame, grid: Grid, area_m: tuple[int, int, int, int] | None = None
) -> tuple[pd.DataFrame, int]:
    """Reproject points from EPSG:3035 to the grid's CRS and add x, y and cell_id.

    Points outside the grid extent, or outside area_m (whole cells, from bbox_m), are dropped
    and counted. A point on a cell edge belongs to the cell above and to the right, as in
    Grid.cell_id."""
    to_grid = Transformer.from_crs(SOURCE_CRS, grid.crs, always_xy=True)
    x, y = to_grid.transform(points["easting"].to_numpy(), points["northing"].to_numpy())
    x, y = np.asarray(x, dtype=float), np.asarray(y, dtype=float)
    if not (np.isfinite(x).all() and np.isfinite(y).all()):
        raise EgmsError(f"reprojection to {grid.crs} gave non-finite coordinates")
    size = grid.cell_size_m
    cx = (np.floor(x / size) * size).astype(np.int64)
    cy = (np.floor(y / size) * size).astype(np.int64)
    min_x, min_y, max_x, max_y = area_m or grid.extent_m
    inside = (cx >= min_x) & (cx < max_x) & (cy >= min_y) & (cy < max_y)
    out = points.loc[inside].copy()
    out["x"], out["y"] = x[inside], y[inside]
    out["cell_id"] = [f"E{a}_N{b}" for a, b in zip(cx[inside], cy[inside])]
    return out, int((~inside).sum())


def cell_stats(points: pd.DataFrame) -> pd.DataFrame:
    """Per cell: point count, medians of mean_velocity, mean_velocity_std and rmse, and the
    velocity range (neighbouring points can disagree). Sorted by cell_id."""
    g = points.groupby("cell_id", sort=True)
    return pd.DataFrame(
        {
            "points": g.size(),
            "median_mean_velocity": g["mean_velocity"].median(),
            "median_mean_velocity_std": g["mean_velocity_std"].median(),
            "median_rmse": g["rmse"].median(),
            "min_mean_velocity": g["mean_velocity"].min(),
            "max_mean_velocity": g["mean_velocity"].max(),
        }
    )


def cell_results(stats: pd.DataFrame, grid: Grid, params: CellParams) -> list[CellResult]:
    """Measurement zones for cells with at least min_points points. Other cells are left out:
    they read as no_coverage, never as stable (AGENTS.md rule 1)."""
    # valid_share is the share of the cell covered by EGMS 100 m cells, counting one per point.
    per_point = EGMS_CELL_M**2 / grid.cell_size_m**2
    if params.min_points < 1 or params.min_points * per_point < grid.min_valid_share:
        raise EgmsError(
            f"ground.cell.min_points={params.min_points} is below the grid rule "
            f"(min_valid_share {grid.min_valid_share}): cells it keeps would be dropped silently"
        )
    results = []
    for cell_id, row in stats.iterrows():
        n = int(row["points"])
        if n < params.min_points:
            continue
        velocity = round(float(row["median_mean_velocity"]), 2) + 0.0  # no -0.0
        results.append(
            CellResult(
                cell_id=str(cell_id),
                status="observed",
                valid_share=min(1.0, n * per_point),
                classification=classify(velocity, params),
                measurement=velocity,
                unit=UNIT,
            )
        )
    return results


def cells_csv(stats: pd.DataFrame, params: CellParams) -> bytes:
    """The per-cell table that the zone format cannot hold, as deterministic CSV bytes."""
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(
        [
            "cell_id",
            "points",
            "in_layer",
            "median_mean_velocity_mm_yr",
            "median_mean_velocity_std_mm_yr",
            "median_rmse_mm",
            "min_mean_velocity_mm_yr",
            "max_mean_velocity_mm_yr",
        ]
    )
    for cell_id, row in stats.iterrows():
        n = int(row["points"])
        w.writerow(
            [
                cell_id,
                n,
                int(n >= params.min_points),
                *(_fmt(row[c]) for c in stats.columns[1:]),
            ]
        )
    return buf.getvalue().encode("utf-8")


def _fmt(value: float) -> str:
    return f"{float(value):.3f}"


# Dataset


@dataclass(frozen=True)
class Result:
    root: Path
    layer_id: str
    zones: int
    cells_with_points: int
    points_used: int
    notes: list[str]
    pid_check: dict[str, Any] | None


def layer_id_for(release: str) -> str:
    return f"ground_egms_ortho_vertical_{release}"


def git_commit() -> str:
    return shared_git_commit(EgmsError)


def build(
    inputs: list[Path],
    out: Path,
    *,
    grid: Grid | None = None,
    params: CellParams | None = None,
    code_commit: str | None = None,
    created_at: datetime | None = None,
    check_pid: str | None = None,
    bbox: tuple[float, float, float, float] | None = None,
    aoi: Aoi | None = None,
) -> Result:
    """Read the vertical tiles, aggregate them per cell and write the dataset folder at out.

    out is datasets/<dataset_id>/<dataset_version>: both IDs come from the path. `aoi` keeps only the
    cells of an outline, `bbox` those that meet a box."""
    if out.exists() and any(out.iterdir()):
        raise EgmsError(f"{out} is not empty. Write a new dataset version instead.")
    if bbox and aoi:
        raise EgmsError("use --aoi or --bbox, not both")
    grid = grid or load_grid()
    params = params or cell_params()
    files, notes = find_inputs(inputs)
    area_m = bbox_m(grid, bbox) if bbox else None
    aoi_cells = set(cells_in_aoi(grid, aoi)) if aoi else None

    frames, inputs_meta, dates = [], [], set()
    total_read = total_outside = 0
    for tf in files:
        header = read_header(tf)
        points = read_points(tf, header)
        placed, outside = assign_cells(points, grid, area_m)
        if aoi_cells is not None:
            in_aoi = placed["cell_id"].isin(aoi_cells)
            placed, outside = placed.loc[in_aoi], outside + int((~in_aoi).sum())
        frames.append(placed)
        total_read += len(points)
        total_outside += outside
        dates.add((header.dates[0], header.dates[-1], len(header.dates)))
        inputs_meta.append(
            {
                "file": tf.path.name,
                "csv_member": tf.member,
                "tile": tf.tile,
                "component": tf.component,
                **checksums(tf),
                "points_read": len(points),
                "points_outside_area": outside,
                "columns_read": header.columns,
                "extra_columns_ignored": header.extra,
                "first_date": header.dates[0].isoformat(),
                "last_date": header.dates[-1].isoformat(),
                "dates": len(header.dates),
            }
        )
    if len(dates) != 1:
        raise EgmsError(f"tiles have different time series: {sorted(dates)}")
    first, last, n_dates = dates.pop()
    points = pd.concat(frames, ignore_index=True)
    if points["pid"].duplicated().any():
        dup = points.loc[points["pid"].duplicated(), "pid"].iloc[0]
        raise EgmsError(f"point {dup} appears in more than one tile")
    if points.empty:
        raise EgmsError(f"no point falls inside grid {grid.grid_id} and the --bbox or --aoi")

    stats = cell_stats(points)
    results = cell_results(stats, grid, params)
    release = files[0].release
    tiles = sorted({f.tile for f in files})
    layer_id = layer_id_for(release)
    info = LayerInfo(
        layer_id=layer_id,
        hazard_type="ground_stability",
        observation_date=last.isoformat(),
        source_name=(
            f"Copernicus EGMS Ortho (Level 3), vertical, release {release.replace('_', '-')}"
        ),
        source_url=SOURCE_URL,
        method_version=METHOD_VERSION,
        dataset_version=out.name,
        sample=False,
    )
    features, coverage = grid_layer(grid, info, results)
    sidecar = cells_csv(stats, params)
    kept = stats["points"] >= params.min_points
    pid_check = _pid_check(points, check_pid) if check_pid else None

    class_note = (
        "No stability class is given: the thresholds are placeholders without a documented method."
        if params.class_source is None
        else f"Stability classes follow {params.class_source}."
    )
    meta = {
        "layer_id": layer_id,
        "title": f"Ground movement, vertical (EGMS {release.replace('_', '-')})",
        "hazard_type": "ground_stability",
        "default_visible": False,
        "observation_date": last.isoformat(),
        "sensor": "Sentinel-1 (EGMS)",
        "source_name": info.source_name,
        "source_url": SOURCE_URL,
        "attribution": ATTRIBUTION,
        "meaning": (
            "Median vertical ground velocity in mm/year of the EGMS Ortho 100 m points whose "
            f"centres fall in the cell, measured from {first.isoformat()} to {last.isoformat()}. "
            "Negative values mean the ground sank, positive values that it rose. The date is the "
            "last acquisition of the period."
        ),
        "limitations": [
            "EGMS measures only where the ground gives a stable radar echo, such as buildings, "
            "roads and bare ground. Fields, forest and water usually have no points.",
            f"Cells with fewer than {params.min_points} points are left out. They show as no "
            "coverage, which does not mean the ground is stable.",
            "Velocities are relative to the EGMS reference and averaged over the period. They do "
            "not show when movement happened or whether it is speeding up.",
            "The cell value is the median of its points. A single point can sink or rise much "
            "faster than the median.",
            "EGMS Ortho is a 100 m product. It does not show the movement of single buildings.",
            class_note,
            "A screening indication, not an engineering or geotechnical assessment.",
        ],
        "legend": legend(params),
        "method_version": METHOD_VERSION,
        "grid_id": grid.grid_id,
        "provenance": {
            **(aoi.provenance() if aoi else {}),
            "product": "EGMS Ortho (Level 3)",
            "component": "U (vertical)",
            "release": release,
            "product_version": files[0].version,
            "tiles": tiles,
            "inputs": inputs_meta,
            "source_crs": SOURCE_CRS,
            "grid_crs": grid.crs,
            "bbox_wgs84": list(bbox) if bbox else None,
            "area_m": list(area_m) if area_m else list(grid.extent_m),
            "period": [first.isoformat(), last.isoformat()],
            "acquisition_dates": n_dates,
            "points_read": total_read,
            "points_outside_area": total_outside,
            "points_in_area": len(points),
            "points_in_layer": int(stats.loc[kept, "points"].sum()),
            "cells_with_points": len(stats),
            "cells_in_area": len(aoi_cells) if aoi_cells is not None else None,
            "cells_in_layer": len(features),
            "cells_below_min_points": int((~kept).sum()),
            "aggregation": "median of mean_velocity per cell, rounded to 0.01 mm/year",
            "min_points": params.min_points,
            "thresholds_version": params.thresholds_version,
            "classes_source": params.class_source,
            "cells_file": f"cells/{layer_id}.csv",
            "cells_file_sha256": hashlib.sha256(sidecar).hexdigest(),
            "skipped_inputs": notes,
            "pid_check": pid_check,
        },
    }
    manifest = {
        "dataset_id": out.parent.name,
        "dataset_version": out.name,
        "method_version": METHOD_VERSION,
        "sample": False,
        "created_at": (created_at or datetime.now(timezone.utc)).isoformat(timespec="seconds"),
        "code_commit": code_commit or git_commit(),
        "pilot_crs_metric": grid.crs,
    }
    write_dataset(out, manifest, [LayerFiles(meta=meta, coverage=coverage, features=features)])
    (out / "cells").mkdir()
    (out / "cells" / f"{layer_id}.csv").write_bytes(sidecar)
    return Result(
        root=out,
        layer_id=layer_id,
        zones=len(features),
        cells_with_points=len(stats),
        points_used=len(points),
        notes=notes,
        pid_check=pid_check,
    )


def _pid_check(points: pd.DataFrame, pid: str) -> dict[str, Any]:
    row = points.loc[points["pid"] == pid]
    if row.empty:
        return {"pid": pid, "found": False}
    r = row.iloc[0]
    return {
        "pid": pid,
        "found": True,
        "cell_id": r["cell_id"],
        "mean_velocity_mm_yr": float(r["mean_velocity"]),
        "mean_velocity_std_mm_yr": float(r["mean_velocity_std"]),
        "rmse_mm": float(r["rmse"]),
        "easting": float(r["easting"]),
        "northing": float(r["northing"]),
    }


def _bbox(text: str) -> tuple[float, float, float, float]:
    parts = text.split(",")
    if len(parts) != 4:
        raise argparse.ArgumentTypeError("expected west,south,east,north")
    try:
        values = tuple(float(v) for v in parts)
    except ValueError as exc:
        raise argparse.ArgumentTypeError("expected four numbers") from exc
    return values  # type: ignore[return-value]


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument(
        "--input",
        type=Path,
        action="append",
        required=True,
        help="EGMS U .zip or .csv file, or a folder holding them (repeatable)",
    )
    p.add_argument(
        "--out", type=Path, required=True, help="new folder datasets/<dataset_id>/<version>"
    )
    p.add_argument(
        "--bbox",
        type=_bbox,
        help="keep only cells meeting this WGS84 box: west,south,east,north (default: whole grid)",
    )
    p.add_argument(
        "--aoi",
        type=Path,
        help="keep only the cells of this outline, e.g. config/aoi/galati-county.geojson",
    )
    p.add_argument("--check-pid", help="print and record this point, e.g. 40WKPSGf2W")
    p.add_argument("--code-commit", help="override the git commit recorded in the manifest")
    args = p.parse_args(argv)
    try:
        r = build(
            args.input,
            args.out,
            code_commit=args.code_commit,
            check_pid=args.check_pid,
            bbox=args.bbox,
            aoi=load_aoi(args.aoi) if args.aoi else None,
        )
    except (EgmsError, IngestError) as exc:
        print(f"EGMS INGEST FAILED: {exc}", file=sys.stderr)
        return 1
    for note in r.notes:
        print(note)
    print(
        f"{r.points_used} points in the area, {r.cells_with_points} cells with points, "
        f"{r.zones} cells in layer {r.layer_id}"
    )
    if r.pid_check is not None:
        print(f"Point check: {r.pid_check}")
    print(f"Wrote {r.root}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

