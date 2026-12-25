"""Ground stability per grid cell from EGMS Ortho vertical tiles (issue #27).

All inputs are synthetic files in the EGMS L3 layout. No real data, no network.
"""

import colorsys
import csv
import json
import math
import zipfile
from datetime import datetime, timezone
from pathlib import Path

import pytest
from pyproj import Transformer

from landcheck.api.dataset import load_dataset
from landcheck.grid import load_grid
from landcheck.ingest import egms_cells as ec
from landcheck.ingest.aoi import load_aoi

GRID = load_grid()
TO_LAEA = Transformer.from_crs(GRID.crs, "EPSG:3035", always_xy=True)
TO_WGS84 = Transformer.from_crs("EPSG:3035", "EPSG:4326", always_xy=True)
STEM_U = "EGMS_L3_E57N26_100km_U_2020_2025_1"
STEM_E = "EGMS_L3_E57N26_100km_E_2020_2025_1"
DATES = ["20201209", "20201221", "20251125"]
SPEC = ["pid", "easting", "northing", "height", "rmse", "mean_velocity", "mean_velocity_std",
        "acceleration", "acceleration_std", "seasonality", "seasonality_std"]
# Layout of the downloaded files (PR #21, docs/GUIDE_DOWNLOAD_PECHEA_DATA.md).
REAL = ["pid", "easting", "northing", "height_ortho", "rmse_ts", "mean_velocity",
        "mean_velocity_std", "acceleration", "acceleration_std", "seasonality",
        "seasonality_std", "gnss_velocity_n", "gnss_velocity_e", "gnss_velocity_u"]

CELL_A = "E578800_N5032000"  # Galati city
CELL_B = "E579000_N5032000"  # its eastern neighbour
PARAMS = ec.CellParams(
    min_points=2,
    class_source=None,
    classes=(
        ec.VelocityClass("sinking fast", -5.0, "#b2182b"),
        ec.VelocityClass("sinking", -2.0, "#ef8a62"),
        ec.VelocityClass("stable", 2.0, "#f7f7f7"),
        ec.VelocityClass("rising", 5.0, "#a1d76a"),
        ec.VelocityClass("rising fast", None, "#4d9221"),
    ),
    thresholds_version="test",
)
CITED = ec.CellParams(2, "Some cited report", PARAMS.classes, "t")
FLOOD_BLUE = "#1d4ed8"  # landcheck/ingest/cems.py


def _pid(i: int) -> str:
    return f"Pt{i:08d}"


def _laea_in(cell: str, dx: float, dy: float) -> tuple[float, float]:
    """EPSG:3035 coordinates of a point dx, dy metres from the cell's lower-left corner."""
    x, y = GRID.cell_origin(cell)
    return TO_LAEA.transform(x + dx, y + dy)


def _rows(points):
    """points: (cell, dx, dy, velocity, std, rmse) -> CSV rows with three dates."""
    rows = []
    for i, (cell, dx, dy, vel, std, rmse) in enumerate(points):
        e, n = _laea_in(cell, dx, dy)
        rows.append([_pid(i), f"{e:.1f}", f"{n:.1f}", 40.5, rmse, vel, std,
                     0.01, 0.02, 0.5, 0.1, 1.0, 2.0, -3.0])
    return rows


POINTS = [
    (CELL_A, 50, 50, -1.0, 0.2, 1.0),
    (CELL_A, 150, 50, -3.0, 0.4, 2.0),
    (CELL_A, 50, 150, -10.0, 0.9, 3.0),
    (CELL_B, 100, 100, -20.0, 0.5, 1.5),  # alone in its cell: below min_points
]


def write_csv(path: Path, rows, header=SPEC):
    """header SPEC writes the 11 columns then dates; REAL adds the gnss columns."""
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow([*header, *DATES])
        for r in rows:
            vals = r[:11] + (r[11:14] if header is REAL else [])
            w.writerow([*vals, 0.0, 1.0, 2.0])
    return path


