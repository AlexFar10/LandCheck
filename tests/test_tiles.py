"""Vector tiles (issue #83, PRD 12.8). Tiles are decoded with mapbox-vector-tile, an encoder and
decoder written independently of ours."""

import math

import mapbox_vector_tile
import pytest
from fastapi.testclient import TestClient
from shapely import union_all
from shapely.geometry import Polygon, box, shape

from landcheck.api.config import Settings
from landcheck.api.dataset import load_dataset
from landcheck.api.main import create_app
from landcheck.api.tiles import EXTENT, MAX_ZOOM, MIN_ZOOM, TileCache, build_tile, tile_bounds
from landcheck.dataset_files import LayerFiles, write_dataset
from landcheck.grid import CellResult, LayerInfo, grid_layer, load_grid

SOURCE_URL = "https://example.org/source"
VECTOR = "test_vector_v0"
CELLS = "test_cells_v0"
MANIFEST = {
    "dataset_id": "test-tiles",
    "dataset_version": "t1",
    "method_version": "test-ingest-0",
    "sample": True,
    "created_at": "2026-12-03T00:00:00Z",
    "code_commit": "0" * 40,
    "pilot_crs_metric": "EPSG:32635",
}
# A square with a square hole, and a long strip that crosses tile borders at zoom 12.
OUTER = [(27.74, 45.60), (27.76, 45.60), (27.76, 45.62), (27.74, 45.62), (27.74, 45.60)]
HOLE = [(27.745, 45.605), (27.745, 45.615), (27.755, 45.615), (27.755, 45.605), (27.745, 45.605)]
STRIP = [(27.60, 45.65), (27.90, 45.65), (27.90, 45.655), (27.60, 45.655), (27.60, 45.65)]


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


def zone_props(layer_id, hazard_type, method_version, **values):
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
        "method_version": method_version,
        "dataset_version": "t1",
        "sample": True,
        **values,
    }


def vector_layer() -> LayerFiles:
    features = [
        {
            "type": "Feature",
            "id": f"{VECTOR}-holed",
            "geometry": {"type": "Polygon", "coordinates": [OUTER, HOLE]},
            "properties": zone_props(VECTOR, "flood_history", "test-ingest-0",
                                     classification="Flooded area"),
        },
        {
            "type": "Feature",
            "id": f"{VECTOR}-strip",
            "geometry": {"type": "Polygon", "coordinates": [STRIP]},
            "properties": zone_props(VECTOR, "flood_history", "test-ingest-0",
                                     classification="Flooded area"),
        },
    ]
    coverage = box(27.55, 45.55, 27.95, 45.70).exterior.coords
    return LayerFiles(meta(VECTOR, "flood_history"),
                      {"type": "Polygon", "coordinates": [list(coverage)]}, features)


def cell_layer() -> LayerFiles:
    grid = load_grid()
    info = LayerInfo(CELLS, "ground_stability", "2024-09-15", "Test source", SOURCE_URL,
                     "test-cells-0", "t1", True)
    results = [
        CellResult(f"E{560000 + 200 * c}_N{5050000 + 200 * r}", "observed", 1.0,
                   measurement=round(c - r * 0.5, 2), unit="mm/year")
        for c in range(6)
        for r in range(4)
    ] + [CellResult("E561200_N5050000", "not_observed", 1.0)]
    features, coverage = grid_layer(grid, info, results)
    return LayerFiles(meta(CELLS, "ground_stability", method_version="test-cells-0",
                           grid_id=grid.grid_id), coverage, features)


@pytest.fixture(scope="module")
def root(tmp_path_factory):
    path = tmp_path_factory.mktemp("tiles") / "t1"
    write_dataset(path, MANIFEST, [vector_layer(), cell_layer()])
    return path


@pytest.fixture(scope="module")
def dataset(root):
    return load_dataset(root)


@pytest.fixture(scope="module")
def client(root):
    return TestClient(create_app(Settings(dataset_dir=root, cors_origins="")))


def tile_of(lon, lat, z):
    n = 2**z
    x = int((lon + 180) / 360 * n)
    y = int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    return x, y


def tiles_over(geometry, z):
    west, south, east, north = geometry.bounds
    x0, y0 = tile_of(west, north, z)
    x1, y1 = tile_of(east, south, z)
    return [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]


def decode(data, z, x, y, to_lonlat=True):
    """Features of the one tile layer, with coordinates in WGS84 or in tile units (y down)."""
    west, south, east, north = tile_bounds(z, x, y)

    def lonlat(px, py):
        lon = west + (east - west) * px / EXTENT
        merc = math.pi * (1 - 2 * (y + py / EXTENT) / 2**z)
        return lon, math.degrees(math.atan(math.sinh(merc)))

    options = {"y_coord_down": True, "transformer": lonlat if to_lonlat else None}
    layers = mapbox_vector_tile.decode(data, default_options=options)
    assert len(layers) == 1
    (name, layer), = layers.items()
    assert layer["extent"] == EXTENT and layer["version"] == 2
    return name, layer["features"]


