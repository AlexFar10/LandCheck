"""API contract tests (PRD Section 12, docs/LAYER_FORMAT.md, issue #30, LC-21).

tests/test_api.py checks endpoint behaviour on the bundled sample fixture. This file pins the
contract the web app relies on: the exact response shape, field types, allowed enum values and
the error object. Every contract test runs three times, against:

- the bundled sample fixture (landcheck/api/fixtures/sample),
- the real Pechea pilot dataset the container serves (datasets/pilot-pechea/v1), and
- a small dataset written with write_dataset in tmp_path. It holds a source polygon layer, a
  grid detection layer with observed and not_observed cells, and a grid measurement layer with
  its own method_version, so non-null classification, measurement and unit are exercised too.

All values in the written dataset are invented test data and are labelled sample. The pilot
dataset is read as packaged and is not modified.
"""

import math
import re
from datetime import date
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import pytest
from fastapi.testclient import TestClient
from shapely.geometry import box, shape

from landcheck.api.config import REPO_ROOT, Settings
from landcheck.api.main import create_app
from landcheck.dataset_files import LayerFiles, write_dataset
from landcheck.grid import CellResult, LayerInfo, grid_layer, load_grid

# PRD 12.2 plus layer_id, dataset_version and sample (LAYER_FORMAT.md Section 3).
ZONE_PROPERTIES = {
    "layer_id",
    "hazard_type",
    "classification",
    "measurement",
    "unit",
    "observation_date",
    "source_name",
    "source_url",
    "coverage_status",
    "method_version",
    "dataset_version",
    "sample",
}
NULLABLE_ZONE_PROPERTIES = {"classification", "measurement", "unit"}
# PRD 12.6: the detail adds these from its layer.
ZONE_DETAIL_EXTRA = {"meaning", "limitations", "attribution"}
# PRD 12.4 plus sample (LAYER_FORMAT.md Section 2, "Served by /api/v1/layers").
LAYER_FIELDS = {
    "id",
    "title",
    "hazard_type",
    "default_visible",
    "observation_date",
    "sensor",
    "source_name",
    "source_url",
    "attribution",
    "meaning",
    "limitations",
    "legend",
    "feature_count",
    "coverage",
    "method_version",
    "dataset_version",
    "sample",
    "tiles",
    "grid_id",
    "raster",
}
# Manifest fields that are integrity or provenance records and must not be served.
UNSERVED_LAYER_FIELDS = {
    "layer_id",
    "output_sha256",
    "acquired_at_as_published",
    "source_package",
    "source_package_sha256",
    "source_layer",
    "invalid_geometries_repaired",
    "area_ha_before_repair",
    "area_ha_after_repair",
    "provenance",
}
HAZARD_TYPES = {"flood_history", "flood_hazard_zone", "ground_stability", "land_use"}
# LAYER_FORMAT.md Section 4: only these two are stored on a zone.
STORED_COVERAGE = {"observed", "not_observed"}
# PRD 12.5: per-query coverage.
QUERY_COVERAGE = {"full", "partial", "none"}
# LAYER_FORMAT.md Section 3.
UNITS = {"%", "ha", "m", "mm/year", "NDVI"}
# AGENTS.md rule 3, PRD 8.1 rule 2: no risk class without a documented method.
RISK_CLASS_WORDS = {"low", "medium", "moderate", "high"}
ERROR_CODES = {
    "INVALID_BBOX",
    "LAYER_NOT_FOUND",
    "ZONE_NOT_FOUND",
    "NO_RASTER",
    "INVALID_SIZE",
    "INVALID_OPACITY",
    "INTERNAL_ERROR",
    "DATASET_UNAVAILABLE",
    "NOT_FOUND",
    "METHOD_NOT_ALLOWED",
}
ISO_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
WORLD_BBOX = "-180,-90,180,90"
OUTSIDE_BBOX = "21.20,45.70,21.30,45.80"  # Timișoara, outside every dataset
GEOMETRY_TYPES = {"Polygon", "MultiPolygon"}

PILOT_DIR = REPO_ROOT / "datasets" / "pilot-pechea" / "v1"
# The three datasets above have no raster. This one does.
RASTER_DIR = REPO_ROOT / "datasets" / "pechea-s1-flood" / "v3"