def write_zip(folder: Path, stem: str, rows, header=SPEC) -> Path:
    csv_path = write_csv(folder / f"{stem}.csv", rows, header)
    zpath = folder / f"{stem}.zip"
    with zipfile.ZipFile(zpath, "w") as zf:
        zf.write(csv_path, f"{stem}.csv")
        zf.writestr(f"{stem}.tif", b"not a raster")
        zf.writestr(f"{stem}.xml", "<metadata/>")
    csv_path.unlink()
    return zpath


def build(inputs, out, params=PARAMS, **kw):
    return ec.build(
        inputs, out, grid=GRID, params=params, code_commit="test",
        created_at=datetime(2026, 12, 1, tzinfo=timezone.utc), **kw,
    )


@pytest.fixture
def raw(tmp_path) -> Path:
    d = tmp_path / "raw"
    d.mkdir()
    write_csv(d / f"{STEM_U}.csv", _rows(POINTS))
    return d


def read_layer(out: Path, layer_id: str) -> dict:
    return json.loads((out / "layers" / f"{layer_id}.geojson").read_text(encoding="utf-8"))


def test_median_per_cell_and_the_dataset_loads(raw, tmp_path):
    out = tmp_path / "datasets" / "galati-ground" / "v1"
    r = build([raw / f"{STEM_U}.csv"], out)
    layer_id = "ground_egms_ortho_vertical_2020_2025"
    assert r.layer_id == layer_id

    dataset = load_dataset(out)  # the API loader checks format, checksums and cell polygons
    zones = read_layer(out, layer_id)["features"]
    assert [z["id"] for z in zones] == [f"{layer_id}-{CELL_A}"]
    props = zones[0]["properties"]
    assert props["measurement"] == -3.0 and props["unit"] == "mm/year"
    assert props["classification"] is None  # classes cite no source
    assert props["coverage_status"] == "observed"
    assert props["observation_date"] == "2025-11-25"  # last date column

    meta = dataset.manifest.layers[0]
    assert meta.grid_id == GRID.grid_id and meta.feature_count == 1
    prov = meta.provenance
    assert prov["component"] == "U (vertical)" and prov["release"] == "2020_2025"
    assert prov["tiles"] == ["E57N26"] and prov["period"] == ["2020-12-09", "2025-11-25"]
    assert prov["points_read"] == 4 and prov["points_in_layer"] == 3
    assert prov["cells_with_points"] == 2 and prov["cells_below_min_points"] == 1
    assert len(prov["inputs"][0]["file_sha256"]) == 64

    with (out / prov["cells_file"]).open(encoding="utf-8") as f:
        cells = {row["cell_id"]: row for row in csv.DictReader(f)}
    a = cells[CELL_A]
    assert (a["points"], a["in_layer"]) == ("3", "1")
    assert a["median_mean_velocity_mm_yr"] == "-3.000"
    assert a["median_mean_velocity_std_mm_yr"] == "0.400"
    assert a["median_rmse_mm"] == "2.000"
    assert (a["min_mean_velocity_mm_yr"], a["max_mean_velocity_mm_yr"]) == ("-10.000", "-1.000")
    assert ec.hashlib.sha256((out / prov["cells_file"]).read_bytes()).hexdigest() == (
        prov["cells_file_sha256"]
    )


def test_cell_below_min_points_is_left_out_so_it_reads_no_coverage(raw, tmp_path):
    out = tmp_path / "ds" / "v1"
    build([raw], out)
    dataset = load_dataset(out)
    layer = next(iter(dataset.layers.values()))
    assert not any(z.id.endswith(CELL_B) for z in layer.zones)
    x, y = GRID.cell_origin(CELL_B)
    lon, lat = Transformer.from_crs(GRID.crs, "EPSG:4326", always_xy=True).transform(
        x + 100, y + 100)
    # A small query box at the cell centre: the API reports no coverage, never a value.
    answer = dataset.query_zones((lon - 1e-5, lat - 1e-5, lon + 1e-5, lat + 1e-5),
                                 [layer.meta.layer_id])
    assert answer["coverage"] == [{"layer_id": layer.meta.layer_id, "status": "none"}]
    assert answer["features"] == []
    with (out / "cells" / f"{layer.meta.layer_id}.csv").open(encoding="utf-8") as f:
        b = next(r for r in csv.DictReader(f) if r["cell_id"] == CELL_B)
    assert (b["points"], b["in_layer"]) == ("1", "0")


