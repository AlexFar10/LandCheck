"""Drawing a layer's full-resolution raster for the PDF map (PRD 12.10, issue #96).

Images are decoded with GDAL's PNG driver, not with our encoder, and pixels are checked against
the source raster by projecting each image pixel's centre back to the grid's CRS.
"""

import math
import json
import re
import time
import tracemalloc
import warnings
from pathlib import Path

import numpy as np
import pytest

rasterio = pytest.importorskip("rasterio")
from fastapi.testclient import TestClient  # noqa: E402
from rasterio.errors import NotGeoreferencedWarning  # noqa: E402
from rasterio.io import MemoryFile  # noqa: E402
from rasterio.warp import transform, transform_bounds  # noqa: E402

from landcheck.api import raster_render  # noqa: E402
from landcheck.api.config import REPO_ROOT, Settings  # noqa: E402
from landcheck.api.dataset import DatasetError, load_dataset  # noqa: E402
from landcheck.api.main import _RENDER_STATUS  # noqa: E402
from landcheck.api.main import create_app  # noqa: E402
from landcheck.api.raster_render import RasterRenderer, RenderError  # noqa: E402
from landcheck.dataset_files import write_dataset  # noqa: E402
from landcheck.grid import zone_cell_id  # noqa: E402
from tests.test_rasters import (  # noqa: E402
    LAYER,
    LEGEND,
    MANIFEST,
    ORIGIN,
    RASTER_META,
    layer,
    tif,
)

# The test raster: 20 x 10 pixels of 20 m. Class 1 on the left half, class 2 on the top right,
# nodata on the bottom right.
SOURCE = tif()
UTM = "EPSG:32635"
UTM_BOUNDS = (ORIGIN[0], ORIGIN[1] - 200, ORIGIN[0] + 400, ORIGIN[1])
# A WGS84 bbox a little larger than the raster, so the image also shows the area around it.
WEST, SOUTH, EAST, NORTH = transform_bounds(UTM, "EPSG:4326", *UTM_BOUNDS)
BBOX = (WEST - 0.001, SOUTH - 0.001, EAST + 0.001, NORTH + 0.001)
BBOX_PARAM = ",".join(f"{v:.6f}" for v in BBOX)
COLORS = {1: (0xA1, 0x62, 0x07), 2: (0x0F, 0x76, 0x6E)}


def rgb(color: str) -> tuple[int, int, int]:
    return tuple(int(color[i : i + 2], 16) for i in (1, 3, 5))


def decode(png: bytes) -> np.ndarray:
    """height x width x 4, decoded by GDAL."""
    with warnings.catch_warnings():  # a PNG has no georeferencing, as intended
        warnings.simplefilter("ignore", NotGeoreferencedWarning)
        with MemoryFile(png) as memfile, memfile.open() as src:
            assert src.driver == "PNG" and src.count == 4
            return np.moveaxis(src.read(), 0, -1)


def expected_classes(bbox, width: int, height: int) -> np.ndarray:
    """The source class under each image pixel centre (0 outside the raster)."""
    west, south, east, north = transform_bounds("EPSG:4326", "EPSG:3857", *bbox, densify_pts=21)
    cols = west + (np.arange(width) + 0.5) * (east - west) / width
    rows = north - (np.arange(height) + 0.5) * (north - south) / height
    xs, ys = np.meshgrid(cols, rows)
    ux, uy = transform("EPSG:3857", UTM, xs.ravel(), ys.ravel())
    with MemoryFile(SOURCE) as memfile, memfile.open() as src:
        data, t = src.read(1), src.transform
    assert t.b == 0 and t.d == 0  # north-up, as the grid
    c, r = (np.asarray(ux) - t.c) / t.a, (np.asarray(uy) - t.f) / t.e
    r, c = np.floor(r).astype(int), np.floor(c).astype(int)
    inside = (r >= 0) & (r < data.shape[0]) & (c >= 0) & (c < data.shape[1])
    out = np.zeros(r.shape, dtype=np.uint8)
    out[inside] = data[r[inside], c[inside]]
    return out.reshape(height, width)


