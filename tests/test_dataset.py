"""Shared layer format: writing and strict loading of datasets (issue #23)."""

import json
import shutil
from pathlib import Path

import pytest

from landcheck.api.config import SAMPLE_DATASET_DIR
from landcheck.api.dataset import DatasetError, load_dataset
from landcheck.dataset_files import (
    DatasetWriteError,
    LayerFiles,
    canonical_json,
    sha256,
    write_dataset,
)
from landcheck.grid import CellResult, LayerInfo, grid_layer, load_grid

SOURCE_URL = "https://example.org/source"
VECTOR = "test_vector_v0"
CELLS = "test_cells_v0"

MANIFEST = {
    "dataset_id": "test-dataset",
    "dataset_version": "t1",
    "method_version": "test-ingest-0",
    "sample": True,
    "created_at": "2026-11-26T00:00:00Z",
    "code_commit": "0" * 40,
    "pilot_crs_metric": "EPSG:32635",
}


def layer_meta(layer_id: str, hazard_type: str, **extra) -> dict:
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


def vector_layer() -> LayerFiles:
    square = [[27.74, 45.60], [27.75, 45.60], [27.75, 45.61], [27.74, 45.61], [27.74, 45.60]]
    coverage = [[27.70, 45.55], [27.90, 45.55], [27.90, 45.70], [27.70, 45.70], [27.70, 45.55]]
    feature = {
        "type": "Feature",
        "id": f"{VECTOR}-0001",
        "geometry": {"type": "Polygon", "coordinates": [square]},
        "properties": {
            "layer_id": VECTOR,
            "hazard_type": "flood_history",
            "classification": "Flooded area",
            "measurement": None,
            "unit": None,
            "observation_date": "2024-09-15",
            "source_name": "Test source",
            "source_url": SOURCE_URL,
            "coverage_status": "observed",
            "method_version": "test-ingest-0",
            "dataset_version": "t1",
            "sample": True,
        },
    }
    meta = layer_meta(
        VECTOR,
        "flood_history",
        acquired_at_as_published="2024-09-15T15:59:00",
        source_package="TEST_PACKAGE.zip",
        source_package_sha256="a" * 64,
        source_layer="observedEventA",
        invalid_geometries_repaired=0,
        area_ha_before_repair=1.0,
        area_ha_after_repair=1.0,
        provenance={"note": "anything else the ingest records"},
    )
    return LayerFiles(meta, {"type": "Polygon", "coordinates": [coverage]}, [feature])


def cell_layer() -> LayerFiles:
    grid = load_grid()
    info = LayerInfo(
        CELLS,
        "ground_stability",
        "2024-09-15",
        "Test source",
        SOURCE_URL,
        "test-cells-0",
        "t1",
        True,
    )
    results = [
        CellResult("E560000_N5050000", "observed", 1.0, measurement=-1.5, unit="mm/year"),
        CellResult("E560200_N5050000", "observed", 0.7, measurement=0.4, unit="mm/year"),
    ]
    features, coverage = grid_layer(grid, info, results)
    meta = layer_meta(
        CELLS, "ground_stability", method_version="test-cells-0", grid_id=grid.grid_id
    )
    return LayerFiles(meta, coverage, features)


@pytest.fixture
def root(tmp_path) -> Path:
    path = tmp_path / "t1"
    write_dataset(path, MANIFEST, [vector_layer(), cell_layer()])
    return path


def rewrite_layer(root: Path, layer_id: str, change) -> None:
    """Change a layer file and update its manifest checksum, so only the change is tested."""
    path = root / "layers" / f"{layer_id}.geojson"
    data = json.loads(path.read_text(encoding="utf-8"))
    change(data["features"])
    raw = canonical_json(data)
    path.write_bytes(raw)
    manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
    for entry in manifest["layers"]:
        if entry["layer_id"] == layer_id:
            entry["output_sha256"] = sha256(raw)
            entry["feature_count"] = len(data["features"])
    (root / "manifest.json").write_bytes(canonical_json(manifest))


def rewrite_manifest(root: Path, change) -> None:
    manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
    change(manifest)
    (root / "manifest.json").write_bytes(canonical_json(manifest))


def props(index: int = 0, **values):
    def change(features):
        features[index]["properties"].update(values)

    return change


# Writing and loading


