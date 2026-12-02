"""The API on the packaged pilot dataset (LC-16, PRD Sections 7.2 and 12).

Nothing here skips: the container serves this dataset, so a missing or broken copy must fail CI.
"""

import json
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from shapely.geometry import box, shape

from landcheck.api.config import REPO_ROOT, Settings
from landcheck.api.dataset import load_dataset
from landcheck.api.main import create_app
from landcheck.dataset_files import LayerFiles, write_dataset
from landcheck.grid import CellResult, LayerInfo, grid_layer, load_grid

PILOT_DIR = REPO_ROOT / "datasets" / "pilot-pechea" / "v1"
# PRD 7.2. A different count means the pinned CEMS packages or the ingest changed.
FEATURE_COUNTS = {
    "flood_emsr758_aoi03_fep_v1": 108,
    "flood_emsr758_aoi03_del_v1": 131,
    "flood_emsr758_aoi03_monit01_v1": 237,
}
DEFAULT_LAYER = "flood_emsr758_aoi03_del_v1"  # D-02
WORLD_BBOX = "-180,-90,180,90"
OUTSIDE_BBOX = "21.20,45.70,21.30,45.80"  # Timișoara


def client_for(root: Path) -> TestClient:
    return TestClient(create_app(Settings(dataset_dir=root, cors_origins="")))


@pytest.fixture(scope="module")
def client() -> TestClient:
    return client_for(PILOT_DIR)


@pytest.fixture(scope="module")
def layers(client) -> dict[str, dict[str, Any]]:
    return {layer["id"]: layer for layer in client.get("/api/v1/layers").json()["layers"]}


def get_zones(client: TestClient, bbox: str, **params: str) -> dict[str, Any]:
    response = client.get("/api/v1/zones", params={"bbox": bbox, **params})
    assert response.status_code == 200
    return response.json()


def test_health_reports_the_pilot_dataset(client):
    body = client.get("/health").json()
    assert body["status"] == "ok"
    assert (body["dataset_id"], body["dataset_version"]) == ("pilot-pechea", "v1")
    assert body["sample"] is False


def test_layers_match_the_prd(layers):
    assert {key: layer["feature_count"] for key, layer in layers.items()} == FEATURE_COUNTS
    assert [key for key, layer in layers.items() if layer["default_visible"]] == [DEFAULT_LAYER]
    for layer in layers.values():
        assert layer["hazard_type"] == "flood_history"
        assert layer["sample"] is False
        assert layer["limitations"] and layer["attribution"]


def test_every_zone_is_served_once_and_is_real(client):
    body = get_zones(client, WORLD_BBOX)
    served: dict[str, int] = {}
    for feature in body["features"]:
        props = feature["properties"]
        served[props["layer_id"]] = served.get(props["layer_id"], 0) + 1
        assert props["sample"] is False
        assert props["coverage_status"] == "observed"
    assert served == FEATURE_COUNTS
    assert len({f["id"] for f in body["features"]}) == sum(FEATURE_COUNTS.values())


def test_a_smaller_bbox_returns_exactly_the_zones_that_overlap_it(client, layers):
    west, south, east, north = shape(layers[DEFAULT_LAYER]["coverage"]).bounds
    bbox = (west, south, (west + east) / 2, (south + north) / 2)
    query = box(*bbox)
    expected = {
        f["id"]
        for f in get_zones(client, WORLD_BBOX)["features"]
        if shape(f["geometry"]).intersects(query)
    }
    body = get_zones(client, ",".join(map(str, bbox)))
    assert expected and {f["id"] for f in body["features"]} == expected


def test_outside_the_pilot_is_empty_and_none(client):
    body = get_zones(client, OUTSIDE_BBOX)
    assert body["features"] == []
    assert body["coverage"] == [{"layer_id": key, "status": "none"} for key in FEATURE_COUNTS]


def test_touching_the_coverage_edge_is_none(client, layers):
    """Nothing inside this bbox was looked at, so it must not read as a partial result."""
    _, south, east, north = shape(layers[DEFAULT_LAYER]["coverage"]).bounds
    body = get_zones(client, f"{east},{south},{east + 0.02},{north}")
    assert body["features"] == []
    assert {entry["status"] for entry in body["coverage"]} == {"none"}