@pytest.fixture
def root(tmp_path):
    path = tmp_path / "r1"
    write_dataset(path, MANIFEST, [layer(SOURCE)])
    return path


@pytest.fixture
def renderer(root) -> RasterRenderer:
    return RasterRenderer(root, load_dataset(root))


@pytest.fixture
def client(root) -> TestClient:
    return TestClient(create_app(Settings(dataset_dir=root, cors_origins="")))


def test_legend_colours_the_classes_and_matches_the_legend_file():
    assert {1: rgb(LEGEND[0]["color"]), 2: rgb(LEGEND[1]["color"])} == COLORS


def test_each_pixel_shows_the_source_class_under_it(renderer):
    width, height = 300, 220
    image = decode(renderer.render(LAYER, BBOX, width, height))
    assert image.shape == (height, width, 4)
    want = expected_classes(BBOX, width, height)
    got = np.zeros((height, width), dtype=np.uint8)
    for value, color in COLORS.items():
        got[(image[..., :3] == color).all(axis=-1) & (image[..., 3] == 255)] = value
    # Pixel centres that fall within a hair of a source pixel edge can go either way.
    assert (got == want).mean() > 0.995
    assert set(np.unique(want)) == {0, 1, 2}


def test_nodata_and_the_area_outside_the_raster_are_transparent(renderer):
    width, height = 300, 220
    image = decode(renderer.render(LAYER, BBOX, width, height))
    want = expected_classes(BBOX, width, height)
    assert (image[want == 0, 3] == 0).mean() > 0.99
    # Nodata inside the raster is transparent too, never drawn as a class.
    assert (image[..., 3] == 0).sum() > (want == 0).sum() * 0.99


def test_a_bbox_away_from_the_raster_is_fully_transparent(renderer):
    image = decode(renderer.render(LAYER, (21.2, 45.7, 21.3, 45.8), 64, 64))
    assert (image[..., 3] == 0).all()


def test_opacity_sets_the_alpha_of_classes_only(renderer):
    image = decode(renderer.render(LAYER, BBOX, 300, 220, opacity=0.5))
    assert set(np.unique(image[..., 3])) == {0, 128}


def test_not_observed_classes_are_faint_on_map_tiles_only(tmp_path):
    files = layer(SOURCE)
    files.meta["legend"] = [LEGEND[0], {**LEGEND[1], "coverage_status": "not_observed"}]
    path = tmp_path / "r1"
    write_dataset(path, MANIFEST, [files])
    renderer = RasterRenderer(path, load_dataset(path))
    # The PDF image (PRD 12.10) keeps full alpha. Its legend explains the classes.
    image = decode(renderer.render(LAYER, BBOX, 300, 220))
    want = expected_classes(BBOX, 300, 220)
    assert (image[want == 1, 3] == 255).mean() > 0.99
    assert (image[want == 2, 3] == 255).mean() > 0.99
    # A map tile (12.11) draws them at a third, as the map draws not_observed cells.
    z = 14
    x, y = tile_of((WEST + EAST) / 2, (SOUTH + NORTH) / 2, z)
    bbox = transform_bounds("EPSG:3857", "EPSG:4326", *raster_render.mercator_tile_bounds(z, x, y))
    tile = decode(renderer.tile(LAYER, z, x, y))
    want = expected_classes(bbox, 256, 256)
    assert (want == 2).any()
    assert (tile[want == 1, 3] == 255).mean() > 0.99
    assert (tile[want == 2, 3] == 85).mean() > 0.99


def test_the_faint_share_matches_the_maps_opacities():
    # The map draws not_observed cells at NOT_OBSERVED_OPACITY and other grid cells at
    # GRID_FILL_OPACITY. The tile share must be their ratio, or the raster and cells disagree.
    source = (REPO_ROOT / "web" / "src" / "legendStyle.ts").read_text()

    def const(name: str) -> float:
        [value] = re.findall(rf"export const {name} = ([0-9.]+)", source)
        return float(value)

    ratio = const("NOT_OBSERVED_OPACITY") / const("GRID_FILL_OPACITY")
    assert raster_render.NOT_OBSERVED_ALPHA_SHARE == pytest.approx(ratio)