def test_min_points_is_read_from_config_and_applies(raw, tmp_path):
    params = ec.cell_params()
    assert params.min_points == 2 and params.class_source is None
    strict = ec.CellParams(4, None, (), "test")
    with pytest.raises(Exception, match="no cell has enough"):
        build([raw], tmp_path / "ds" / "v1", params=strict)


def test_min_points_below_the_grid_rule_is_refused(raw, tmp_path):
    with pytest.raises(ec.EgmsError, match="min_points=1"):
        build([raw], tmp_path / "ds" / "v1", params=ec.CellParams(1, None, (), "t"))


def test_classes_apply_only_with_a_cited_source():
    assert ec.classify(-6, PARAMS) is None
    assert ec.classify(10, PARAMS) is None
    assert ec.classify(-6, CITED) == "sinking fast"


@pytest.mark.parametrize(
    ("velocity", "label"),
    [(-10, "sinking fast"), (-5, "sinking fast"), (-4.99, "sinking"), (-2, "sinking"),
     (-1.99, "stable"), (0, "stable"), (1.99, "stable"), (2, "rising"), (4.99, "rising"),
     (5, "rising fast"), (10, "rising fast")],
)
def test_classes_are_symmetric_and_rising_is_never_sinking(velocity, label):
    assert ec.classify(velocity, CITED) == label
    # Mirror image: same class, other direction.
    mirrored = ec.classify(-velocity, CITED)
    assert mirrored == label.replace("rising", "SINK").replace("sinking", "rising").replace(
        "SINK", "sinking")


@pytest.mark.parametrize("velocity", [math.nan, math.inf, -math.inf])
@pytest.mark.parametrize("params", [PARAMS, CITED], ids=["unclassified", "cited"])
def test_classify_refuses_non_finite_velocities(velocity, params):
    with pytest.raises(ec.EgmsError, match="non-finite"):
        ec.classify(velocity, params)


def test_configured_class_colours_are_hex_and_never_green():
    # PRD 10.4 and 10.5: green implies safety. No configured class may be green, even while
    # the classes are dormant (source: null), since citing a source turns them on.
    configured = ec.cell_params()
    cited = ec.CellParams(2, "x", configured.classes, "t")
    ec._check_classes(cited.classes)  # every colour is #rrggbb
    for c in configured.classes:
        hue, lightness, saturation = colorsys.rgb_to_hls(*(v / 255 for v in _rgb(c.color)))
        is_green = saturation > 0.15 and 75 <= hue * 360 <= 165
        assert not is_green, f"{c.label} uses green {c.color}"


def test_configured_classes_are_symmetric_and_rising_is_never_sinking():
    params = ec.cell_params()
    assert params.class_source is None  # rule 3: placeholders, so no classification yet
    cited = ec.CellParams(2, "x", params.classes, "t")
    for v in (0.5, 2, 3, 5, 10):
        up, down = ec.classify(v, cited), ec.classify(-v, cited)
        assert "Sinking" not in up and "Rising" not in down
        assert up.replace("Rising", "") == down.replace("Sinking", "")
    assert ec.classify(10, cited) != ec.classify(0, cited)


def _rgb(color: str) -> tuple[int, ...]:
    return tuple(int(color.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4))


def test_legend_while_unclassified_is_one_neutral_entry(raw, tmp_path):
    assert ec.legend(PARAMS) == [
        {"label": "Measured vertical velocity, not classified", "color": "#8b7355"}
    ]
    out = tmp_path / "ds" / "v1"
    build([raw], out, params=PARAMS)
    meta = load_dataset(out).manifest.layers[0]
    assert [e.label for e in meta.legend] == ["Measured vertical velocity, not classified"]
    assert any("No stability class is given" in s for s in meta.limitations)