# The written test dataset.
SOURCE_URL = "https://example.org/test-source"
POLYGON_LAYER = "contract_polygons_v0"
DETECTION_LAYER = "contract_detection_cells_v0"
MEASUREMENT_LAYER = "contract_measurement_cells_v0"
MANIFEST = {
    "dataset_id": "contract-test",
    "dataset_version": "ct1",
    "method_version": "contract-ingest-0",
    "sample": True,
    "created_at": "2026-12-01T00:00:00Z",
    "code_commit": "0" * 40,
    "pilot_crs_metric": "EPSG:32635",
}


def layer_meta(layer_id: str, hazard_type: str, **extra: Any) -> dict[str, Any]:
    return {
        "layer_id": layer_id,
        "title": f"TEST DATA: {layer_id} (not real)",
        "hazard_type": hazard_type,
        "default_visible": False,
        "observation_date": "2024-09-15",
        "sensor": None,
        "source_name": "Contract test source (not real data)",
        "source_url": SOURCE_URL,
        "attribution": "Contract test data. No real source.",
        "meaning": "Invented test layer.",
        "limitations": ["Test data. Not a result."],
        "legend": [{"label": "Test zone", "color": "#9333EA"}],
        **extra,
    }


def polygon_layer() -> LayerFiles:
    """A source polygon layer with a verbatim source category and an area measurement."""
    coverage = [[27.70, 45.55], [27.90, 45.55], [27.90, 45.70], [27.70, 45.70], [27.70, 45.55]]
    squares = {
        "a1": [[27.74, 45.60], [27.75, 45.60], [27.75, 45.61], [27.74, 45.61], [27.74, 45.60]],
        "b2": [[27.80, 45.65], [27.81, 45.65], [27.81, 45.66], [27.80, 45.66], [27.80, 45.65]],
    }
    features = [
        {
            "type": "Feature",
            "id": f"{POLYGON_LAYER}-{key}",
            "geometry": {"type": "Polygon", "coordinates": [ring]},
            "properties": {
                "layer_id": POLYGON_LAYER,
                "hazard_type": "flood_history",
                "classification": "Flooded area",
                "measurement": 12.5,
                "unit": "ha",
                "observation_date": "2024-09-15",
                "source_name": "Contract test source (not real data)",
                "source_url": SOURCE_URL,
                "coverage_status": "observed",
                "method_version": "contract-ingest-0",
                "dataset_version": "ct1",
                "sample": True,
            },
        }
        for key, ring in squares.items()
    ]
    meta = layer_meta(POLYGON_LAYER, "flood_history", default_visible=True)
    return LayerFiles(meta, {"type": "Polygon", "coordinates": [coverage]}, features)


def cell_layer(
    layer_id: str, hazard_type: str, method_version: str, results: list[CellResult]
) -> LayerFiles:
    grid = load_grid()
    info = LayerInfo(
        layer_id,
        hazard_type,
        "2024-09-15",
        "Contract test source (not real data)",
        SOURCE_URL,
        method_version,
        "ct1",
        True,
    )
    features, coverage = grid_layer(grid, info, results)
    meta = layer_meta(layer_id, hazard_type, method_version=method_version, grid_id=grid.grid_id)
    return LayerFiles(meta, coverage, features)


def detection_layer() -> LayerFiles:
    return cell_layer(
        DETECTION_LAYER,
        "flood_history",
        "contract-detection-0",
        [
            CellResult("E560000_N5050000", "observed", 1.0, measurement=40.0, unit="%"),
            CellResult("E560200_N5050000", "not_observed", 1.0),
            CellResult("E560400_N5050000", "not_observed", 0.8),
        ],
    )


def measurement_layer() -> LayerFiles:
    return cell_layer(
        MEASUREMENT_LAYER,
        "ground_stability",
        "contract-measurement-0",
        [
            CellResult("E560000_N5050000", "observed", 1.0, measurement=-1.5, unit="mm/year"),
            CellResult("E560200_N5050000", "observed", 0.7, measurement=0.0, unit="mm/year"),
        ],
    )


@pytest.fixture(scope="module")
def written_dataset(tmp_path_factory) -> Path:
    root = tmp_path_factory.mktemp("contract") / "ct1"
    write_dataset(root, MANIFEST, [polygon_layer(), detection_layer(), measurement_layer()])
    return root


