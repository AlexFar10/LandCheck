"""The Sentinel-1 flood layer in the shared format (issue #26).

Synthetic mask on the real grid, so no network and no real data are needed.
"""

import json
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient
from pyproj import Transformer

rasterio = pytest.importorskip("rasterio")
pytest.importorskip("scipy")
from rasterio.transform import from_origin

from landcheck.api.config import Settings
from landcheck.api.dataset import load_dataset
from landcheck.api.main import create_app
from landcheck.ingest import s1_cells
from landcheck.processing.s1_flood import METHOD_VERSION as S1_METHOD

# A cell corner. The mask is 600 m x 600 m: 3 x 3 cells.
ORIGIN_X, ORIGIN_Y = 560000, 5050000
CREATED = datetime(2026, 12, 2, 12, 0, tzinfo=timezone.utc)
SCENES = {
    "before": "S1A_IW_GRDH_1SDV_20240902T042150_20240902T042215_055481_06C4C3_060D",
    "event": "S1A_IW_GRDH_1SDV_20240914T042150_20240914T042215_055656_06CBAD_DE46",
}


def mask_array() -> np.ndarray:
    """60 x 60 pixels of 10 m. Rows go north to south, cells are 20 x 20 pixels."""
    a = np.zeros((60, 60), dtype="uint8")
    a[0:20, 0:20] = 1  # top-left cell: all water
    a[0:10, 20:40] = 1  # top-middle cell: half water (200 of 400 pixels)
    a[20:40, 40:60] = s1_cells.MASK_NODATA  # middle-right cell: no data, left out
    a[40:52, 0:20] = (
        255  # bottom-left cell: 12 of 20 rows without data, 40% valid, left out
    )
    # bottom-middle cell: 10 water pixels (2.5%), fully valid
    a[50:52, 20:25] = (
        1  # a few water pixels in the bottom-middle cell: 10 pixels, 100% valid
    )
    return a


def write_inputs(tmp_path: Path, data: np.ndarray | None = None) -> tuple[Path, Path]:
    data = mask_array() if data is None else data
    mask = tmp_path / "mask.tif"
    with rasterio.open(
        mask,
        "w",
        driver="GTiff",
        height=data.shape[0],
        width=data.shape[1],
        count=1,
        dtype="uint8",
        crs="EPSG:32635",
        transform=from_origin(ORIGIN_X, ORIGIN_Y + 600, 10, 10),
        nodata=255,
    ) as dst:
        dst.write(data, 1)
    report = {
        "method_version": S1_METHOD,
        "validated": False,
        "export_settings": {
            "scenes": SCENES, "relative_orbit": 109, "orbit_direction": "descending",
            "platform": "Google Earth Engine, code editor", "event_date": "2024-09-14",
        },
        "parameters": {"water_vv_db": -18.0, "change_db": -3.0},
        "inputs": {
            k: {"file": f"{k}.tif", "sha256": "a" * 64}
            for k in ("before", "event", "jrc")
        },
        "final_area_ha": round(int((data == 1).sum()) * 0.01, 2),
    }
    report_path = tmp_path / "report.json"
    report_path.write_text(json.dumps(report), encoding="utf-8")
    return mask, report_path


def run(tmp_path: Path, name: str, parent: str = "ds", **kw) -> Path:
    mask, report = write_inputs(tmp_path)
    out = tmp_path / parent / name
    s1_cells.build(mask, report, out, code_commit="abc123", created_at=CREATED, **kw)
    return out


@pytest.fixture()
def dataset(tmp_path: Path) -> Path:
    return run(tmp_path, "v1")


def zones(root: Path) -> dict[str, dict]:
    layer = json.loads(
        (root / "layers" / "flood_s1_pechea_20240914.geojson").read_text("utf-8")
    )
    return {f["id"].split("-")[-1]: f for f in layer["features"]}


def test_the_dataset_loads_with_the_api_loader(dataset):
    loaded = load_dataset(dataset)
    assert loaded.manifest.dataset_id == "ds"
    assert [layer.layer_id for layer in loaded.manifest.layers] == [
        "flood_s1_pechea_20240914"
    ]