def test_legend_with_a_source_matches_the_classification_values(raw, tmp_path):
    out = tmp_path / "ds" / "v1"
    build([raw], out, params=CITED)
    dataset = load_dataset(out)
    layer = next(iter(dataset.layers.values()))
    labels = [e.label for e in layer.meta.legend]
    assert labels == [c.label for c in CITED.classes]
    assert {z.properties.classification for z in layer.zones} <= set(labels)
    assert layer.zones and all(z.properties.classification for z in layer.zones)
    assert any("Some cited report" in s for s in layer.meta.limitations)
    assert not any("No stability class" in s for s in layer.meta.limitations)


def test_no_legend_colour_is_close_to_the_flood_blue():
    configured = ec.cell_params()
    colours = [ec.UNCLASSIFIED_LEGEND["color"]] + [c.color for c in configured.classes]
    blue = _rgb(FLOOD_BLUE)
    # RGB distance. 100 lets the dark PuOr purple (#542788, about 105 away) through while still
    # refusing blues such as #2563eb (about 29 away).
    for colour in colours:
        distance = sum((a - b) ** 2 for a, b in zip(_rgb(colour), blue)) ** 0.5
        assert distance > 100, f"{colour} is close to the flood blue {FLOOD_BLUE}"


def test_limitations_say_the_value_is_a_median(raw, tmp_path):
    out = tmp_path / "ds" / "v1"
    build([raw], out, params=PARAMS)
    limitations = load_dataset(out).manifest.layers[0].limitations
    assert "The cell value is the median of its points. A single point can sink or rise much " \
        "faster than the median." in limitations


@pytest.mark.parametrize(
    ("classes", "match"),
    [
        ((), "no classes"),
        ((ec.VelocityClass("a", -2, "#000000"),), "max_mm_yr: null"),
        ((ec.VelocityClass("a", 2, "#000000"), ec.VelocityClass("b", -2, "#111111"),
          ec.VelocityClass("c", None, "#222222")), "increase strictly"),
        ((ec.VelocityClass("a", -2, "#000000"), ec.VelocityClass("a", None, "#111111")),
         "unique"),
        ((ec.VelocityClass("a", -2, ""), ec.VelocityClass("b", None, "#111111")), "color"),
        ((ec.VelocityClass("a", -2, "#12345"), ec.VelocityClass("b", None, "#111111")),
         "#rrggbb"),
        ((ec.VelocityClass("a", -2, "red"), ec.VelocityClass("b", None, "#111111")),
         "#rrggbb"),
        ((ec.VelocityClass("a", -2, "#1234567"), ec.VelocityClass("b", None, "#111111")),
         "#rrggbb"),
    ],
)
def test_cited_classes_are_checked(classes, match):
    config = {"version": "t", "ground": {"cell": {"min_points": 2, "vertical_classes": {
        "source": "Some cited report",
        "classes": [{"label": c.label, "max_mm_yr": c.max_mm_yr, "color": c.color}
                    for c in classes],
    }}}}
    with pytest.raises(ec.EgmsError, match=match):
        ec.cell_params(config)


def test_unused_parcel_risk_levels_are_gone():
    from landcheck.core.config import thresholds

    assert "vertical_mm_yr" not in thresholds()["ground"]


def test_east_west_file_is_refused(tmp_path):
    e_csv = write_csv(tmp_path / f"{STEM_E}.csv", _rows(POINTS))
    with pytest.raises(ec.EgmsError, match="only the vertical component"):
        build([e_csv], tmp_path / "ds" / "v1")
    e_zip = write_zip(tmp_path, STEM_E, _rows(POINTS))
    with pytest.raises(ec.EgmsError, match="only the vertical component"):
        build([e_zip], tmp_path / "ds" / "v2")
    # A folder with only E files has nothing to use.
    with pytest.raises(ec.EgmsError, match="no vertical"):
        build([tmp_path], tmp_path / "ds" / "v3")


