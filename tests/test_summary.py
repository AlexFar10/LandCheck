"""The dataset summary behind the Overview and section pages (PRD 12.14, #146).

Areas are checked against an independent computation with pyproj in the pilot's UTM zone, and
every count against the features written. No figure in the summary may be typed in.
"""

import numpy as np
import pytest
from fastapi.testclient import TestClient
from pyproj import Transformer
from shapely import union_all
from shapely.geometry import Polygon, box
from shapely.ops import transform

from landcheck.api.config import Settings
from landcheck.api.dataset import load_dataset
from landcheck.api.main import create_app
from landcheck.api.summary import SummaryError, _histogram, _round_step, build_summary
from landcheck.dataset_files import LayerFiles, write_dataset
from landcheck.grid import CellResult, LayerInfo, grid_layer, load_grid

SOURCE_URL = "https://example.org/source"
VECTOR = "test_vector_v0"
CELLS = "test_cells_v0"
NDVI = "test_ndvi_v0"
MANIFEST = {
    "dataset_id": "test-summary",
    "dataset_version": "s1",
    "method_version": "test-ingest-0",
    "sample": True,
    "created_at": "2026-12-09T00:00:00Z",
    "code_commit": "0" * 40,
    "pilot_crs_metric": "EPSG:32635",
}
# Two overlapping squares: the shared ground must be counted once.
SQUARE_A = [(27.74, 45.60), (27.76, 45.60), (27.76, 45.62), (27.74, 45.62), (27.74, 45.60)]
SQUARE_B = [(27.75, 45.61), (27.77, 45.61), (27.77, 45.63), (27.75, 45.63), (27.75, 45.61)]
COVERAGE = box(27.55, 45.55, 27.95, 45.70)
CLASSES = ["Little or no green vegetation", "Dense green vegetation"]


def meta(layer_id, hazard_type, **extra):
    return {
        "layer_id": layer_id,
        "title": f"TEST DATA {layer_id}",
        "hazard_type": hazard_type,
        "default_visible": False,
        "observation_date": "2024-09-15",
        "sensor": None,
        "source_name": "Test source",
        "source_url": SOURCE_URL,
        "attribution": "Test",
        "meaning": "Test layer.",
        "limitations": ["Test data."],
        "legend": [],
        **extra,
    }


def props(layer_id, hazard_type, **values):
    return {
        "layer_id": layer_id,
        "hazard_type": hazard_type,
        "classification": None,
        "measurement": None,
        "unit": None,
        "observation_date": "2024-09-15",
        "source_name": "Test source",
        "source_url": SOURCE_URL,
        "coverage_status": "observed",
        "method_version": "test-ingest-0",
        "dataset_version": "s1",
        "sample": True,
        **values,
    }


def vector_layer() -> LayerFiles:
    features = [
        {
            "type": "Feature",
            "id": f"{VECTOR}-{name}",
            "geometry": {"type": "Polygon", "coordinates": [ring]},
            "properties": props(VECTOR, "flood_history", classification="Flooded area"),
        }
        for name, ring in (("a", SQUARE_A), ("b", SQUARE_B))
    ]
    coverage = {"type": "Polygon", "coordinates": [list(COVERAGE.exterior.coords)]}
    return LayerFiles(meta(VECTOR, "flood_history"), coverage, features)


def cell_layer() -> LayerFiles:
    grid = load_grid()
    info = LayerInfo(CELLS, "ground_stability", "2024-09-15", "Test source", SOURCE_URL,
                     "test-cells-0", "s1", True)
    results = [
        CellResult(f"E{560000 + 200 * c}_N{5050000 + 200 * r}", "observed", 1.0,
                   measurement=round(c - r * 0.5, 2), unit="mm/year")
        for c in range(6)
        for r in range(4)
    ] + [CellResult("E561200_N5050000", "not_observed", 1.0)]
    features, coverage = grid_layer(grid, info, results)
    return LayerFiles(meta(CELLS, "ground_stability", method_version="test-cells-0",
                           grid_id=grid.grid_id), coverage, features)


def class_layer() -> LayerFiles:
    grid = load_grid()
    info = LayerInfo(NDVI, "land_use", "2024-09-15", "Test source", SOURCE_URL,
                     "test-ndvi-0", "s1", True)
    # Three cells of the second class and one of the first, listed out of legend order.
    labels = [CLASSES[1], CLASSES[1], CLASSES[0], CLASSES[1]]
    results = [
        CellResult(f"E{560000 + 200 * c}_N5052000", "observed", 1.0, classification=label,
                   measurement=0.1 * (c + 1), unit="NDVI")
        for c, label in enumerate(labels)
    ]
    features, coverage = grid_layer(grid, info, results)
    legend = [{"label": label, "color": "#64748B"} for label in CLASSES]
    return LayerFiles(meta(NDVI, "land_use", method_version="test-ndvi-0",
                           grid_id=grid.grid_id, legend=legend), coverage, features)


@pytest.fixture(scope="module")
def root(tmp_path_factory):
    path = tmp_path_factory.mktemp("summary") / "s1"
    write_dataset(path, MANIFEST, [vector_layer(), cell_layer(), class_layer()])
    return path