@pytest.fixture(scope="module", params=["sample_fixture", "pilot_dataset", "written_dataset"])
def client(request) -> TestClient:
    dataset_dir = {
        "sample_fixture": lambda: None,
        "pilot_dataset": lambda: PILOT_DIR,
        "written_dataset": lambda: request.getfixturevalue("written_dataset"),
    }[request.param]()
    return TestClient(create_app(Settings(dataset_dir=dataset_dir, cors_origins="")))


@pytest.fixture(scope="module")
def written_client(written_dataset) -> TestClient:
    return TestClient(create_app(Settings(dataset_dir=written_dataset, cors_origins="")))


@pytest.fixture(scope="module")
def layers(client) -> list[dict[str, Any]]:
    response = client.get("/api/v1/layers")
    assert response.status_code == 200
    return response.json()["layers"]


@pytest.fixture(scope="module")
def all_zones(client) -> dict[str, Any]:
    response = client.get("/api/v1/zones", params={"bbox": WORLD_BBOX})
    assert response.status_code == 200
    return response.json()


# Helpers


def assert_iso_date(value: Any) -> None:
    assert isinstance(value, str) and ISO_DATE.match(value), value
    date.fromisoformat(value)


def assert_url(value: Any) -> None:
    assert isinstance(value, str)
    parsed = urlparse(value)
    assert parsed.scheme in {"http", "https"} and parsed.netloc, value


def assert_non_empty_str(value: Any) -> None:
    assert isinstance(value, str) and value.strip(), value


def assert_wgs84_geometry(geometry: Any) -> None:
    assert isinstance(geometry, dict)
    assert geometry["type"] in GEOMETRY_TYPES
    geom = shape(geometry)
    assert geom.is_valid and not geom.is_empty
    west, south, east, north = geom.bounds
    # (lon, lat): longitude within ±180, latitude within ±90.
    assert -180 <= west <= east <= 180
    assert -90 <= south <= north <= 90


def assert_raster(layer: dict[str, Any]) -> None:
    """PRD 12.4 and 12.10. Checksums, CRS and pixel values stay in the manifest."""
    raster = layer["raster"]
    assert set(raster) == {"url", "resolution_m", "tiles", "classes"}
    assert raster["url"] == f"/api/v1/layers/{layer['id']}/raster.png"
    assert raster["tiles"] == f"/api/v1/tiles/{layer['id']}/{{z}}/{{x}}/{{y}}.png"
    assert raster["resolution_m"] > 0
    assert isinstance(raster["classes"], list) and raster["classes"]
    legend = {entry["label"] for entry in layer["legend"]}
    for cls in raster["classes"]:
        assert set(cls) == {"label", "legend_label"}
        assert_non_empty_str(cls["label"])
        assert cls["legend_label"] in legend


def assert_error(response, status: int, code: str) -> dict[str, Any]:
    assert response.status_code == status
    assert response.headers["content-type"].startswith("application/json")
    body = response.json()
    assert set(body) == {"error"}
    assert set(body["error"]) == {"code", "message", "details"}
    assert body["error"]["code"] == code
    assert body["error"]["code"] in ERROR_CODES
    assert_non_empty_str(body["error"]["message"])
    assert isinstance(body["error"]["details"], dict)
    return body["error"]


def assert_zone_properties(props: dict[str, Any]) -> None:
    """PRD 12.2 field types and LAYER_FORMAT.md Section 3 value rules."""
    # Nullable fields are present with null, never missing.
    assert ZONE_PROPERTIES <= set(props)
    for field in ZONE_PROPERTIES - NULLABLE_ZONE_PROPERTIES:
        assert props[field] is not None, field
    assert_non_empty_str(props["layer_id"])
    assert props["hazard_type"] in HAZARD_TYPES
    assert props["coverage_status"] in STORED_COVERAGE
    assert_iso_date(props["observation_date"])
    assert_non_empty_str(props["source_name"])
    assert_url(props["source_url"])
    assert_non_empty_str(props["method_version"])
    assert_non_empty_str(props["dataset_version"])
    assert isinstance(props["sample"], bool)

    classification = props["classification"]
    assert classification is None or isinstance(classification, str)
    if isinstance(classification, str):
        # Match words, not the whole value, so "High risk" is caught too.
        assert not set(re.findall(r"[a-z]+", classification.lower())) & RISK_CLASS_WORDS

    measurement = props["measurement"]
    if measurement is None:
        # Render null as "Not available", never 0: a unit without a value is a contract break.
        assert props["unit"] is None
    else:
        assert isinstance(measurement, (int, float)) and not isinstance(measurement, bool)
        assert math.isfinite(measurement)
        assert props["unit"] in UNITS

    if props["coverage_status"] == "not_observed":
        assert classification is None and measurement is None


