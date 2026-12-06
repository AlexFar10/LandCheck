"""Full-resolution rasters of grid layers (docs/LAYER_FORMAT.md Section 9, issue #89)."""

import json
from dataclasses import replace
from pathlib import Path

import numpy as np
import pytest

from landcheck.api.dataset import DatasetError, load_dataset
from landcheck.dataset_files import DatasetWriteError, LayerFiles, canonical_json, write_dataset
from landcheck.grid import CellResult, LayerInfo, grid_layer, load_grid
from landcheck.rasters import mask_cells_without_zone

rasterio = pytest.importorskip("rasterio")
from rasterio.io import MemoryFile  # noqa: E402
from rasterio.transform import from_origin  # noqa: E402

LAYER = "test_ndvi_cells_v0"
SOURCE_URL = "https://example.org/source"
MANIFEST = {
    "dataset_id": "test-rasters",
    "dataset_version": "r1",
    "method_version": "test-ingest-0",
    "sample": True,
    "created_at": "2026-12-04T00:00:00Z",
    "code_commit": "0" * 40,
    "pilot_crs_metric": "EPSG:32635",
}
LEGEND = [
    {"label": "Little or no green vegetation", "color": "#a16207"},
    {"label": "Dense green vegetation", "color": "#0f766e"},
]
RASTER_META = {
    "crs": "EPSG:32635",
    "resolution_m": 20,
    "method": "TEST: summer NDVI per 20 m pixel, classed with the cell thresholds",
    "classes": [
        {"value": 1, "label": "Little or no green vegetation", "legend_label": LEGEND[0]["label"]},
        {"value": 2, "label": "Dense green vegetation", "legend_label": LEGEND[1]["label"]},
    ],
}
# The raster covers the layer's two cells: 20 x 10 pixels of 20 m from (560000, 5050200).
ORIGIN = (560000, 5050200)


def tif(
    pixels=None,
    *,
    crs="EPSG:32635",
    res=20,
    origin=ORIGIN,
    nodata=0,
    dtype="uint8",
    bands=1,
) -> bytes:
    if pixels is None:
        pixels = np.zeros((10, 20), dtype="uint8")
        pixels[:, :10] = 1
        pixels[:5, 10:] = 2
    with MemoryFile() as memfile:
        with memfile.open(
            driver="GTiff",
            width=pixels.shape[1],
            height=pixels.shape[0],
            count=bands,
            dtype=dtype,
            crs=crs,
            transform=from_origin(origin[0], origin[1], res, res),
            nodata=nodata,
            compress="deflate",
        ) as dst:
            for band in range(1, bands + 1):
                dst.write(pixels.astype(dtype), band)
        return memfile.read()


def layer(
    raster: bytes | None, raster_meta=RASTER_META, grid_id="galati-utm35n-200m-v1", sample=True
):
    grid = load_grid()
    info = LayerInfo(LAYER, "land_use", "2024-08-31", "Test source", SOURCE_URL, "t-0", "r1", sample)
    results = [
        CellResult("E560000_N5050000", "observed", 1.0, classification=LEGEND[0]["label"]),
        CellResult("E560200_N5050000", "observed", 1.0, classification=LEGEND[1]["label"]),
    ]
    features, coverage = grid_layer(grid, info, results)
    meta = {
        "layer_id": LAYER,
        "title": "TEST DATA summer vegetation",
        "hazard_type": "land_use",
        "default_visible": False,
        "observation_date": "2024-08-31",
        "sensor": None,
        "source_name": "Test source",
        "source_url": SOURCE_URL,
        "attribution": "Test",
        "meaning": "Test layer.",
        "limitations": ["Test data."],
        "legend": LEGEND,
        "method_version": "t-0",
        "grid_id": grid_id,
    }
    if raster_meta is not None:
        meta["raster"] = raster_meta
    return LayerFiles(meta, coverage, features, raster)


@pytest.fixture
def root(tmp_path) -> Path:
    path = tmp_path / "r1"
    write_dataset(path, MANIFEST, [layer(tif())])
    return path


def edit_manifest(root: Path, change) -> None:
    manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
    change(manifest["layers"][0])
    (root / "manifest.json").write_bytes(canonical_json(manifest))


def test_written_raster_loads_with_its_checksum(root):
    data = (root / "rasters" / f"{LAYER}.tif").read_bytes()
    entry = json.loads((root / "manifest.json").read_text())["layers"][0]
    import hashlib

    assert entry["raster"]["sha256"] == hashlib.sha256(data).hexdigest()
    loaded = load_dataset(root).layers[LAYER].meta.raster
    assert loaded is not None
    assert [c.legend_label for c in loaded.classes] == [e["label"] for e in LEGEND]