def test_cells_follow_the_cell_rule(dataset):
    z = zones(dataset)
    full = z["E560000_N5050400"]["properties"]  # top-left: all water
    assert (full["coverage_status"], full["measurement"], full["unit"]) == (
        "observed",
        100.0,
        "%",
    )
    half = z["E560200_N5050400"]["properties"]
    assert (half["coverage_status"], half["measurement"]) == ("observed", 50.0)
    dry = z["E560400_N5050400"]["properties"]  # valid, no water mapped
    assert (dry["coverage_status"], dry["measurement"], dry["unit"]) == (
        "not_observed",
        None,
        None,
    )
    few = z["E560200_N5050000"]["properties"]
    assert few["measurement"] == 2.5  # 10 of 400 pixels
    assert all(p["properties"]["classification"] is None for p in z.values())
    assert all(
        p["properties"]["method_version"] == s1_cells.METHOD_VERSION for p in z.values()
    )


def test_cells_without_enough_valid_radar_data_are_left_out(dataset):
    z = zones(dataset)
    assert "E560400_N5050200" not in z  # no data at all
    assert "E560000_N5050000" not in z  # only 40% valid, below min_valid_share
    assert len(z) == 7


def test_clicks_outside_the_scene_footprint_are_no_coverage(dataset):
    client = TestClient(create_app(Settings(dataset_dir=dataset, cors_origins="")))
    layer = "flood_s1_pechea_20240914"

    def status(bbox: str) -> str:
        body = client.get("/api/v1/zones", params={"bbox": bbox}).json()
        return {c["layer_id"]: c["status"] for c in body["coverage"]}[layer]

    # Inside the layer: a cell of the footprint. Left-out cell inside the raster, and far away.
    to_wgs = Transformer.from_crs("EPSG:32635", "EPSG:4326", always_xy=True)

    def point_bbox(x: float, y: float) -> str:
        lon, lat = to_wgs.transform(x, y)
        return f"{lon - 1e-6},{lat - 1e-6},{lon + 1e-6},{lat + 1e-6}"

    assert status(point_bbox(ORIGIN_X + 100, ORIGIN_Y + 500)) == "full"
    assert status(point_bbox(ORIGIN_X + 500, ORIGIN_Y + 300)) == "none"  # nodata cell
    assert status(point_bbox(ORIGIN_X + 5000, ORIGIN_Y + 5000)) == "none"


def test_manifest_records_scenes_versions_and_checksum(dataset):
    manifest = json.loads((dataset / "manifest.json").read_text("utf-8"))
    layer = manifest["layers"][0]
    prov = layer["provenance"]
    assert prov["scene_ids"] == SCENES
    assert (
        layer["method_version"] == manifest["method_version"] == s1_cells.METHOD_VERSION
    )
    assert prov["s1_method_version"] == S1_METHOD
    assert prov["thresholds_version"] and prov["thresholds_status"] == "unvalidated"
    assert prov["mask_sha256"] and prov["report_sha256"]
    assert layer["output_sha256"] and layer["feature_count"] == 7
    assert layer["grid_id"] == "galati-utm35n-200m-v1"
    assert layer["default_visible"] is False
    assert layer["observation_date"] == "2024-09-14"
    assert layer["limitations"] and layer["meaning"]


def test_a_second_run_gives_identical_files(tmp_path):
    # The dataset version is written into every zone, so two runs are compared under the same
    # version name in two folders.
    first = run(tmp_path, "v1", parent="ds")
    second = run(tmp_path, "v1", parent="ds2")
    for rel in ("layers/flood_s1_pechea_20240914.geojson", "coverage.geojson"):
        assert (first / rel).read_bytes() == (second / rel).read_bytes()
    a = json.loads((first / "manifest.json").read_text("utf-8"))
    b = json.loads((second / "manifest.json").read_text("utf-8"))
    assert a["layers"][0]["output_sha256"] == b["layers"][0]["output_sha256"]
    assert a["coverage_sha256"] == b["coverage_sha256"]


