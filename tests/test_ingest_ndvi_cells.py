"""Vegetation class per grid cell and year from summer NDVI (issue #28).

All inputs are synthetic GeoTIFFs in the layout of docs/landuse/export_ndvi_cdse.py.
No real data, no network.
"""

from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pytest
import rasterio
from rasterio.transform import from_origin

from landcheck.api.dataset import load_dataset
from landcheck.grid import load_grid
from landcheck.ingest import ndvi_cells as nc

GRID = load_grid()
X0, Y0 = 578800, 5032200  # top-left corner of cell E578800_N5032000 (Galati), on the 20 m grid
PARAMS = nc.CellParams(
    min_clear_observations=3,
    classes=(nc.NdviClass("bare", 0.2), nc.NdviClass("sparse", 0.5), nc.NdviClass("dense", None)),
    classes_source="test",
    thresholds_version="test",
)
WHEN = datetime(2026, 12, 2, tzinfo=timezone.utc)


def _write(path: Path, ndvi: np.ndarray, clear: np.ndarray, *, x0=X0, y0=Y0, pixel=20.0,
           crs="EPSG:32635", names=("NDVI", "CLEAR")) -> Path:
    with rasterio.open(path, "w", driver="GTiff", width=ndvi.shape[1], height=ndvi.shape[0],
                       count=2, dtype="float32", crs=crs,
                       transform=from_origin(x0, y0, pixel, pixel), nodata=np.nan) as dst:
        dst.write(ndvi.astype("float32"), 1)
        dst.write(clear.astype("float32"), 2)
        dst.descriptions = names
    return path


def _three_cells(tmp_path: Path, year: int = 2021) -> Path:
    """10 x 30 pixels = three cells side by side: dense, sparse, and one with too few clear
    observations in most pixels."""
    ndvi = np.full((10, 30), 0.7)
    ndvi[:, 10:20] = 0.3
    clear = np.full((10, 30), 20.0)
    clear[:, 20:] = 1  # below min_clear_observations
    clear[:2, 20:] = 5  # 20 of 100 pixels valid: below min_valid_share
    folder = tmp_path / "in"
    folder.mkdir(exist_ok=True)
    return _write(folder / f"pechea_ndvi_summer_{year}.tif", ndvi, clear)


def test_cells_classes_and_no_coverage(tmp_path):
    src = _three_cells(tmp_path)
    out = tmp_path / "pilot-test" / "v1"
    layers = nc.build([src.parent], out, grid=GRID, params=PARAMS, code_commit="abc",
                      created_at=WHEN)
    zones = {f["id"]: f["properties"] for f in layers[0].features}
    lid = "landuse_ndvi_summer_2021_v1"
    assert set(zones) == {f"{lid}-E578800_N5032000", f"{lid}-E579000_N5032000"}
    assert zones[f"{lid}-E578800_N5032000"]["classification"] == "dense"
    assert zones[f"{lid}-E578800_N5032000"]["measurement"] == pytest.approx(0.7)
    assert zones[f"{lid}-E579000_N5032000"]["classification"] == "sparse"
    assert all(z["unit"] == "NDVI" and z["coverage_status"] == "observed" for z in zones.values())
    # The thin cell is left out (no_coverage), never stored as no vegetation.
    assert layers[0].meta["provenance"]["cells_below_min_valid_share"] == 1
    dataset = load_dataset(out)  # the API loader checks format, checksums and cell polygons
    assert dataset.manifest.dataset_version == "v1"


def test_nan_pixels_are_not_filled(tmp_path):
    ndvi = np.full((10, 10), 0.6)
    ndvi[:, :6] = np.nan  # 60% missing: the cell is dropped, not filled
    src = _write(tmp_path / "pechea_ndvi_summer_2020.tif", ndvi, np.full((10, 10), 9.0))
    with pytest.raises(Exception, match="no cell has enough valid data"):
        nc.build([src], tmp_path / "ds" / "v1", grid=GRID, params=PARAMS, code_commit="abc")


def test_years_are_separate_layers(tmp_path):
    _three_cells(tmp_path, 2020)
    _three_cells(tmp_path, 2021)
    layers = nc.build([tmp_path / "in"], tmp_path / "ds" / "v1", grid=GRID, params=PARAMS,
                      code_commit="abc", created_at=WHEN)
    assert [x.meta["layer_id"] for x in layers] == [
        "landuse_ndvi_summer_2020_v1", "landuse_ndvi_summer_2021_v1"]
    assert layers[0].meta["observation_date"] == "2020-08-31"


@pytest.mark.parametrize("kwargs, message", [
    ({"crs": "EPSG:32634"}, "CRS"),
    ({"names": ("B04", "B08")}, "NDVI and CLEAR"),
    ({"pixel": 30.0}, "does not divide"),
])
def test_bad_inputs_fail_loudly(tmp_path, kwargs, message):
    src = _write(tmp_path / "pechea_ndvi_summer_2021.tif", np.full((10, 10), 0.5),
                 np.full((10, 10), 9.0), **kwargs)
    with pytest.raises(nc.NdviError, match=message):
        nc.build([src], tmp_path / "ds" / "v1", grid=GRID, params=PARAMS, code_commit="abc")


def test_few_out_of_range_pixels_are_masked_not_clipped(tmp_path):
    ndvi = np.full((40, 40), 0.6)  # 16 cells, 1600 pixels
    ndvi[0, 0] = -1.2  # dark water after the reflectance offset: 1 pixel, under 0.1%
    src = _write(tmp_path / "pechea_ndvi_summer_2024.tif", ndvi, np.full((40, 40), 9.0))
    raster = nc.read_year(2024, src, GRID, PARAMS)
    assert raster.pixels_out_of_range == 1
    assert raster.stats["valid_pixels"].sum() == 1599
    assert raster.stats["mean_ndvi"].max() == pytest.approx(0.6)


def test_ndvi_out_of_range_fails(tmp_path):
    src = _write(tmp_path / "pechea_ndvi_summer_2021.tif", np.full((10, 10), 1500.0),
                 np.full((10, 10), 9.0))
    with pytest.raises(nc.NdviError, match="outside -1..1, check"):
        nc.build([src], tmp_path / "ds" / "v1", grid=GRID, params=PARAMS, code_commit="abc")


def test_classify_boundaries():
    assert nc.classify(0.199, PARAMS) == "bare"
    assert nc.classify(0.2, PARAMS) == "sparse"
    assert nc.classify(0.5, PARAMS) == "dense"


def test_config_classes_load():
    params = nc.cell_params()
    assert params.classes[-1].max_ndvi is None
    assert params.min_clear_observations >= 1


def test_config_rejects_unordered_classes():
    cfg = {"version": "x", "landuse": {"ndvi_cell": {
        "min_clear_observations": 3, "classes_source": "t",
        "classes": [{"label": "a", "max_ndvi": 0.5}, {"label": "b", "max_ndvi": 0.2},
                    {"label": "c", "max_ndvi": None}]}}}
    with pytest.raises(nc.NdviError, match="ordered"):
        nc.cell_params(cfg)