def test_layers_without_a_raster_need_no_rasters_folder(tmp_path):
    write_dataset(tmp_path / "r1", MANIFEST, [layer(None, raster_meta=None)])
    assert not (tmp_path / "r1" / "rasters").exists()
    assert load_dataset(tmp_path / "r1").layers[LAYER].meta.raster is None


def test_the_api_keeps_serving_cells_and_links_the_raster(root):
    from fastapi.testclient import TestClient

    from landcheck.api.config import Settings
    from landcheck.api.main import create_app

    client = TestClient(create_app(Settings(dataset_dir=root, cors_origins="")))
    [served] = client.get("/api/v1/layers").json()["layers"]
    # The cells stay the evidence. The raster is only drawn (test_raster_render.py).
    assert set(served["raster"]) == {"url", "resolution_m", "tiles", "classes"}
    params = {"layer": LAYER, "bbox": "27.70,45.50,27.90,45.70"}
    zones = client.get("/api/v1/zones", params=params).json()["features"]
    assert len(zones) == 2


@pytest.mark.parametrize(
    "raster, message",
    [
        (tif(crs="EPSG:32634", origin=(260000, 5050200)), "CRS"),
        (tif(res=10), "pixels are 10.0 x 10.0 m"),
        (tif(np.full((10, 20), 7, dtype="uint8")), "without a class: [7]"),
        (tif(np.zeros((10, 20), dtype="uint8")), "no classified pixel"),
        (tif(nodata=255), "nodata must be 0"),
        (tif(dtype="float32"), "one uint8 band"),
        (tif(bands=2), "one uint8 band"),
        (tif(origin=(100000, 5050200)), "outside the grid extent"),
        (b"not a tiff", "not a GeoTIFF"),
    ],
)
def test_writer_rejects_a_raster_that_disagrees_with_its_manifest(tmp_path, raster, message):
    with pytest.raises(DatasetWriteError) as exc:
        write_dataset(tmp_path / "r1", MANIFEST, [layer(raster)])
    assert message in str(exc.value)


@pytest.mark.parametrize(
    "change, message",
    [
        ({"resolution_m": 200}, "finer than the 200 m cell"),
        ({"crs": "EPSG:3035"}, "not the grid CRS"),
    ],
)
def test_writer_rejects_raster_metadata_the_grid_does_not_allow(tmp_path, change, message):
    with pytest.raises(DatasetWriteError) as exc:
        write_dataset(tmp_path / "r1", MANIFEST, [layer(tif(), {**RASTER_META, **change})])
    assert message in str(exc.value)


def test_writer_needs_both_the_bytes_and_the_metadata(tmp_path):
    with pytest.raises(DatasetWriteError, match="both its bytes"):
        write_dataset(tmp_path / "a", MANIFEST, [layer(None)])
    with pytest.raises(DatasetWriteError, match="both its bytes"):
        write_dataset(tmp_path / "b", MANIFEST, [layer(tif(), raster_meta=None)])
    with pytest.raises(DatasetWriteError, match="computed here"):
        write_dataset(tmp_path / "c", MANIFEST, [layer(tif(), {**RASTER_META, "sha256": "0" * 64})])


def test_writer_refuses_a_raster_on_a_source_polygon_layer(tmp_path):
    with pytest.raises(DatasetWriteError, match="only grid layers"):
        write_dataset(tmp_path / "r1", MANIFEST, [layer(tif(), grid_id=None)])


def test_loader_rejects_a_changed_raster(root):
    path = root / "rasters" / f"{LAYER}.tif"
    path.write_bytes(path.read_bytes() + b"\0")
    with pytest.raises(DatasetError, match="Checksum mismatch"):
        load_dataset(root)


def test_loader_rejects_a_missing_or_extra_raster(root):
    (root / "rasters" / "other_layer.tif").write_bytes(b"II*\0")
    with pytest.raises(DatasetError, match="do not match the manifest"):
        load_dataset(root)
    (root / "rasters" / "other_layer.tif").unlink()
    (root / "rasters" / f"{LAYER}.tif").unlink()
    with pytest.raises(DatasetError, match="do not match the manifest"):
        load_dataset(root)


def test_loader_rejects_a_raster_the_manifest_does_not_list(root):
    edit_manifest(root, lambda entry: entry.pop("raster"))
    with pytest.raises(DatasetError, match="do not match the manifest"):
        load_dataset(root)