def test_the_same_request_gives_the_same_bytes(renderer):
    assert renderer.render(LAYER, BBOX, 300, 220) == renderer.render(LAYER, BBOX, 300, 220)


@pytest.mark.parametrize(
    "bbox, width, height, opacity, code",
    [
        ((27.7, 45.5, 27.9, 89.0), 10, 10, 1.0, "INVALID_BBOX"),
        (BBOX, 0, 10, 1.0, "INVALID_SIZE"),
        (BBOX, 10, 4097, 1.0, "INVALID_SIZE"),
        (BBOX, 10, 10, 0.0, "INVALID_OPACITY"),
        (BBOX, 10, 10, 1.5, "INVALID_OPACITY"),
    ],
)
def test_bad_requests_are_refused(renderer, bbox, width, height, opacity, code):
    with pytest.raises(RenderError) as exc:
        renderer.render(LAYER, bbox, width, height, opacity)
    assert exc.value.code == code


def test_a_render_waits_for_a_free_slot_and_is_refused_when_none_frees(root):
    renderer = RasterRenderer(root, load_dataset(root), max_concurrent=1, wait_s=0.05)
    renderer._slots.acquire()  # one image is being drawn
    start = time.perf_counter()
    with pytest.raises(RenderError) as exc:
        renderer.render(LAYER, BBOX, 10, 10)
    assert exc.value.code == "RENDER_BUSY"
    assert time.perf_counter() - start >= 0.05  # it waited before refusing
    renderer._slots.release()  # that image is done
    decode(renderer.render(LAYER, BBOX, 10, 10))
    # A render gives its slot back, also when drawing fails.
    draw = renderer._draw
    renderer._draw = lambda *args: 1 / 0
    with pytest.raises(ZeroDivisionError):
        renderer.render(LAYER, BBOX, 10, 10)
    renderer._draw = draw
    renderer.render(LAYER, BBOX, 10, 10)
    assert renderer._slots.acquire(blocking=False)


def test_the_default_limit_is_two_images_at_once(renderer):
    assert renderer.max_concurrent == raster_render.MAX_CONCURRENT_RENDERS == 2
    assert renderer.wait_s == raster_render.RENDER_WAIT_S == 10.0


def test_a_bad_legend_colour_stops_the_dataset_loading(root):
    # A colour that isn't #rrggbb is broken data, not a bad request: the API refuses the dataset
    # at startup (503 DATASET_UNAVAILABLE) instead of failing image requests later.
    manifest = json.loads((root / "manifest.json").read_text())
    manifest["layers"][0]["legend"][0]["color"] = "red"
    (root / "manifest.json").write_text(json.dumps(manifest))
    with pytest.raises(DatasetError, match="color"):
        load_dataset(root)


def test_every_render_error_code_has_a_status():
    source = Path(raster_render.__file__).read_text()
    codes = set(re.findall(r'RenderError\(\s*"([A-Z_]+)"', source))
    assert codes and codes == set(_RENDER_STATUS)


def test_unknown_layers_and_layers_without_a_raster_are_refused(tmp_path):
    path = tmp_path / "r1"
    write_dataset(path, MANIFEST, [layer(None, raster_meta=None)])
    renderer = RasterRenderer(path, load_dataset(path))
    for layer_id, code in (("nope", "LAYER_NOT_FOUND"), (LAYER, "NO_RASTER")):
        with pytest.raises(RenderError) as exc:
            renderer.render(layer_id, BBOX, 10, 10)
        assert exc.value.code == code


# The API (PRD 12.4, 12.10).


def test_layers_say_where_the_raster_is(client):
    [served] = client.get("/api/v1/layers").json()["layers"]
    assert served["raster"] == {
        "url": f"/api/v1/layers/{LAYER}/raster.png",
        "resolution_m": 20.0,
        "tiles": f"/api/v1/tiles/{LAYER}/{{z}}/{{x}}/{{y}}.png",
        "classes": [
            {"label": c["label"], "legend_label": c["legend_label"]}
            for c in RASTER_META["classes"]
        ],
    }


