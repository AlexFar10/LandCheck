"""Tests for the ANAR flood-hazard ingest (issue #37). Offline: the geodatabase is built here."""

import json
import zipfile
from datetime import datetime, timezone
from pathlib import Path

import geopandas as gpd
import pandas as pd
import pytest
from shapely.geometry import MultiPolygon, Point, Polygon, box, shape

from landcheck.api.dataset import load_dataset
from landcheck.ingest import anar

RAW = Path(__file__).resolve().parent.parent / "data" / "anar"
needs_raw = pytest.mark.skipif(
    not (RAW / anar.PACKAGE).is_file(),
    reason="national ANAR ZIP not in data/anar (it is not stored in git)",
)
FIXED = dict(created_at=datetime(2026, 12, 8, tzinfo=timezone.utc), code_commit="test")
W, S, E, N = anar.PILOT_BBOX


def _rows():
    inside = box(27.70, 45.50, 27.80, 45.60)
    bowtie = Polygon([(27.90, 45.50), (27.95, 45.55), (27.95, 45.50), (27.90, 45.55)])
    straddle = box(W - 0.2, 45.60, 27.65, 45.65)  # sticks out of the pilot area to the west
    far = box(24.0, 44.0, 24.1, 44.1)  # elsewhere in Romania
    corner_only = box(W - 0.1, S - 0.1, W, S)  # touches the pilot box at one corner
    return [(1, inside), (2, bowtie), (3, straddle), (4, far), (5, corner_only)]


def _make_zip(tmp_path: Path, *, probability: float = 1.0, category: str = "flood") -> Path:
    rows = _rows()
    gdf = gpd.GeoDataFrame(
        {
            "featureId": [r[0] for r in rows],
            "tOH_hazardCategory": category,
            "tOH_specificHazardType": "Inundații fluviale",
            "lOO_quantitative_probability": probability,
            "beginLifespanVersion": pd.Timestamp("2026-05-15 02:14:20", tz="UTC"),
        },
        geometry=[MultiPolygon([r[1]]) for r in rows],
        crs="EPSG:4258",
    )
    import pyogrio

    gdb = tmp_path / "gdb" / "NZ_HazardArea_1.gdb"
    gdb.parent.mkdir()
    pyogrio.write_dataframe(gdf, gdb, layer=anar.SOURCE_LAYER, driver="OpenFileGDB")
    raw = tmp_path / "raw"
    raw.mkdir()
    package = raw / anar.PACKAGE
    with zipfile.ZipFile(package, "w") as z:
        for path in sorted(gdb.rglob("*")):
            z.write(path, path.relative_to(gdb.parent))
    return raw


@pytest.fixture
def pinned(monkeypatch):
    """Pin the fixture ZIP instead of the real one, and its row count."""

    def pin(raw: Path):
        package = raw / anar.PACKAGE
        monkeypatch.setattr(anar, "PACKAGE_SIZE", package.stat().st_size)
        monkeypatch.setattr(anar, "PACKAGE_SHA256", anar.sha256_file(package))
        monkeypatch.setattr(anar, "EXPECTED_SOURCE_FEATURES", len(_rows()))

    return pin


def test_wrong_checksum_fails_loudly(tmp_path):
    (tmp_path / anar.PACKAGE).write_bytes(b"not the real package")
    with pytest.raises(anar.IngestError):
        anar.verify_package(tmp_path)


def test_missing_package_fails_loudly(tmp_path):
    with pytest.raises(anar.IngestError, match="missing package"):
        anar.verify_package(tmp_path)


def test_fixture_run_writes_a_loadable_layer_whose_coverage_is_the_polygons(tmp_path, pinned):
    raw = _make_zip(tmp_path)
    pinned(raw)
    out = tmp_path / "out" / "v1"
    report = anar.run(raw, out, **FIXED)

    dataset = load_dataset(out)  # strict loader: any inconsistency raises
    layer = dataset.layers[anar.LAYER_ID]
    # The far polygon and the one that only touches a corner are not in the layer. The repaired
    # bowtie is two triangles, so there are four separate areas.
    assert len(layer.zones) == 4
    entry = report["layers"][0]
    assert entry["hazard_type"] == "flood_hazard_zone"
    assert entry["observation_date"] == "2026-05-15"
    assert entry["invalid_geometries_repaired"] == 1
    assert entry["provenance"]["feature_count_source_all_romania"] == len(_rows())
    assert entry["provenance"]["source_feature_ids"] == [1, 2, 3]
    assert entry["provenance"]["feature_count_in_pilot_bbox"] == 3
    assert entry["provenance"]["simplify_m"] == 1.0
    assert "CC BY 4.0" in entry["attribution"] and "rowater.ro" in entry["attribution"]
    assert entry["attribution"].startswith("Sursa: Administrația Națională \"Apele Române\"")

    for zone in layer.zones:
        props = zone.properties
        assert props.coverage_status == "observed"  # never not_observed: no modelled area known
        assert props.classification == "Inundații fluviale"
        assert props.measurement is None and props.unit is None
        assert props.hazard_type == "flood_hazard_zone"

    # Zones are cut to the pilot area.
    union = json.loads((out / "coverage.geojson").read_text(encoding="utf-8"))["features"][0]
    coverage = shape(union["geometry"])
    assert coverage.bounds[0] >= W - 1e-6
    # Coverage rule: inside a polygon is covered, anywhere else is no coverage.
    assert coverage.contains(Point(27.75, 45.55))
    assert not coverage.contains(Point(28.1, 45.6))  # inside the pilot area, outside the zones
    assert not coverage.contains(Point(24.05, 44.05))