def signed_area(ring):
    return sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(ring, ring[1:]))


# Content


def test_every_cell_is_in_its_tiles_with_its_values(dataset):
    layer = dataset.layers[CELLS]
    for z in (MIN_ZOOM, 12, MAX_ZOOM):
        found = {}
        for x, y in tiles_over(layer.coverage_shape, z):
            data = build_tile(layer, z, x, y)
            if not data:
                continue
            name, features = decode(data, z, x, y)
            assert name == CELLS
            for feature in features:
                # Only the part inside the tile itself; the buffer repeats the neighbours.
                feature["inside"] = shape(feature["geometry"]).intersection(box(*tile_bounds(z, x, y)))
                found.setdefault(feature["properties"]["zone_id"], []).append(feature)
        assert set(found) == {zone.id for zone in layer.zones}, z
        for zone in layer.zones:
            props = zone.properties
            expected = {"zone_id": zone.id, "coverage_status": props.coverage_status}
            if props.measurement is not None:
                expected["measurement"] = props.measurement
            for feature in found[zone.id]:
                # Null values are left out: a tile has no null.
                assert feature["properties"] == expected
            # Drawn where the cell is: rounding to tile units moves a corner by at most
            # about half a unit (38 m at zoom 8, 0.6 m at zoom 14).
            unit = 360 / 2**z / EXTENT
            cell = layer.shapes[layer.zones.index(zone)]
            drawn = union_all([f["inside"] for f in found[zone.id]])
            assert drawn.hausdorff_distance(cell) < unit


def test_cell_geometry_matches_the_zone_at_the_highest_zoom(dataset):
    layer = dataset.layers[CELLS]
    zone, cell = layer.zones[0], layer.shapes[0]
    x, y = tile_of(*cell.centroid.coords[0], MAX_ZOOM)
    _, features = decode(build_tile(layer, MAX_ZOOM, x, y), MAX_ZOOM, x, y)
    drawn = [shape(f["geometry"]) for f in features if f["properties"]["zone_id"] == zone.id]
    assert len(drawn) == 1
    unit = 360 / 2**MAX_ZOOM / EXTENT  # about 0.6 m
    if cell.within(box(*tile_bounds(MAX_ZOOM, x, y))):
        assert drawn[0].hausdorff_distance(cell) < unit


def test_classification_is_kept_and_holes_stay_holes(dataset):
    layer = dataset.layers[VECTOR]
    z = 12
    x, y = tile_of(27.75, 45.61, z)
    data = build_tile(layer, z, x, y)
    _, features = decode(data, z, x, y)
    holed = next(f for f in features if f["properties"]["zone_id"] == f"{VECTOR}-holed")
    assert holed["properties"] == {
        "zone_id": f"{VECTOR}-holed",
        "coverage_status": "observed",
        "classification": "Flooded area",
    }
    assert holed["geometry"]["type"] == "Polygon"
    assert len(holed["geometry"]["coordinates"]) == 2
    expected = Polygon(OUTER, [HOLE])
    assert shape(holed["geometry"]).symmetric_difference(expected).area < 0.01 * expected.area


def test_rings_are_wound_as_the_specification_requires(dataset):
    # Exterior rings have a positive area in tile coordinates (y down), holes a negative one.
    z = 12
    for layer_id, lon, lat in [(VECTOR, 27.75, 45.61), (CELLS, *dataset.layers[CELLS].shapes[0].centroid.coords[0])]:
        x, y = tile_of(lon, lat, z)
        _, features = decode(build_tile(dataset.layers[layer_id], z, x, y), z, x, y, to_lonlat=False)
        for feature in features:
            geometry = feature["geometry"]
            polygons = [geometry["coordinates"]] if geometry["type"] == "Polygon" else geometry["coordinates"]
            for exterior, *holes in polygons:
                assert signed_area(exterior) > 0
                assert all(signed_area(hole) < 0 for hole in holes)


def test_a_zone_across_tile_borders_is_cut_with_a_buffer(dataset):
    layer = dataset.layers[VECTOR]
    z = 12
    strip = Polygon(STRIP)
    tiles = tiles_over(strip, z)
    assert len(tiles) > 2
    covered = []
    for x, y in tiles:
        data = build_tile(layer, z, x, y)
        if not data:
            continue
        _, features = decode(data, z, x, y)
        parts = [shape(f["geometry"]) for f in features if f["properties"]["zone_id"] == f"{VECTOR}-strip"]
        for part in parts:
            # Never more than the tile and its buffer of 64 units.
            margin = (64 + 1) / EXTENT * 360 / 2**z
            assert part.within(box(*tile_bounds(z, x, y)).buffer(margin, join_style="mitre"))
            covered.append(part)
    union = union_all(covered)
    assert union.symmetric_difference(strip).area < 0.01 * strip.area