def test_a_layer_without_a_raster_serves_null(tmp_path):
    path = tmp_path / "r1"
    write_dataset(path, MANIFEST, [layer(None, raster_meta=None)])
    client = TestClient(create_app(Settings(dataset_dir=path, cors_origins="")))
    [served] = client.get("/api/v1/layers").json()["layers"]
    assert served["raster"] is None
    response = client.get(
        f"/api/v1/layers/{LAYER}/raster.png",
        params={"bbox": BBOX_PARAM, "width": 10, "height": 10},
    )
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "NO_RASTER"


def test_the_route_returns_the_rendered_png(client, renderer):
    response = client.get(
        f"/api/v1/layers/{LAYER}/raster.png",
        params={"bbox": BBOX_PARAM, "width": 300, "height": 220, "opacity": "0.8"},
    )
    assert response.status_code == 200
    assert response.headers["content-type"] == "image/png"
    assert response.headers["cache-control"] == "private, max-age=300"
    bbox = tuple(float(v) for v in BBOX_PARAM.split(","))
    assert response.content == renderer.render(LAYER, bbox, 300, 220, 0.8)


@pytest.mark.parametrize(
    "path, params, status, code",
    [
        ("nope", {"bbox": BBOX_PARAM, "width": 10, "height": 10}, 404, "LAYER_NOT_FOUND"),
        (LAYER, {"width": 10, "height": 10}, 400, "INVALID_BBOX"),
        (LAYER, {"bbox": "a,b,c,d", "width": 10, "height": 10}, 400, "INVALID_BBOX"),
        (LAYER, {"bbox": "27.7,45.5,27.9,89", "width": 10, "height": 10}, 400, "INVALID_BBOX"),
        (LAYER, {"bbox": BBOX_PARAM, "height": 10}, 400, "INVALID_SIZE"),
        (LAYER, {"bbox": BBOX_PARAM, "width": "1.5", "height": 10}, 400, "INVALID_SIZE"),
        (LAYER, {"bbox": BBOX_PARAM, "width": "-3", "height": 10}, 400, "INVALID_SIZE"),
        (LAYER, {"bbox": BBOX_PARAM, "width": 5000, "height": 10}, 400, "INVALID_SIZE"),
        (
            LAYER,
            {"bbox": BBOX_PARAM, "width": 10, "height": 10, "opacity": "x"},
            400,
            "INVALID_OPACITY",
        ),
        (
            LAYER,
            {"bbox": BBOX_PARAM, "width": 10, "height": 10, "opacity": "nan"},
            400,
            "INVALID_OPACITY",
        ),
        (
            LAYER,
            {"bbox": BBOX_PARAM, "width": 10, "height": 10, "opacity": "0"},
            400,
            "INVALID_OPACITY",
        ),
    ],
)
def test_the_route_refuses_bad_requests(client, path, params, status, code):
    response = client.get(f"/api/v1/layers/{path}/raster.png", params=params)
    assert response.status_code == status
    assert response.json()["error"]["code"] == code


def test_the_route_says_busy_with_503(client, monkeypatch):
    def busy(*args, **kwargs):
        raise RenderError("RENDER_BUSY", "Other map images are being drawn.")

    monkeypatch.setattr(RasterRenderer, "render", busy)
    response = client.get(
        f"/api/v1/layers/{LAYER}/raster.png", params={"bbox": BBOX_PARAM, "width": 10, "height": 10}
    )
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "RENDER_BUSY"


# The committed Sentinel-1 flood raster (pechea-s1-flood/v3, masked by #105), at the largest
# image size.

S1_DIR = REPO_ROOT / "datasets" / "pechea-s1-flood" / "v3"
S1_LAYER = "flood_s1_pechea_20240914"