def test_folder_skips_east_west_and_prefers_the_zip(tmp_path):
    d = tmp_path / "galati"
    d.mkdir()
    write_zip(d, STEM_U, _rows(POINTS), header=REAL)  # downloaded layout, inside the zip
    unpacked = d / STEM_U
    unpacked.mkdir()
    write_csv(unpacked / f"{STEM_U}.csv", _rows(POINTS))
    write_csv(d / f"{STEM_E}.csv", _rows(POINTS))
    out = tmp_path / "ds" / "v1"
    r = build([d], out, check_pid=_pid(1))
    assert any(STEM_E in n for n in r.notes) and any("using the zip" in n for n in r.notes)
    inp = load_dataset(out).manifest.layers[0].provenance["inputs"]
    assert [i["file"] for i in inp] == [f"{STEM_U}.zip"]
    assert inp[0]["csv_member"] == f"{STEM_U}.csv" and len(inp[0]["csv_sha256"]) == 64
    assert inp[0]["columns_read"][3:5] == ["height_ortho", "rmse_ts"]
    assert inp[0]["extra_columns_ignored"] == ["gnss_velocity_n", "gnss_velocity_e",
                                               "gnss_velocity_u"]
    assert r.pid_check["found"] and r.pid_check["mean_velocity_mm_yr"] == -3.0
    assert r.pid_check["cell_id"] == CELL_A


def test_reprojection_of_a_known_galati_point():
    points = ec.pd.DataFrame({"easting": [5716578.0], "northing": [2650597.0]})
    placed, outside = ec.assign_cells(points, GRID)
    assert outside == 0
    x, y = placed["x"].iloc[0], placed["y"].iloc[0]
    lon, lat = Transformer.from_crs(GRID.crs, "EPSG:4326", always_xy=True).transform(x, y)
    assert lat == pytest.approx(45.435, abs=0.005) and lon == pytest.approx(28.008, abs=0.005)
    assert (lon, lat) == pytest.approx(TO_WGS84.transform(5716578, 2650597), abs=1e-7)
    assert placed["cell_id"].iloc[0] == GRID.cell_id(x, y)


def test_bbox_keeps_whole_cells_and_records_the_area(raw, tmp_path):
    to_wgs = Transformer.from_crs(GRID.crs, "EPSG:4326", always_xy=True)
    x, y = GRID.cell_origin(CELL_A)
    lon, lat = to_wgs.transform(x + 100, y + 100)  # centre of cell A only
    out = tmp_path / "ds" / "v1"
    build([raw], out, bbox=(lon - 1e-5, lat - 1e-5, lon + 1e-5, lat + 1e-5))
    prov = load_dataset(out).manifest.layers[0].provenance
    assert prov["area_m"] == [x, y, x + 200, y + 200]
    assert prov["points_outside_area"] == 1 and prov["cells_with_points"] == 1
    with pytest.raises(ec.EgmsError, match="does not overlap"):
        ec.bbox_m(GRID, (10.0, 50.0, 10.1, 50.1))


def test_aoi_keeps_only_the_cells_of_the_county(tmp_path):
    """Four cells with two points each. The county rule keeps a cell when half of it is inside the
    outline: the last two sit just above and just below that, and one is across the border."""
    outside, just_in, just_out = "E576200_N5026800", "E585600_N5091200", "E591000_N5058800"
    cells = [CELL_A, outside, just_in, just_out]
    raw = tmp_path / "raw"
    raw.mkdir()
    write_csv(raw / f"{STEM_U}.csv", _rows([(c, d, 50, -1.0, 0.2, 1.0) for c in cells for d in (50, 150)]))
    aoi = load_aoi()

    everything, county = tmp_path / "all" / "v1", tmp_path / "county" / "v1"
    build([raw], everything)
    build([raw], county, aoi=aoi)
    layer_id = "ground_egms_ortho_vertical_2020_2025"
    kept = [{z["id"].removeprefix(f"{layer_id}-") for z in read_layer(out, layer_id)["features"]}
            for out in (everything, county)]
    assert kept == [set(cells), {CELL_A, just_in}]

    prov = load_dataset(county).manifest.layers[0].provenance
    assert prov["aoi_id"] == aoi.aoi_id and prov["aoi_sha256"] == aoi.sha256
    assert prov["cells_in_area"] == 111_513
    assert (prov["points_read"], prov["points_outside_area"], prov["points_in_layer"]) == (8, 4, 4)
    # The side table holds the same cells as the layer, not the ones across the border.
    side = (county / "cells" / f"{layer_id}.csv").read_text(encoding="utf-8")
    assert outside not in side and just_out not in side and just_in in side