@pytest.fixture(scope="module")
def summary(root):
    return {layer.layer_id: layer for layer in build_summary(load_dataset(root)).layers}


def utm_hectares(geometry) -> float:
    to_utm = Transformer.from_crs(4326, 32635, always_xy=True)
    return transform(to_utm.transform, geometry).area / 10_000


def test_vector_area_counts_shared_ground_once_in_utm(summary):
    layer = summary[VECTOR]
    expected = utm_hectares(union_all([Polygon(SQUARE_A), Polygon(SQUARE_B)]))
    assert layer.area_crs == "EPSG:32635"
    assert layer.observed_area_ha == pytest.approx(expected, abs=0.05)
    # Less than the two squares added up, because they overlap.
    assert layer.observed_area_ha < utm_hectares(Polygon(SQUARE_A)) * 2
    assert layer.coverage_area_ha == pytest.approx(utm_hectares(COVERAGE), abs=0.05)
    assert (layer.zones, layer.observed_zones, layer.not_observed_zones) == (2, 2, 0)
    assert [(c.label, c.zones, c.share) for c in layer.classes] == [("Flooded area", 2, 1.0)]
    assert layer.measurement is None


def test_grid_area_and_measurements(summary):
    layer = summary[CELLS]
    # 24 observed 200 m cells of the grid in EPSG:32635: 4 ha each.
    assert layer.observed_area_ha == pytest.approx(96.0, abs=0.05)
    assert (layer.zones, layer.observed_zones, layer.not_observed_zones) == (25, 24, 1)
    assert layer.classes == []
    values = [round(c - r * 0.5, 2) for c in range(6) for r in range(4)]
    m = layer.measurement
    assert m is not None and m.unit == "mm/year" and m.zones == 24
    assert m.median == pytest.approx(float(np.median(values)))
    assert (m.min, m.max) == (min(values), max(values))
    assert sum(b.zones for b in m.histogram) == 24
    assert m.histogram[0].lower <= m.min and m.histogram[-1].upper >= m.max
    # Bins touch, with no gap or overlap.
    for left, right in zip(m.histogram, m.histogram[1:]):
        assert left.upper == right.lower


def test_classes_follow_the_legend_and_add_up(summary):
    layer = summary[NDVI]
    assert [(c.label, c.zones) for c in layer.classes] == [(CLASSES[0], 1), (CLASSES[1], 3)]
    assert [c.share for c in layer.classes] == [0.25, 0.75]
    assert layer.measurement is not None and layer.measurement.median == pytest.approx(0.25)


def test_layer_provenance_comes_from_the_manifest(summary):
    layer = summary[CELLS]
    assert layer.method_version == "test-cells-0"
    assert layer.dataset_version == "s1"
    assert layer.sample is True
    assert str(layer.observation_date) == "2024-09-15"


@pytest.mark.parametrize(
    ("raw", "step"),
    [(0.17, 0.2), (1.0, 1.0), (1.75, 2.0), (2.1, 2.5), (3.0, 5.0), (7.0, 10.0), (0.03, 0.05)],
)
def test_histogram_steps_are_round_numbers(raw, step):
    assert _round_step(raw) == pytest.approx(step)


def test_histogram_counts_values_on_edges_once():
    values = np.array([-10.0, -2.5, 0.0, 2.5, 10.0])
    bins = _histogram(values)
    assert sum(b.zones for b in bins) == len(values)
    assert bins[0].lower == -10.0 and bins[-1].upper == 10.0


def test_histogram_of_one_value_is_one_bin():
    bins = _histogram(np.array([1.5, 1.5]))
    assert [(b.lower, b.upper, b.zones) for b in bins] == [(1.5, 1.5, 2)]


def test_mixed_units_fail_loudly(root):
    dataset = load_dataset(root)
    zones = dataset.layers[CELLS].zones
    # The loader refuses such a file, so the zone is changed after loading.
    changed = zones[0].properties.model_copy(update={"unit": "cm/year"})
    object.__setattr__(zones[0], "properties", changed)
    with pytest.raises(SummaryError, match="mixes units"):
        build_summary(dataset)


def test_summary_route_serves_the_fixture_labelled_as_sample():
    client = TestClient(create_app(Settings(dataset_dir=None, cors_origins="")))
    body = client.get("/api/v1/summary").json()
    assert body["sample"] is True
    assert body["layers"] and all(layer["sample"] for layer in body["layers"])
    layer = body["layers"][0]
    assert {"observed_area_ha", "area_crs", "zones", "classes", "measurement"} <= set(layer)


def test_summary_route_without_a_dataset_is_503(tmp_path):
    client = TestClient(create_app(Settings(dataset_dir=tmp_path / "missing")))
    response = client.get("/api/v1/summary")
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "DATASET_UNAVAILABLE"


def test_a_summary_failure_keeps_the_map_working(root, monkeypatch):
    def broken(_dataset):
        raise SummaryError("broken")

    monkeypatch.setattr("landcheck.api.main.build_summary", broken)
    client = TestClient(create_app(Settings(dataset_dir=root, cors_origins="")))
    response = client.get("/api/v1/summary")
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "SUMMARY_UNAVAILABLE"
    assert client.get("/api/v1/layers").status_code == 200