def test_a_report_from_another_run_is_refused(tmp_path):
    mask, report = write_inputs(tmp_path)
    data = json.loads(report.read_text("utf-8"))
    data["final_area_ha"] = 99.0
    report.write_text(json.dumps(data), encoding="utf-8")
    with pytest.raises(s1_cells.S1CellsError, match="not from the same run"):
        s1_cells.build(
            mask, report, tmp_path / "x" / "v1", code_commit="abc", created_at=CREATED
        )


def test_a_mask_outside_the_grid_or_misaligned_is_refused(tmp_path):
    mask, report = write_inputs(tmp_path)
    with rasterio.open(mask, "r+") as dst:
        dst.transform = from_origin(
            ORIGIN_X + 5, ORIGIN_Y + 600, 10, 10
        )  # half a pixel off 10 m
    with pytest.raises(s1_cells.S1CellsError, match="aligned"):
        s1_cells.build(
            mask, report, tmp_path / "x" / "v1", code_commit="abc", created_at=CREATED
        )


def test_an_existing_version_is_never_overwritten(tmp_path):
    out = run(tmp_path, "v1")
    mask, report = tmp_path / "mask.tif", tmp_path / "report.json"
    with pytest.raises(s1_cells.S1CellsError, match="not empty"):
        s1_cells.build(mask, report, out, code_commit="abc", created_at=CREATED)


def test_the_legend_colours_cells_by_coverage_status(dataset):
    """The cells have no source class, so each status has its own legend entry (#76)."""
    manifest = json.loads((dataset / "manifest.json").read_text("utf-8"))
    (layer,) = manifest["layers"]
    statuses = [entry.get("coverage_status") for entry in layer["legend"]]
    assert statuses == ["observed", "not_observed"]
    cells = zones(dataset).values()
    assert all(cell["properties"]["classification"] is None for cell in cells)


SCENES_2016 = {
    "before": "S1A_IW_GRDH_1SDV_20161002T042113_20161002T042138_013306_015354_534D",
    "event": "S1A_IW_GRDH_1SDV_20161014T042113_20161014T042138_013481_0158DA_20CE",
}


def run_2016(tmp_path: Path, mutate=None) -> Path:
    mask, report = write_inputs(tmp_path)
    rep = json.loads(report.read_text("utf-8"))
    rep["export_settings"] |= {"scenes": SCENES_2016, "event_date": "2016-10-14", "relative_orbit": 109}
    rep["sensitivity"] = [{"area_ha": 133.0}, {"area_ha": 408.46}]
    if mutate:
        mutate(rep)
    report.write_text(json.dumps(rep), encoding="utf-8")
    out = tmp_path / "ds16" / "v1"
    s1_cells.build(mask, report, out, code_commit="abc123", created_at=CREATED)
    return out


def test_2016_layer_has_its_own_id_text_and_no_2024_claims(tmp_path: Path):
    out = run_2016(tmp_path)
    manifest = json.loads((out / "manifest.json").read_text("utf-8"))
    layer = manifest["layers"][0]
    assert layer["layer_id"] == "flood_s1_pechea_20161014" and layer["default_visible"] is False
    assert layer["observation_date"] == "2016-10-14"
    text = json.dumps(layer)
    assert "2 October" in text and "October 2016" in text and "orbit 109 descending" in text
    for wrong in ("CEMS First Estimate", "2 September", "13-14 September"):
        assert wrong not in text
    limits = " ".join(layer["limitations"])
    assert "no reference map" in limits and "1 to 2 days after the flood peak" in limits
    assert "not validated" in limits and "about 130 to 410 ha" in limits


def test_an_event_without_a_description_stops(tmp_path: Path):
    def other(rep):
        rep["export_settings"]["event_date"] = "2030-01-10"
        rep["export_settings"]["scenes"] = {
            "before": "S1A_IW_GRDH_1SDV_20300104T042113_20300104T042138_000001_000001_AAAA",
            "event": "S1A_IW_GRDH_1SDV_20300110T042113_20300110T042138_000002_000002_BBBB",
        }
    with pytest.raises(s1_cells.S1CellsError, match="no description"):
        run_2016(tmp_path, other)