def test_written_dataset_loads_with_both_layer_kinds(root):
    dataset = load_dataset(root)
    assert set(dataset.layers) == {VECTOR, CELLS}
    assert len(dataset.layers[VECTOR].zones) == 1
    assert [z.id for z in dataset.layers[CELLS].zones] == [
        f"{CELLS}-E560000_N5050000",
        f"{CELLS}-E560200_N5050000",
    ]
    manifest = dataset.manifest
    assert manifest.method_version_of(dataset.layers[VECTOR].meta) == "test-ingest-0"
    assert manifest.method_version_of(dataset.layers[CELLS].meta) == "test-cells-0"
    assert dataset.layers[VECTOR].meta.provenance == {"note": "anything else the ingest records"}


def test_writer_is_byte_identical_across_runs(tmp_path, root):
    again = tmp_path / "again"
    write_dataset(again, MANIFEST, [vector_layer(), cell_layer()])
    files = sorted(p.relative_to(root) for p in root.rglob("*") if p.is_file())
    assert files == sorted(p.relative_to(again) for p in again.rglob("*") if p.is_file())
    for rel in files:
        assert (root / rel).read_bytes() == (again / rel).read_bytes()


def test_writer_never_overwrites_a_version(root):
    with pytest.raises(DatasetWriteError, match="not empty"):
        write_dataset(root, MANIFEST, [vector_layer()])


def test_writer_computes_counts_and_checksums_itself(tmp_path):
    layer = vector_layer()
    layer.meta["output_sha256"] = "0" * 64
    with pytest.raises(DatasetWriteError, match="computed"):
        write_dataset(tmp_path / "x", MANIFEST, [layer])


def test_bundled_sample_fixture_follows_the_format():
    dataset = load_dataset(SAMPLE_DATASET_DIR)
    assert dataset.manifest.sample is True


# Integrity (PRD 7.5 step 8, 12.7 checksum failure)


def test_changed_layer_file_fails_its_checksum(root):
    path = root / "layers" / f"{VECTOR}.geojson"
    path.write_bytes(path.read_bytes().replace(b"Flooded area", b"Flooded areA"))
    with pytest.raises(DatasetError, match="Checksum mismatch"):
        load_dataset(root)


def test_changed_coverage_file_fails_its_checksum(root):
    path = root / "coverage.geojson"
    path.write_bytes(path.read_bytes() + b"\n")
    with pytest.raises(DatasetError, match="Checksum mismatch"):
        load_dataset(root)


def test_feature_count_must_match(root):
    rewrite_manifest(root, lambda m: m["layers"][0].update(feature_count=5))
    with pytest.raises(DatasetError, match="manifest says 5"):
        load_dataset(root)


@pytest.mark.parametrize(
    "field", ["created_at", "code_commit", "pilot_crs_metric", "coverage_sha256"]
)
def test_prd_7_4_manifest_fields_are_required(root, field):
    rewrite_manifest(root, lambda m: m.pop(field))
    with pytest.raises(DatasetError, match=field):
        load_dataset(root)


def test_unknown_manifest_fields_are_rejected(root):
    rewrite_manifest(root, lambda m: m["layers"][0].update(area_ha_published_column=1.0))
    with pytest.raises(DatasetError, match="area_ha_published_column"):
        load_dataset(root)


# Zone values (PRD 8.2, 12.2)


@pytest.mark.parametrize(
    ("change", "message"),
    [
        (props(measurement=1.5), "unit is required"),
        (props(unit="ha"), "unit without"),
        (props(coverage_status="not_observed"), "not_observed zones carry no"),
        (props(coverage_status="no_coverage"), "coverage_status"),
        (props(coverage_status="not_assessed"), "coverage_status"),
        (props(sample=False), "sample does not match"),
        (props(observation_date="2024-09-14"), "observation_date does not match"),
        (props(source_name="Other"), "source_name does not match"),
        (props(source_url="https://example.org/other"), "source_url does not match"),
        (props(method_version="other-0"), "method_version does not match"),
        (props(hazard_type="land_use"), "hazard_type does not match"),
    ],
)
def test_zone_values_that_break_the_format_fail(root, change, message):
    rewrite_layer(root, VECTOR, change)
    with pytest.raises(DatasetError, match=message):
        load_dataset(root)


def test_not_observed_zone_without_values_loads(root):
    rewrite_layer(root, VECTOR, props(coverage_status="not_observed", classification=None))
    zone = load_dataset(root).layers[VECTOR].zones[0]
    assert zone.properties.coverage_status == "not_observed"


def test_zone_outside_its_coverage_fails(root):
    def move(features):
        ring = features[0]["geometry"]["coordinates"][0]
        features[0]["geometry"]["coordinates"][0] = [[x + 1.0, y] for x, y in ring]

    rewrite_layer(root, VECTOR, move)
    with pytest.raises(DatasetError, match="outside its layer coverage"):
        load_dataset(root)