def test_aoi_and_bbox_exclude_each_other_and_a_missing_outline_fails(raw, tmp_path, capsys):
    with pytest.raises(ec.EgmsError, match="not both"):
        build([raw], tmp_path / "ds" / "v1", aoi=load_aoi(), bbox=(27.0, 45.0, 28.0, 46.0))
    assert ec.main(["--input", str(raw), "--out", str(tmp_path / "o" / "v1"), "--code-commit", "x",
                    "--aoi", str(tmp_path / "none.geojson")]) == 1
    assert "missing area of interest" in capsys.readouterr().err


def test_the_credit_is_the_one_the_licence_asks_for(raw, tmp_path):
    out = tmp_path / "ds" / "v1"
    build([raw], out)
    credit = load_dataset(out).manifest.layers[0].attribution
    assert "Generated using European Union's Copernicus Land Monitoring Service information" in credit
    assert "https://doi.org/10.2909/4a14a29b-7db7-40e4-81ad-df3aa8dfbc6f" in credit
    assert "Changes by Land Check" in credit  # a derived product has to say so


def test_points_outside_the_grid_are_counted_not_placed():
    points = ec.pd.DataFrame({"easting": [5716578.0, 5_790_000.0],
                              "northing": [2650597.0, 2_650_000.0]})
    placed, outside = ec.assign_cells(points, GRID)
    assert len(placed) == 1 and outside == 1


@pytest.mark.parametrize(
    "mutate, message",
    [
        (lambda h: [h[0], h[2], h[1], *h[3:]], "column 2"),
        (lambda h: h[:11] + ["not_a_date"], "date columns"),
        (lambda h: h[:11], "date columns"),
    ],
)
def test_bad_header_is_refused(tmp_path, mutate, message):
    path = tmp_path / f"{STEM_U}.csv"
    path.write_text(",".join(mutate([*SPEC, *DATES])) + "\n", encoding="utf-8")
    with pytest.raises(ec.EgmsError, match=message):
        ec.read_header(ec.tile_file(path))


def test_missing_velocity_is_refused(tmp_path):
    rows = _rows(POINTS)
    rows[0][5] = ""
    path = write_csv(tmp_path / f"{STEM_U}.csv", rows)
    with pytest.raises(ec.EgmsError, match="without mean_velocity"):
        build([path], tmp_path / "ds" / "v1")


def test_existing_version_is_not_overwritten(raw, tmp_path):
    out = tmp_path / "ds" / "v1"
    build([raw], out)
    with pytest.raises(ec.EgmsError, match="not empty"):
        build([raw], out)


def test_output_is_reproducible(raw, tmp_path):
    a, b = tmp_path / "a" / "ds" / "v1", tmp_path / "b" / "ds" / "v1"
    build([raw], a)
    build([raw], b)
    for rel in ["manifest.json", "coverage.geojson", "cells/ground_egms_ortho_vertical_2020_2025.csv"]:
        assert (a / rel).read_bytes() == (b / rel).read_bytes()


def test_cli_reports_failure(tmp_path, capsys):
    e_csv = write_csv(tmp_path / f"{STEM_E}.csv", _rows(POINTS))
    assert ec.main(["--input", str(e_csv), "--out", str(tmp_path / "o" / "v1"),
                    "--code-commit", "x"]) == 1
    assert "EGMS INGEST FAILED" in capsys.readouterr().err