# GET /api/v1/layers (PRD 12.4)


def test_layers_response_has_only_a_layers_list(client):
    body = client.get("/api/v1/layers").json()
    assert set(body) == {"layers"}
    assert isinstance(body["layers"], list) and body["layers"]


def test_layer_objects_have_exactly_the_served_fields(layers):
    for layer in layers:
        assert set(layer) == LAYER_FIELDS
        assert not set(layer) & UNSERVED_LAYER_FIELDS


def test_layer_field_types(layers):
    for layer in layers:
        assert_non_empty_str(layer["id"])
        assert_non_empty_str(layer["title"])
        assert layer["hazard_type"] in HAZARD_TYPES
        assert isinstance(layer["default_visible"], bool)
        assert_iso_date(layer["observation_date"])
        assert layer["sensor"] is None or isinstance(layer["sensor"], str)
        assert_non_empty_str(layer["source_name"])
        assert_url(layer["source_url"])
        assert_non_empty_str(layer["attribution"])
        assert_non_empty_str(layer["meaning"])
        assert isinstance(layer["limitations"], list) and layer["limitations"]
        assert all(isinstance(item, str) and item for item in layer["limitations"])
        assert isinstance(layer["legend"], list)
        for entry in layer["legend"]:
            # coverage_status is optional: docs/LAYER_FORMAT.md, "Legend".
            assert set(entry) in ({"label", "color"}, {"label", "color", "coverage_status"})
            assert entry.get("coverage_status", "observed") in ("observed", "not_observed")
            assert_non_empty_str(entry["label"])
            assert_non_empty_str(entry["color"])
        assert isinstance(layer["feature_count"], int) and layer["feature_count"] >= 0
        assert_wgs84_geometry(layer["coverage"])
        assert_non_empty_str(layer["method_version"])
        assert_non_empty_str(layer["dataset_version"])
        assert isinstance(layer["sample"], bool)
        assert layer["grid_id"] is None or isinstance(layer["grid_id"], str)
        raster = layer["raster"]
        if raster is not None:  # PRD 12.10
            assert_raster(layer)


def test_a_raster_names_its_pixel_classes():
    """The PDF legend takes its labels from raster.classes and its colours from the legend."""
    client = TestClient(create_app(Settings(dataset_dir=RASTER_DIR, cors_origins="")))
    [layer] = client.get("/api/v1/layers").json()["layers"]
    assert set(layer) == LAYER_FIELDS
    assert_raster(layer)
    assert [c["label"] for c in layer["raster"]["classes"]] == [
        "Water mapped",
        "In the scene, no water mapped",
    ]


def test_layers_name_their_grid_and_polygon_layers_none(written_client):
    """Grid layers serve their grid_id, so the map can draw their cells without outlines."""
    layers = written_client.get("/api/v1/layers").json()["layers"]
    served = {layer["id"]: layer["grid_id"] for layer in layers}
    grid_id = load_grid().grid_id
    assert served == {POLYGON_LAYER: None, DETECTION_LAYER: grid_id, MEASUREMENT_LAYER: grid_id}


def test_layer_ids_are_unique(layers):
    ids = [layer["id"] for layer in layers]
    assert len(ids) == len(set(ids))


def test_layers_agree_with_health(client, layers):
    health = client.get("/health").json()
    for layer in layers:
        assert layer["dataset_version"] == health["dataset_version"]
        assert layer["sample"] is health["sample"]


def test_layer_feature_count_matches_served_zones(layers, all_zones):
    for layer in layers:
        served = [z for z in all_zones["features"] if z["properties"]["layer_id"] == layer["id"]]
        assert len(served) == layer["feature_count"]


# GET /api/v1/zones (PRD 12.5)


def test_zones_is_a_feature_collection_with_coverage_member(all_zones):
    assert set(all_zones) == {"type", "coverage", "features"}
    assert all_zones["type"] == "FeatureCollection"
    assert isinstance(all_zones["features"], list)
    assert isinstance(all_zones["coverage"], list)


def test_zones_coverage_has_one_entry_per_layer(all_zones, layers):
    assert [c["layer_id"] for c in all_zones["coverage"]] == [layer["id"] for layer in layers]
    for entry in all_zones["coverage"]:
        assert set(entry) == {"layer_id", "status"}
        assert entry["status"] in QUERY_COVERAGE