def test_coverage_check_allows_a_few_decimetres_and_not_a_metre():
    # The tolerance (about 0.1 m) absorbs rounding between a zone and the coverage built from the
    # same polygons. The check measures the part that sticks out, not a buffer of the coverage,
    # which took two minutes on the ANAR flood zones (#37).
    import numpy as np
    import shapely
    from shapely.geometry import box

    from landcheck.api.dataset import _outside_coverage

    coverage = box(0, 0, 1, 1)
    shapes = np.array(
        [box(0.2, 0.2, 0.4, 0.4), box(0.5, 0.5, 1 + 5e-7, 0.9), box(0.5, 0.5, 1 + 1e-5, 0.9)],
        dtype=object,
    )
    assert list(_outside_coverage(coverage, shapes)) == [2]
    # A zone that spans a gap in the coverage has no vertex in the gap (review of #143).
    two_areas = shapely.union(box(0, 0, 1, 1), box(2, 0, 3, 1))
    bridge = np.array([box(0.5, 0.2, 2.5, 0.8)], dtype=object)
    assert list(_outside_coverage(two_areas, bridge)) == [0]
    assert len(_outside_coverage(coverage, np.array([], dtype=object))) == 0


# Grid layers


def test_grid_zone_must_have_its_cell_polygon(root):
    def shrink(features):
        ring = features[0]["geometry"]["coordinates"][0]
        ring[2] = [ring[2][0] - 0.0005, ring[2][1]]

    rewrite_layer(root, CELLS, shrink)
    with pytest.raises(DatasetError, match="not the polygon of its grid cell"):
        load_dataset(root)


@pytest.mark.parametrize(
    ("zone_id", "message"),
    [
        ("E560000_N5050000", "grid zone ids must be"),
        (f"{CELLS}-cell-1", "Invalid cell id"),
        (f"{CELLS}-E560100_N5050000", "not on the 200 m grid"),
    ],
)
def test_grid_zone_id_must_name_its_cell(root, zone_id, message):
    rewrite_layer(root, CELLS, lambda features: features[0].update(id=zone_id))
    with pytest.raises(DatasetError, match=message):
        load_dataset(root)


def test_unknown_grid_id_fails(root):
    rewrite_manifest(root, lambda m: m["layers"][1].update(grid_id="no-such-grid"))
    with pytest.raises(DatasetError, match="Unknown grid_id"):
        load_dataset(root)


# Layout


def test_layer_file_not_in_manifest_fails(root):
    (root / "layers" / "extra.geojson").write_text('{"features": []}', encoding="utf-8")
    with pytest.raises(DatasetError, match="do not match the manifest"):
        load_dataset(root)


def test_sample_fixture_copy_with_edited_layer_fails(tmp_path):
    copy = tmp_path / "sample"
    shutil.copytree(SAMPLE_DATASET_DIR, copy)
    path = copy / "layers" / "sample_flood_history_v0.geojson"
    path.write_text(
        path.read_text(encoding="utf-8").replace("observed", "not_observed"), encoding="utf-8"
    )
    with pytest.raises(DatasetError, match="Checksum mismatch"):
        load_dataset(copy)


# Lean zones and bulk checks (issue #82)


def test_zones_with_equal_values_share_one_validated_copy(root):
    rewrite_layer(root, CELLS, props(1, measurement=-1.5))
    first, second = load_dataset(root).layers[CELLS].zones
    assert first.properties is second.properties
    assert first.properties_json is second.properties_json


def test_a_later_zone_with_one_wrong_value_still_fails(root):
    # The first zone's validation must not let a nearly equal one through.
    rewrite_layer(root, CELLS, props(1, measurement=-1.5, source_name="Other"))
    with pytest.raises(DatasetError, match="E560200_N5050000: source_name does not match"):
        load_dataset(root)


def test_zone_feature_is_the_stored_geometry_and_validated_properties(root):
    dataset = load_dataset(root)
    stored = json.loads((root / "layers" / f"{CELLS}.geojson").read_text(encoding="utf-8"))
    for zone, source in zip(dataset.layers[CELLS].zones, stored["features"]):
        feature = zone.feature({"extra": 1})
        assert feature == {
            "type": "Feature",
            "id": source["id"],
            "geometry": source["geometry"],
            "properties": {**zone.properties.model_dump(mode="json"), "extra": 1},
        }


def ring_of(features, index=0):
    return features[index]["geometry"]["coordinates"]