def test_covered_with_nothing_mapped_is_full_and_empty(client, layers):
    """Inside coverage without a polygon differs from outside coverage (PRD 8.2)."""
    coverage = shape(layers[DEFAULT_LAYER]["coverage"])
    zones = [
        shape(f["geometry"])
        for f in get_zones(client, WORLD_BBOX, layer=DEFAULT_LAYER)["features"]
    ]
    west, south, east, north = coverage.bounds
    step = 0.02
    candidates = (
        box(west + i * step, south + j * step, west + (i + 1) * step, south + (j + 1) * step)
        for i in range(int((east - west) / step))
        for j in range(int((north - south) / step))
    )
    empty = next(
        c for c in candidates if coverage.contains(c) and not any(z.intersects(c) for z in zones)
    )
    body = get_zones(client, ",".join(map(str, empty.bounds)), layer=DEFAULT_LAYER)
    assert body["features"] == []
    assert body["coverage"] == [{"layer_id": DEFAULT_LAYER, "status": "full"}]


def test_zone_detail_carries_its_layer_evidence(client, layers):
    listed = get_zones(client, WORLD_BBOX, layer=DEFAULT_LAYER)["features"][0]
    detail = client.get(f"/api/v1/zones/{listed['id']}").json()
    assert detail["geometry"] == listed["geometry"]
    for field in ("meaning", "limitations", "attribution"):
        assert detail["properties"][field] == layers[DEFAULT_LAYER][field]


@pytest.mark.parametrize(
    ("path", "params", "status", "code"),
    [
        ("/api/v1/zones", {"bbox": "abc"}, 400, "INVALID_BBOX"),
        ("/api/v1/zones", {"bbox": "27.9,45.5,27.7,45.7"}, 400, "INVALID_BBOX"),
        ("/api/v1/zones", {"bbox": WORLD_BBOX, "layer": "nope"}, 404, "LAYER_NOT_FOUND"),
        ("/api/v1/zones/nope", {}, 404, "ZONE_NOT_FOUND"),
    ],
)
def test_errors_use_the_standard_object(client, path, params, status, code):
    response = client.get(path, params=params)
    assert response.status_code == status
    assert set(response.json()) == {"error"}
    assert response.json()["error"]["code"] == code


def test_other_modules_are_added_as_dataset_entries_only(tmp_path):
    """Ground stability and land use join the real flood layers without an API change."""
    manifest = json.loads((PILOT_DIR / "manifest.json").read_text(encoding="utf-8"))
    coverage = {
        f["properties"]["layer_id"]: f["geometry"]
        for f in json.loads((PILOT_DIR / "coverage.geojson").read_text(encoding="utf-8"))["features"]
    }
    computed = ("feature_count", "output_sha256")
    files = []
    for entry in manifest["layers"]:
        path = PILOT_DIR / "layers" / f"{entry['layer_id']}.geojson"
        meta = {k: v for k, v in entry.items() if k not in computed}
        features = json.loads(path.read_text(encoding="utf-8"))["features"]
        files.append(LayerFiles(meta, coverage[entry["layer_id"]], features))

    grid = load_grid()
    # Invented values. They only exist in tmp_path and test that the API needs no new code.
    modules = {
        "test_ground_v0": ("ground_stability", -1.5, "mm/year"),
        "test_landuse_v0": ("land_use", 0.42, "NDVI"),
    }
    for layer_id, (hazard_type, value, unit) in modules.items():
        info = LayerInfo(
            layer_id,
            hazard_type,
            "2024-09-15",
            "Test source (not real data)",
            "https://example.org/test",
            "test-0",
            manifest["dataset_version"],
            False,
        )
        cell = CellResult("E560000_N5050000", "observed", 1.0, measurement=value, unit=unit)
        features, cells = grid_layer(grid, info, [cell])
        meta = {
            "layer_id": layer_id,
            "title": "TEST DATA (not real)",
            "hazard_type": hazard_type,
            "default_visible": False,
            "observation_date": "2024-09-15",
            "sensor": None,
            "source_name": info.source_name,
            "source_url": info.source_url,
            "attribution": "Test data. No real source.",
            "meaning": "Invented test layer.",
            "limitations": ["Test data. Not a result."],
            "legend": [],
            "method_version": "test-0",
            "grid_id": grid.grid_id,
        }
        files.append(LayerFiles(meta, cells, features))

    root = tmp_path / "v2"
    dataset_fields = {k: v for k, v in manifest.items() if k not in ("layers", "coverage_sha256")}
    write_dataset(root, dataset_fields, files)
    assert set(load_dataset(root).layers) == set(FEATURE_COUNTS) | set(modules)

    client = client_for(root)
    served = {layer["id"]: layer for layer in client.get("/api/v1/layers").json()["layers"]}
    for layer_id, (hazard_type, value, unit) in modules.items():
        assert served[layer_id]["hazard_type"] == hazard_type
        zone_id = f"{layer_id}-E560000_N5050000"
        props = client.get(f"/api/v1/zones/{zone_id}").json()["properties"]
        assert (props["measurement"], props["unit"]) == (value, unit)