def test_zone_features_are_geojson_with_id_at_feature_level(all_zones):
    assert all_zones["features"]
    for feature in all_zones["features"]:
        assert set(feature) == {"type", "id", "geometry", "properties"}
        assert feature["type"] == "Feature"
        assert_non_empty_str(feature["id"])
        assert_wgs84_geometry(feature["geometry"])
        # id and geometry live at Feature level only (PRD 12.2).
        assert "id" not in feature["properties"]
        assert "geometry" not in feature["properties"]


def test_zone_features_have_exactly_the_contract_properties(all_zones):
    for feature in all_zones["features"]:
        assert set(feature["properties"]) == ZONE_PROPERTIES
        assert_zone_properties(feature["properties"])


def test_zone_ids_are_unique(all_zones):
    ids = [f["id"] for f in all_zones["features"]]
    assert len(ids) == len(set(ids))


def test_zone_properties_repeat_their_layer(all_zones, layers):
    """Every zone is traceable on its own (AGENTS.md rule 5, LAYER_FORMAT.md Section 3)."""
    by_id = {layer["id"]: layer for layer in layers}
    for feature in all_zones["features"]:
        props = feature["properties"]
        layer = by_id[props["layer_id"]]
        for field in (
            "hazard_type",
            "observation_date",
            "source_name",
            "source_url",
            "method_version",
            "dataset_version",
            "sample",
        ):
            assert props[field] == layer[field], field


def test_zones_lie_inside_their_layer_coverage(all_zones, layers):
    coverage = {layer["id"]: shape(layer["coverage"]).buffer(1e-6) for layer in layers}
    for feature in all_zones["features"]:
        assert shape(feature["geometry"]).within(coverage[feature["properties"]["layer_id"]])


def test_zones_only_returns_features_that_intersect_the_bbox(client, layers, all_zones):
    west, south, east, north = shape(layers[0]["coverage"]).bounds
    # The south-west quarter of the first layer's coverage.
    bbox = (west, south, (west + east) / 2, (south + north) / 2)
    body = client.get("/api/v1/zones", params={"bbox": ",".join(map(str, bbox))}).json()
    query = box(*bbox)
    expected = {f["id"] for f in all_zones["features"] if shape(f["geometry"]).intersects(query)}
    assert expected, "the bbox must select at least one zone for this test to mean anything"
    returned = [f["id"] for f in body["features"]]
    assert len(returned) == len(set(returned))
    # Every returned zone intersects the bbox, and no intersecting zone is dropped.
    assert set(returned) == expected


def test_zones_outside_every_layer_is_200_empty_and_none(client, layers):
    response = client.get("/api/v1/zones", params={"bbox": OUTSIDE_BBOX})
    assert response.status_code == 200
    body = response.json()
    assert body["type"] == "FeatureCollection"
    assert body["features"] == []
    # No data is reported as no coverage for every layer, never as an empty "safe" result.
    assert body["coverage"] == [{"layer_id": layer["id"], "status": "none"} for layer in layers]


def test_zones_bbox_inside_coverage_is_full(client, layers):
    for layer in layers:
        centre = shape(layer["coverage"]).representative_point()
        bbox = f"{centre.x - 1e-5},{centre.y - 1e-5},{centre.x + 1e-5},{centre.y + 1e-5}"
        body = client.get("/api/v1/zones", params={"bbox": bbox, "layer": layer["id"]}).json()
        assert body["coverage"] == [{"layer_id": layer["id"], "status": "full"}]


def test_zones_bbox_larger_than_coverage_is_partial(all_zones):
    assert {c["status"] for c in all_zones["coverage"]} == {"partial"}


def test_zones_layer_filter_limits_features_and_coverage(client, layers):
    for layer in layers:
        body = client.get(
            "/api/v1/zones", params={"bbox": WORLD_BBOX, "layer": layer["id"]}
        ).json()
        assert [c["layer_id"] for c in body["coverage"]] == [layer["id"]]
        assert len(body["features"]) == layer["feature_count"]
        assert {f["properties"]["layer_id"] for f in body["features"]} <= {layer["id"]}


# GET /api/v1/zones/{id} (PRD 12.6)