@pytest.mark.parametrize(
    "change",
    [
        lambda f: ring_of(f)[0].pop(1),  # four points
        lambda f: ring_of(f).append(ring_of(f)[0]),  # a hole
        lambda f: f[0]["geometry"].update(type="MultiPolygon"),
        lambda f: ring_of(f)[0].__setitem__(1, ["27.7", "45.6"]),
        lambda f: ring_of(f)[0].__setitem__(1, [27.7]),
        lambda f: ring_of(f)[0].reverse(),  # same square, clockwise
        lambda f: f[0].update(geometry=None),
    ],
)
def test_grid_zone_with_another_shape_fails(root, change):
    rewrite_layer(root, CELLS, change)
    with pytest.raises(DatasetError, match="not the polygon of its grid cell"):
        load_dataset(root)


def test_grid_zone_outside_its_coverage_fails(root):
    other = "E560400_N5050000"

    def move(features):
        features[1].update(id=f"{CELLS}-{other}", geometry=load_grid().cell_geometry(other))

    rewrite_layer(root, CELLS, move)
    with pytest.raises(DatasetError, match=f"{other}: geometry is outside its layer coverage"):
        load_dataset(root)


def block_layer(columns: int = 12, rows: int = 9) -> LayerFiles:
    """A block of cells with a hole, so bounding boxes can fall inside, across and between."""
    grid = load_grid()
    info = LayerInfo(CELLS, "ground_stability", "2024-09-15", "Test source", SOURCE_URL,
                     "test-cells-0", "t1", True)
    results = [
        CellResult(f"E{560000 + 200 * c}_N{5050000 + 200 * r}", "observed", 1.0,
                   measurement=round(c * 0.1 - r * 0.05, 2), unit="mm/year")
        for c in range(columns)
        for r in range(rows)
        if not (4 <= c <= 6 and 3 <= r <= 5)
    ]
    features, coverage = grid_layer(grid, info, results)
    meta = layer_meta(CELLS, "ground_stability", method_version="test-cells-0", grid_id=grid.grid_id)
    return LayerFiles(meta, coverage, features)


def test_bbox_queries_match_a_scan_of_every_zone(tmp_path):
    import random

    from shapely.geometry import box, shape

    root = tmp_path / "block"
    write_dataset(root, MANIFEST, [vector_layer(), block_layer()])
    dataset = load_dataset(root)
    layers = list(dataset.layers)
    stored = {
        layer_id: json.loads((root / "layers" / f"{layer_id}.geojson").read_text(encoding="utf-8"))
        for layer_id in layers
    }

    def scan(bbox):
        query = box(*bbox)
        return [
            f["id"]
            for layer_id in layers
            for f in stored[layer_id]["features"]
            if shape(f["geometry"]).intersects(query) and not shape(f["geometry"]).touches(query)
        ]

    # Corners of cells: boxes that start there touch some cells at one point only, and a box
    # whose edge runs along the vector square's edge only touches it. Neither counts.
    corners = [tuple(p) for f in stored[CELLS]["features"] for p in f["geometry"]["coordinates"][0]]
    boxes = [(27.75, 45.60, 27.76, 45.61), (27.73, 45.59, 27.74, 45.60)]
    rng = random.Random(82)
    for x, y in rng.sample(corners, 40):
        size = rng.choice([1e-4, 2e-3, 1e-2])
        boxes += [(x, y, x + size, y + size), (x - size, y - size, x, y)]
    w, s, e, n = shape(stored[CELLS]["features"][0]["geometry"]).bounds
    for _ in range(60):
        x0, y0 = w + rng.uniform(-0.01, 0.04), s + rng.uniform(-0.01, 0.03)
        boxes.append((x0, y0, x0 + rng.uniform(1e-5, 0.03), y0 + rng.uniform(1e-5, 0.03)))

    hits = 0
    for bbox in boxes:
        answer = [f["id"] for f in dataset.query_zones(bbox, layers)["features"]]
        assert answer == scan(bbox), bbox
        hits += len(answer)
    assert hits > 0
    assert scan(boxes[0]) == [] and scan(boxes[1]) == []


def test_a_layer_without_zones_loads_and_answers_queries(tmp_path):
    root = tmp_path / "empty"
    layer = vector_layer()
    layer = LayerFiles(layer.meta, layer.coverage, [])
    write_dataset(root, MANIFEST, [layer])
    dataset = load_dataset(root)
    answer = dataset.query_zones((27.70, 45.55, 27.90, 45.70), [VECTOR])
    assert answer == {"type": "FeatureCollection", "coverage": [{"layer_id": VECTOR, "status": "full"}],
                      "features": []}