def test_a_tile_without_zones_is_empty(dataset):
    x, y = tile_of(21.25, 45.75, 12)  # Timișoara
    assert build_tile(dataset.layers[CELLS], 12, x, y) == b""


def test_the_cache_returns_the_same_tile_and_keeps_to_its_budget(dataset):
    layer = dataset.layers[VECTOR]
    z = 12
    tiles = tiles_over(Polygon(STRIP), z)
    cache = TileCache(max_bytes=10**9)
    first = cache.get(layer, z, *tiles[0])
    assert cache.get(layer, z, *tiles[0]) is first
    sizes = [len(build_tile(layer, z, *t)) for t in tiles]
    small = TileCache(max_bytes=max(sizes) + 1)
    for t in tiles:
        small.get(layer, z, *t)
        assert small.size <= small.max_bytes
    assert small.get(layer, z, *tiles[-1]) == build_tile(layer, z, *tiles[-1])


# API


def test_layers_name_their_tiles(client):
    layers = client.get("/api/v1/layers").json()["layers"]
    for layer in layers:
        assert layer["tiles"] == {
            "url": f"/api/v1/tiles/{layer['id']}/{{z}}/{{x}}/{{y}}.mvt",
            "source_layer": layer["id"],
            "minzoom": MIN_ZOOM,
            "maxzoom": MAX_ZOOM,
        }


def test_tile_endpoint_serves_the_built_tile(client, dataset):
    z = 12
    x, y = tile_of(27.75, 45.61, z)
    response = client.get(f"/api/v1/tiles/{VECTOR}/{z}/{x}/{y}.mvt")
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/vnd.mapbox-vector-tile"
    assert response.headers["cache-control"] == "private, max-age=300"
    assert response.content == build_tile(dataset.layers[VECTOR], z, x, y)


def test_tile_endpoint_answers_an_empty_tile_with_200(client):
    x, y = tile_of(21.25, 45.75, 12)
    response = client.get(f"/api/v1/tiles/{CELLS}/12/{x}/{y}.mvt")
    assert response.status_code == 200 and response.content == b""


def test_large_tiles_are_gzipped(client, dataset):
    cell = dataset.layers[CELLS].shapes[0].centroid
    x, y = tile_of(cell.x, cell.y, MIN_ZOOM)
    path = f"/api/v1/tiles/{CELLS}/{MIN_ZOOM}/{x}/{y}.mvt"
    plain = client.get(path, headers={"Accept-Encoding": "identity"})
    packed = client.get(path, headers={"Accept-Encoding": "gzip"})
    assert len(plain.content) >= 1000
    assert packed.headers["content-encoding"] == "gzip"
    assert packed.content == plain.content


@pytest.mark.parametrize(
    ("path", "status", "code"),
    [
        ("/api/v1/tiles/nope/12/2363/1449.mvt", 404, "LAYER_NOT_FOUND"),
        (f"/api/v1/tiles/{CELLS}/{MIN_ZOOM - 1}/0/0.mvt", 400, "INVALID_TILE"),
        (f"/api/v1/tiles/{CELLS}/{MAX_ZOOM + 1}/0/0.mvt", 400, "INVALID_TILE"),
        (f"/api/v1/tiles/{CELLS}/12/4096/0.mvt", 400, "INVALID_TILE"),
        (f"/api/v1/tiles/{CELLS}/12/0/4096.mvt", 400, "INVALID_TILE"),
        (f"/api/v1/tiles/{CELLS}/12/-1/0.mvt", 400, "INVALID_TILE"),
        (f"/api/v1/tiles/{CELLS}/12/a/0.mvt", 400, "INVALID_TILE"),
        (f"/api/v1/tiles/{CELLS}/12/1.5/0.mvt", 400, "INVALID_TILE"),
        # .png tiles exist for layers with a raster (PRD 12.11). This layer has none.
        (f"/api/v1/tiles/{CELLS}/12/0/0.png", 404, "NO_RASTER"),
        (f"/api/v1/tiles/{CELLS}/12/0/0.jpg", 404, "NOT_FOUND"),
    ],
)
def test_tile_errors_use_the_standard_object(client, path, status, code):
    response = client.get(path)
    assert response.status_code == status
    assert response.json()["error"]["code"] == code