def test_zone_detail_is_the_listed_feature_plus_layer_evidence(client, all_zones, layers):
    by_id = {layer["id"]: layer for layer in layers}
    for listed in all_zones["features"]:
        response = client.get(f"/api/v1/zones/{listed['id']}")
        assert response.status_code == 200
        detail = response.json()
        assert set(detail) == {"type", "id", "geometry", "properties"}
        assert detail["type"] == "Feature"
        assert detail["id"] == listed["id"]
        assert detail["geometry"] == listed["geometry"]
        props = detail["properties"]
        assert set(props) == ZONE_PROPERTIES | ZONE_DETAIL_EXTRA
        assert {k: props[k] for k in ZONE_PROPERTIES} == listed["properties"]
        layer = by_id[props["layer_id"]]
        for field in ZONE_DETAIL_EXTRA:
            assert props[field] == layer[field]
        assert_zone_properties(props)


def test_zone_detail_evidence_types(client, all_zones):
    props = client.get(f"/api/v1/zones/{all_zones['features'][0]['id']}").json()["properties"]
    assert_non_empty_str(props["meaning"])
    assert_non_empty_str(props["attribution"])
    assert isinstance(props["limitations"], list) and props["limitations"]
    assert all(isinstance(item, str) and item for item in props["limitations"])


# Values in the written dataset that the sample fixture does not have


def test_written_dataset_serves_values_as_written(written_client):
    body = written_client.get("/api/v1/zones", params={"bbox": WORLD_BBOX}).json()
    props = {f["id"]: f["properties"] for f in body["features"]}

    polygon = props[f"{POLYGON_LAYER}-a1"]
    assert polygon["classification"] == "Flooded area"  # verbatim source category
    assert polygon["measurement"] == 12.5 and polygon["unit"] == "ha"

    observed = props[f"{DETECTION_LAYER}-E560000_N5050000"]
    assert observed["coverage_status"] == "observed"
    assert observed["measurement"] == 40.0 and observed["unit"] == "%"

    for cell in ("E560200_N5050000", "E560400_N5050000"):
        not_observed = props[f"{DETECTION_LAYER}-{cell}"]
        assert not_observed["coverage_status"] == "not_observed"
        assert not_observed["classification"] is None
        assert not_observed["measurement"] is None
        assert not_observed["unit"] is None

    # A measured zero is a value, not a missing one.
    zero = props[f"{MEASUREMENT_LAYER}-E560200_N5050000"]
    assert zero["measurement"] == 0 and zero["unit"] == "mm/year"
    assert props[f"{MEASUREMENT_LAYER}-E560000_N5050000"]["measurement"] == -1.5


def test_written_dataset_uses_per_layer_method_version(written_client):
    layers = {layer["id"]: layer for layer in written_client.get("/api/v1/layers").json()["layers"]}
    assert layers[POLYGON_LAYER]["method_version"] == "contract-ingest-0"  # manifest default
    assert layers[DETECTION_LAYER]["method_version"] == "contract-detection-0"
    assert layers[MEASUREMENT_LAYER]["method_version"] == "contract-measurement-0"


def test_written_dataset_has_every_stored_coverage_status(written_client):
    body = written_client.get("/api/v1/zones", params={"bbox": WORLD_BBOX}).json()
    assert {f["properties"]["coverage_status"] for f in body["features"]} == STORED_COVERAGE


def test_written_dataset_query_coverage_differs_per_layer(written_client):
    # Around the first polygon only: inside the polygon layer coverage, outside the grid cells.
    body = written_client.get("/api/v1/zones", params={"bbox": "27.741,45.601,27.742,45.602"})
    assert body.json()["coverage"] == [
        {"layer_id": POLYGON_LAYER, "status": "full"},
        {"layer_id": DETECTION_LAYER, "status": "none"},
        {"layer_id": MEASUREMENT_LAYER, "status": "none"},
    ]
    assert [f["id"] for f in body.json()["features"]] == [f"{POLYGON_LAYER}-a1"]


# Errors (PRD 12.7)