def test_fixture_run_is_byte_identical(tmp_path, pinned):
    raw = _make_zip(tmp_path)
    pinned(raw)
    first, second = tmp_path / "a" / "v1", tmp_path / "b" / "v1"
    anar.run(raw, first, **FIXED)
    anar.run(raw, second, **FIXED)
    for name in ("manifest.json", "coverage.geojson", f"layers/{anar.LAYER_ID}.geojson"):
        assert (first / name).read_bytes() == (second / name).read_bytes()


def test_refuses_to_overwrite_existing_version(tmp_path, pinned):
    raw = _make_zip(tmp_path)
    pinned(raw)
    out = tmp_path / "v1"
    out.mkdir()
    with pytest.raises(anar.IngestError, match="immutable"):
        anar.run(raw, out)


def test_other_probability_stops_the_run_and_writes_nothing(tmp_path, pinned):
    raw = _make_zip(tmp_path, probability=10.0)
    pinned(raw)
    out = tmp_path / "out" / "v1"
    with pytest.raises(anar.IngestError, match="probability"):
        anar.run(raw, out)
    assert not out.exists()


def test_other_hazard_category_stops_the_run(tmp_path, pinned):
    raw = _make_zip(tmp_path, category="earthquake")
    pinned(raw)
    with pytest.raises(anar.IngestError, match="category"):
        anar.run(raw, tmp_path / "out" / "v1")


def test_unexpected_national_count_stops_the_run(tmp_path, monkeypatch, pinned):
    raw = _make_zip(tmp_path)
    pinned(raw)
    monkeypatch.setattr(anar, "EXPECTED_SOURCE_FEATURES", 535)
    with pytest.raises(anar.IngestError, match="expected 535"):
        anar.run(raw, tmp_path / "out" / "v1")


def test_no_polygon_in_the_pilot_area_is_an_error():
    empty = gpd.GeoDataFrame(
        {"featureId": [], "tOH_hazardCategory": [], "tOH_specificHazardType": [],
         "lOO_quantitative_probability": [], "beginLifespanVersion": []},
        geometry=[], crs="EPSG:4326",
    )
    with pytest.raises(anar.IngestError, match="no ANAR polygon"):
        anar.build_layer(empty, 535)


@needs_raw
def test_real_national_package_gives_the_pilot_layer(tmp_path):
    report = anar.run(RAW, tmp_path / "v1", **FIXED)
    assert report["layers"][0]["feature_count"] == 40
    assert len(load_dataset(tmp_path / "v1").layers[anar.LAYER_ID].zones) == 40


def test_overlaps_are_dissolved_and_the_shape_is_kept_within_a_metre():
    # Where river sectors meet, ANAR's polygons overlap. Merged, a place is in one zone only.
    a, b = box(27.70, 45.50, 27.75, 45.55), box(27.73, 45.52, 27.78, 45.58)
    far = box(27.90, 45.50, 27.92, 45.52)
    parts = anar.merge_and_simplify([a, b, far])
    assert len(parts) == 2
    assert sum(p.area for p in parts) == pytest.approx(a.union(b).area + far.area, rel=1e-6)
    for i, p in enumerate(parts):
        assert all(not p.intersects(q) for q in parts[i + 1 :])
    # A vertex that is within a metre of the line between its neighbours is dropped.
    wobbly = Polygon([(27.0, 45.0), (27.05, 45.0000030), (27.1, 45.0), (27.1, 45.1), (27.0, 45.1)])
    (only,) = anar.merge_and_simplify([wobbly])
    assert len(only.exterior.coords) == 5