def test_loader_rejects_a_file_that_is_not_a_tiff(root):
    import hashlib

    data = b"PNG pretending"
    (root / "rasters" / f"{LAYER}.tif").write_bytes(data)
    edit_manifest(root, lambda e: e["raster"].update(sha256=hashlib.sha256(data).hexdigest()))
    with pytest.raises(DatasetError, match="not a GeoTIFF"):
        load_dataset(root)


@pytest.mark.parametrize(
    "change, message",
    [
        (lambda r: r.update(resolution_m=250), "finer than the 200 m cell"),
        (lambda r: r.update(crs="EPSG:32634"), "not the grid CRS"),
        (lambda r: r["classes"][1].update(legend_label="Not in the legend"), "legend entries"),
        (lambda r: r["classes"][1].update(value=1), "unique"),
        (lambda r: r["classes"][1].update(value=0), "greater than or equal to 1"),
        (lambda r: r.update(classes=[]), "at least 1"),
    ],
)
def test_loader_rejects_inconsistent_raster_metadata(root, change, message):
    edit_manifest(root, lambda entry: change(entry["raster"]))
    with pytest.raises(DatasetError, match=message):
        load_dataset(root)


def test_loader_rejects_a_raster_on_a_source_polygon_layer(root):
    edit_manifest(root, lambda entry: entry.update(grid_id=None))
    with pytest.raises(DatasetError, match="only grid layers"):
        load_dataset(root)


def test_merge_copies_a_layer_raster(tmp_path):
    from landcheck.api.config import REPO_ROOT
    from landcheck.ingest import merge_datasets as md

    source = tmp_path / "test-rasters" / "r1"
    write_dataset(source, {**MANIFEST, "sample": False}, [layer(tif(), sample=False)])
    out = tmp_path / "pilot-pechea" / "v9"
    md.merge([REPO_ROOT / "datasets" / "pilot-pechea" / "v1", source], out, code_commit="test")

    merged = json.loads((out / "manifest.json").read_text(encoding="utf-8"))
    entry = next(e for e in merged["layers"] if e["layer_id"] == LAYER)
    original = json.loads((source / "manifest.json").read_text(encoding="utf-8"))["layers"][0]
    assert entry["raster"] == original["raster"]
    assert (out / "rasters" / f"{LAYER}.tif").read_bytes() == (
        source / "rasters" / f"{LAYER}.tif"
    ).read_bytes()
    assert sorted(p.name for p in (out / "rasters").iterdir()) == [f"{LAYER}.tif"]
    load_dataset(out)


# Pixels only where a click finds a cell (LAYER_FORMAT Section 9, issue #105).

KEPT, LEFT_OUT = "E560000_N5050000", "E560200_N5050000"


def without_zone(files: LayerFiles, cell_id: str) -> LayerFiles:
    kept = [f for f in files.features if not str(f["id"]).endswith(cell_id)]
    assert len(kept) == len(files.features) - 1
    return replace(files, features=kept)


def test_writer_rejects_classified_pixels_in_a_cell_without_a_zone(tmp_path):
    # The default raster has classes in both cells. The layer drops the right one, as the grid's
    # min_valid_share drops a cell with too little data.
    with pytest.raises(DatasetWriteError) as exc:
        write_dataset(tmp_path / "r1", MANIFEST, [without_zone(layer(tif()), LEFT_OUT)])
    assert "1 cells without a zone" in str(exc.value) and LEFT_OUT in str(exc.value)


def test_masking_blanks_only_the_pixels_of_cells_without_a_zone(tmp_path):
    masked = mask_cells_without_zone(tif(), load_grid(), {KEPT})
    with MemoryFile(tif()) as a, a.open() as src, MemoryFile(masked) as b, b.open() as out:
        before, after = src.read(1), out.read(1)
        assert out.profile == src.profile
    # 20 m pixels: the left 10 columns are the kept cell, the right 10 the left-out one.
    assert (after[:, :10] == before[:, :10]).all()
    assert (after[:, 10:] == 0).all() and (before[:, 10:] != 0).any()
    write_dataset(tmp_path / "r1", MANIFEST, [without_zone(layer(masked), LEFT_OUT)])
    assert (tmp_path / "r1" / "rasters" / f"{LAYER}.tif").read_bytes() == masked


def test_masking_keeps_a_raster_whose_cells_all_have_zones():
    masked = mask_cells_without_zone(tif(), load_grid(), {KEPT, LEFT_OUT})
    with MemoryFile(tif()) as a, a.open() as src, MemoryFile(masked) as b, b.open() as out:
        assert (out.read(1) == src.read(1)).all()
