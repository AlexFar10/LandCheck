"""Drawing a layer's full-resolution raster for the PDF map (PRD 12.10, issue #96).

Images are decoded with GDAL's PNG driver, not with our encoder, and pixels are checked against
the source raster by projecting each image pixel's centre back to the grid's CRS.
"""

import math
import time
import warnings

import numpy as np
import pytest

rasterio = pytest.importorskip("rasterio")
from fastapi.testclient import TestClient  # noqa: E402
from rasterio.errors import NotGeoreferencedWarning  # noqa: E402
from rasterio.io import MemoryFile  # noqa: E402
from rasterio.warp import transform, transform_bounds  # noqa: E402

from landcheck.api import raster_render  # noqa: E402
from landcheck.api.config import REPO_ROOT, Settings  # noqa: E402
from landcheck.api.dataset import load_dataset  # noqa: E402
from landcheck.api.main import create_app  # noqa: E402
from landcheck.api.raster_render import RasterRenderer, RenderError  # noqa: E402
from landcheck.dataset_files import write_dataset  # noqa: E402
from tests.test_rasters import LAYER, LEGEND, MANIFEST, ORIGIN, layer, tif  # noqa: E402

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


def test_a_class_for_not_observed_places_is_drawn_faintly(tmp_path):
    files = layer(SOURCE)
    files.meta["legend"] = [LEGEND[0], {**LEGEND[1], "coverage_status": "not_observed"}]
    path = tmp_path / "r1"
    write_dataset(path, MANIFEST, [files])
    image = decode(RasterRenderer(path, load_dataset(path)).render(LAYER, BBOX, 300, 220))
    want = expected_classes(BBOX, 300, 220)
    assert (image[want == 1, 3] == 255).mean() > 0.99
    assert (image[want == 2, 3] == 85).mean() > 0.99  # a third, as the map's 0.15 against 0.45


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


# The committed Sentinel-1 flood raster (pechea-s1-flood/v2), at the largest image size.

S1_DIR = REPO_ROOT / "datasets" / "pechea-s1-flood" / "v2"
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