def test_the_s1_flood_raster_draws_at_full_size_in_seconds():
    dataset = load_dataset(S1_DIR)
    meta = dataset.layers[S1_LAYER].meta
    renderer = RasterRenderer(S1_DIR, dataset)
    with MemoryFile((S1_DIR / "rasters" / f"{S1_LAYER}.tif").read_bytes()) as memfile:
        with memfile.open() as src:
            bbox = transform_bounds(src.crs, "EPSG:4326", *src.bounds)
            source = src.read(1)
    size = raster_render.MAX_SIZE_PX
    start = time.perf_counter()
    image = decode(renderer.render(S1_LAYER, bbox, size, size))
    elapsed = time.perf_counter() - start
    assert elapsed < 30, f"{elapsed:.1f} s"
    colors = {e.label: rgb(e.color) for e in meta.legend}
    drawn = image[..., 3] == 255
    for cls in meta.raster.classes:
        mask = (image[..., :3] == colors[cls.legend_label]).all(axis=-1) & drawn
        # Every class in the source is drawn. 4096 px over the scene is close to its 10 m pixels.
        assert mask.any() and (source == cls.value).any()
    water = (image[..., :3] == colors[meta.raster.classes[0].legend_label]).all(axis=-1) & drawn
    share_image = water.sum() / drawn.sum()
    share_source = (source == 1).sum() / (source != 0).sum()
    assert abs(share_image - share_source) < 0.002


# Raster tiles for the live map (PRD 12.11).


def tile_of(lon: float, lat: float, z: int) -> tuple[int, int]:
    n = 2**z
    x = int((lon + 180) / 360 * n)
    y = int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    return x, y


def test_a_tile_is_the_image_of_its_own_bounds(renderer):
    z = 14
    x, y = tile_of((WEST + EAST) / 2, (SOUTH + NORTH) / 2, z)
    bounds = raster_render.mercator_tile_bounds(z, x, y)
    bbox = transform_bounds("EPSG:3857", "EPSG:4326", *bounds)
    image = decode(renderer.tile(LAYER, z, x, y))
    assert image.shape == (256, 256, 4)
    want = expected_classes(bbox, 256, 256)
    got = np.zeros(want.shape, dtype=np.uint8)
    for value, color in COLORS.items():
        got[(image[..., :3] == color).all(axis=-1) & (image[..., 3] == 255)] = value
    assert (got == want).mean() > 0.995
    assert {1, 2} <= set(np.unique(got))


def test_neighbouring_tiles_meet_without_a_gap():
    west, south, east, north = raster_render.mercator_tile_bounds(14, 9000, 5000)
    right = raster_render.mercator_tile_bounds(14, 9001, 5000)
    below = raster_render.mercator_tile_bounds(14, 9000, 5001)
    assert right[0] == east and below[3] == south
    assert math.isclose(east - west, north - south, rel_tol=1e-12)
    assert raster_render.mercator_tile_bounds(0, 0, 0) == pytest.approx(
        (-raster_render.MERCATOR_HALF, -raster_render.MERCATOR_HALF)
        + (raster_render.MERCATOR_HALF, raster_render.MERCATOR_HALF)
    )


def test_a_tile_away_from_the_raster_is_transparent_and_cached(renderer):
    x, y = tile_of(21.25, 45.75, 12)
    body = renderer.tile(LAYER, 12, x, y)
    assert (decode(body)[..., 3] == 0).all()
    assert renderer.tile(LAYER, 12, x, y) is body


def test_the_tile_route_serves_the_tile(client, renderer):
    x, y = tile_of((WEST + EAST) / 2, (SOUTH + NORTH) / 2, 14)
    response = client.get(f"/api/v1/tiles/{LAYER}/14/{x}/{y}.png")
    assert response.status_code == 200
    assert response.headers["content-type"] == "image/png"
    assert response.headers["cache-control"] == "private, max-age=300"
    assert response.content == renderer.tile(LAYER, 14, x, y)


@pytest.mark.parametrize(
    "path, status, code",
    [
        ("nope/14/1/1.png", 404, "LAYER_NOT_FOUND"),
        (f"{LAYER}/7/1/1.png", 400, "INVALID_TILE"),
        (f"{LAYER}/15/1/1.png", 400, "INVALID_TILE"),
        (f"{LAYER}/14/16384/1.png", 400, "INVALID_TILE"),
        (f"{LAYER}/14/a/1.png", 400, "INVALID_TILE"),
    ],
)
def test_the_tile_route_refuses_bad_tiles(client, path, status, code):
    response = client.get(f"/api/v1/tiles/{path}")
    assert response.status_code == status
    assert response.json()["error"]["code"] == code


