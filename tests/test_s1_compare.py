"""Comparison with CEMS First Estimate (issue #25). Uses synthetic data: CI has no network."""

import importlib

import numpy as np
import pytest


def _need(name):
    """Skip the module when a geo library cannot be imported (the CI image lacks libexpat for rasterio)."""
    try:
        return importlib.import_module(name)
    except ImportError:
        pytest.skip(f"{name} cannot be imported here", allow_module_level=True)


rasterio = _need("rasterio")
_need("geopandas")
from rasterio.transform import from_origin

from landcheck.processing import s1_compare as cmp
from landcheck.processing import s1_flood as s1


def test_wrong_zip_checksum_fails(tmp_path):
    z = tmp_path / "x.zip"
    z.write_bytes(b"not the pinned package")
    with pytest.raises(s1.S1FloodError, match="checksum"):
        cmp._read_cems(z, str(tmp_path), "EPSG:32635")


def test_mask_with_bad_values_fails(tmp_path, monkeypatch):
    from shapely.geometry import box
    monkeypatch.setattr(cmp, "_read_cems", lambda z, t, c: (box(550000, 5049900, 550050, 5050000),
                                                         box(549900, 5049800, 550200, 5050000)))
    p = tmp_path / "m.tif"
    arr = np.zeros((20, 20), "uint8")
    arr[0, 0] = 7
    with rasterio.open(p, "w", driver="GTiff", height=20, width=20, count=1, dtype="uint8",
                       crs="EPSG:32635", transform=from_origin(550000, 5050000, 10, 10), nodata=255) as d:
        d.write(arr, 1)
    with pytest.raises(s1.S1FloodError, match="other than"):
        cmp.compare(p, tmp_path / "z.zip")


def test_metrics_on_known_overlap(tmp_path, monkeypatch):
    from shapely.geometry import box
    # CEMS floods columns 0-9 (100 m wide), we flood columns 5-14. Rows 0-9. 10 m pixels.
    monkeypatch.setattr(cmp, "_read_cems", lambda z, t, c: (box(550000, 5049900, 550100, 5050000),
                                                         box(550000, 5049800, 550300, 5050000)))
    arr = np.zeros((20, 30), "uint8")
    arr[0:10, 5:15] = 1
    arr[:, 28:] = 255
    p = tmp_path / "m.tif"
    with rasterio.open(p, "w", driver="GTiff", height=20, width=30, count=1, dtype="uint8",
                       crs="EPSG:32635", transform=from_origin(550000, 5050000, 10, 10), nodata=255) as d:
        d.write(arr, 1)
    r = cmp.compare(p, tmp_path / "z.zip")
    assert r["both_ha"] == r["ours_only_ha"] == r["cems_only_ha"] == 0.5
    assert r["iou"] == pytest.approx(0.333, abs=0.001)
    assert r["compared_region_ha"] == pytest.approx(5.6, abs=0.1)  # nodata columns left out