@pytest.mark.parametrize(
    "bbox",
    [
        None,
        "",
        " ",
        "abc",
        "27.7;45.5;27.9;45.7",
        "27.7 45.5 27.9 45.7",
        "1,2,3",
        "1,2,3,4,5",
        "27.7,45.5,,45.7",
        "27.9,45.5,27.7,45.7",  # west > east
        "27.7,45.7,27.9,45.5",  # south > north
        "27.7,45.5,27.7,45.7",  # zero width
        "27.7,45.5,27.9,45.5",  # zero height
        "45.5,27.7,45.7,27.9,",  # trailing comma
        "-181,45,27,46",
        "27,45,181,46",
        "27,-91,28,46",
        "27,45,28,91",
        "nan,45,28,46",
        "27,45,inf,46",
        "-inf,45,28,46",
    ],
)
def test_invalid_bbox_is_400(client, bbox):
    params = {} if bbox is None else {"bbox": bbox}
    error = assert_error(client.get("/api/v1/zones", params=params), 400, "INVALID_BBOX")
    assert error["message"] == "bbox must be west,south,east,north in WGS84."


def test_invalid_bbox_details_echo_the_input(client):
    error = assert_error(client.get("/api/v1/zones", params={"bbox": "abc"}), 400, "INVALID_BBOX")
    assert error["details"] == {"bbox": "abc"}


def test_invalid_bbox_details_are_truncated(client):
    error = assert_error(
        client.get("/api/v1/zones", params={"bbox": "x" * 5000}), 400, "INVALID_BBOX"
    )
    assert len(error["details"]["bbox"]) <= 200


def test_invalid_bbox_is_checked_before_layer(client):
    response = client.get("/api/v1/zones", params={"bbox": "abc", "layer": "nope"})
    assert_error(response, 400, "INVALID_BBOX")


@pytest.mark.parametrize("layer", ["nope", "", "SAMPLE_FLOOD_HISTORY_V0", "../manifest"])
def test_unknown_layer_is_404(client, layer):
    response = client.get("/api/v1/zones", params={"bbox": WORLD_BBOX, "layer": layer})
    error = assert_error(response, 404, "LAYER_NOT_FOUND")
    assert error["details"] == {"layer": layer}


def test_unknown_layer_details_are_truncated(client):
    response = client.get("/api/v1/zones", params={"bbox": WORLD_BBOX, "layer": "x" * 5000})
    error = assert_error(response, 404, "LAYER_NOT_FOUND")
    assert len(error["details"]["layer"]) <= 200


@pytest.mark.parametrize(
    "zone_id",
    [
        "does-not-exist",
        "sample_flood_history_v0-9999",
        f"{DETECTION_LAYER}-E999999_N9999999",
        "SAMPLE_FLOOD_HISTORY_V0-0001",  # ids are case-sensitive
        "manifest.json",
    ],
)
def test_unknown_zone_is_404(client, zone_id):
    error = assert_error(client.get(f"/api/v1/zones/{zone_id}"), 404, "ZONE_NOT_FOUND")
    assert set(error["details"]) == {"id"}


def test_unknown_zone_details_are_truncated(client):
    error = assert_error(client.get(f"/api/v1/zones/{'x' * 5000}"), 404, "ZONE_NOT_FOUND")
    assert len(error["details"]["id"]) <= 200


def test_unavailable_dataset_error_object_on_every_data_endpoint(tmp_path):
    client = TestClient(create_app(Settings(dataset_dir=tmp_path / "missing")))
    for path, params in (
        ("/api/v1/layers", {}),
        ("/api/v1/zones", {"bbox": WORLD_BBOX}),
        ("/api/v1/zones/any-id", {}),
    ):
        error = assert_error(client.get(path, params=params), 503, "DATASET_UNAVAILABLE")
        assert error["details"] == {}


def test_unavailable_dataset_health_shape(tmp_path):
    client = TestClient(create_app(Settings(dataset_dir=tmp_path / "missing")))
    response = client.get("/health")
    assert response.status_code == 503
    body = response.json()
    assert {"status", "version", "git_commit", "dataset_id", "dataset_version"} <= set(body)
    assert body["status"] == "error"
    # No dataset means no dataset identity, never a stale or default one.
    assert body["dataset_id"] is None
    assert body["dataset_version"] is None
    assert body["sample"] is None
    assert str(tmp_path) not in response.text


@pytest.mark.parametrize(
    ("method", "path", "status", "code"),
    [
        ("GET", "/api/v1/unknown", 404, "NOT_FOUND"),
        ("POST", "/api/v1/layers", 405, "METHOD_NOT_ALLOWED"),
    ],
)
def test_routing_errors_use_the_error_object(client, method, path, status, code):
    response = client.request(method, path)
    error = assert_error(response, status, code)
    assert error["details"] == {}
    if status == 405:
        assert "GET" in response.headers["allow"]