def test_a_layer_without_a_raster_has_no_raster_tiles(tmp_path):
    path = tmp_path / "r1"
    write_dataset(path, MANIFEST, [layer(None, raster_meta=None)])
    client = TestClient(create_app(Settings(dataset_dir=path, cors_origins="")))
    response = client.get(f"/api/v1/tiles/{LAYER}/14/9000/5000.png")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "NO_RASTER"
    # Its vector tiles still work.
    assert client.get(f"/api/v1/tiles/{LAYER}/14/9000/5000.mvt").status_code == 200


def test_the_s1_raster_agrees_with_the_cells_a_click_selects():
    # The map draws pixels but a click selects the cell under them (PRD 12.11), so the pixels must
    # never contradict the evidence: water pixels lie in observed cells, and each observed cell's
    # measurement is its share of water pixels among its valid ones.
    dataset = load_dataset(S1_DIR)
    loaded = dataset.layers[S1_LAYER]
    [water] = [c.value for c in loaded.meta.raster.classes if c.label == "Water mapped"]
    with MemoryFile((S1_DIR / "rasters" / f"{S1_LAYER}.tif").read_bytes()) as memfile:
        with memfile.open() as src:
            data, t = src.read(1), src.transform
    rows, cols = np.indices(data.shape)
    size = 200
    east = np.floor((t.c + (cols + 0.5) * t.a) / size).astype(np.int64) * size
    north = np.floor((t.f + (rows + 0.5) * t.e) / size).astype(np.int64) * size
    cell = east * 10**8 + north  # one number per cell
    valid = data != 0
    ids, inverse = np.unique(cell[valid], return_inverse=True)
    n_valid = np.bincount(inverse)
    n_water = np.bincount(inverse, weights=(data[valid] == water))
    geojson = json.loads((S1_DIR / "layers" / f"{S1_LAYER}.geojson").read_text())
    zones = {zone_cell_id(f["id"]): f["properties"] for f in geojson["features"]}
    left_out = set()
    for key, valid_px, water_px in zip(ids.tolist(), n_valid.tolist(), n_water.tolist()):
        cell_id = f"E{key // 10**8}_N{key % 10**8}"
        props = zones.get(cell_id)
        if props is None:
            left_out.add(cell_id)  # any class pixel, water or not, where a click finds no cell
            continue
        if water_px:
            assert props["coverage_status"] == "observed", cell_id
            assert props["measurement"] == pytest.approx(100 * water_px / valid_px, abs=0.01)
        else:
            assert props["coverage_status"] == "not_observed", cell_id
    # v2 had class pixels in 243 cells the zone rule leaves out, two of them with water on the
    # scene's top edge. v3 sets them to nodata (#105), so no pixel is drawn without its cell.
    assert left_out == set()


def test_a_full_size_image_holds_the_pixels_about_once():
    # 4096 x 4096: 16.8 MB of classes and 67 MB of PNG rows. Colouring into a separate RGBA array
    # and copying the rows for zlib would add two more 67 MB copies (about 218 MB in all).
    dataset = load_dataset(S1_DIR)
    renderer = RasterRenderer(S1_DIR, dataset)
    with MemoryFile((S1_DIR / "rasters" / f"{S1_LAYER}.tif").read_bytes()) as memfile:
        with memfile.open() as src:
            bbox = transform_bounds(src.crs, "EPSG:4326", *src.bounds)
    size = raster_render.MAX_SIZE_PX
    renderer.render(S1_LAYER, bbox, 16, 16)  # the file is read and cached once
    tracemalloc.start()
    try:
        renderer.render(S1_LAYER, bbox, size, size)
        _, peak = tracemalloc.get_traced_memory()
    finally:
        tracemalloc.stop()
    assert peak < 100e6, f"{peak / 1e6:.0f} MB"
