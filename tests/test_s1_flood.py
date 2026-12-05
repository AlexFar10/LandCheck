"""Sentinel-1 flood extent (issue #25): reads fail loudly, nodata is never filled, areas are metric."""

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
_need("scipy")
from rasterio.transform import from_origin

from landcheck.core.config import thresholds
from landcheck.processing import s1_flood as s1

T = from_origin(550000, 5050000, 10, 10)


def write_vv(path, arr, crs="EPSG:32635", desc="VV", transform=T):
    with rasterio.open(path, "w", driver="GTiff", height=arr.shape[0], width=arr.shape[1], count=1,
                       dtype="float64", crs=crs, transform=transform) as d:
        d.write(arr, 1)
        d.set_band_description(1, desc)


def write_jrc(path, arr, transform=T):
    with rasterio.open(path, "w", driver="GTiff", height=arr.shape[0], width=arr.shape[1], count=1,
                       dtype="uint8", crs="EPSG:32635", transform=transform, nodata=255) as d:
        d.write(arr, 1)


def scenes(tmp_path, size=60):
    rng = np.random.default_rng(1)
    before = rng.normal(-9, 0.5, (size, size))
    event = before.copy()
    event[10:40, 10:40] = rng.normal(-24, 0.5, (30, 30))  # new water, 900 px = 9 ha
    event[50:56, 50:56] = -24  # 36 px = 0.36 ha, below the minimum patch
    write_vv(tmp_path / "b.tif", before)
    write_vv(tmp_path / "e.tif", event)
    write_jrc(tmp_path / "j.tif", np.zeros((size, size), "uint8"))
    return tmp_path


def test_config_marks_s1_unvalidated():
    cfg = thresholds()
    assert cfg["flood"]["s1"]["status"] == "unvalidated"
    assert cfg["version"] != "0.1"


def test_config_status_must_stay_unvalidated(monkeypatch):
    cfg = thresholds()
    bad = {**cfg, "flood": {**cfg["flood"], "s1": {**cfg["flood"]["s1"], "status": "validated"}}}
    monkeypatch.setattr(s1, "thresholds", lambda: bad)
    with pytest.raises(s1.S1FloodError, match="unvalidated"):
        s1.Params.from_config()


def test_wrong_crs_fails(tmp_path):
    write_vv(tmp_path / "x.tif", np.zeros((5, 5)), crs="EPSG:4326", transform=from_origin(27, 45, 0.0001, 0.0001))
    with pytest.raises(s1.S1FloodError, match="CRS"):
        s1.read_vv(tmp_path / "x.tif", 0.1)


def test_wrong_band_fails(tmp_path):
    write_vv(tmp_path / "x.tif", np.zeros((5, 5)), desc="VH")
    with pytest.raises(s1.S1FloodError, match="VV"):
        s1.read_vv(tmp_path / "x.tif", 0.1)


def test_too_much_nodata_fails(tmp_path):
    a = np.full((10, 10), -10.0)
    a[:5] = np.nan
    write_vv(tmp_path / "x.tif", a)
    with pytest.raises(s1.S1FloodError, match="nodata"):
        s1.read_vv(tmp_path / "x.tif", 0.1)


def test_infinite_values_fail(tmp_path):
    a = np.full((10, 10), -10.0)
    a[0, 0] = -np.inf
    write_vv(tmp_path / "x.tif", a)
    with pytest.raises(s1.S1FloodError, match="infinite"):
        s1.read_vv(tmp_path / "x.tif", 0.5)


def test_nodata_is_kept_not_filled(tmp_path):
    a = np.full((20, 20), -10.0)
    a[0, :3] = np.nan
    write_vv(tmp_path / "x.tif", a)
    sc = s1.read_vv(tmp_path / "x.tif", 0.1)
    assert np.isnan(sc.db[0, :3]).all() and not sc.valid[0, :3].any()
    f = s1.lee_filter(sc.db, sc.valid, 5, 4.4)
    assert np.isnan(f[0, :3]).all()  # still nodata after the filter
    assert np.isfinite(f[1:, :]).all()


def test_lee_reduces_noise_keeps_edge():
    rng = np.random.default_rng(0)
    clean = np.where(np.arange(100)[None, :] < 50, -9.0, -22.0) * np.ones((100, 1))
    noisy = 10 * np.log10(10 ** (clean / 10) * rng.gamma(4.4, 1 / 4.4, clean.shape))
    valid = np.ones(clean.shape, bool)
    f = s1.lee_filter(noisy, valid, 5, 4.4)
    assert f[:, :45].std() < noisy[:, :45].std() * 0.7
    assert f[:, 55:].mean() < -18 < f[:, :45].mean()


def test_pipeline_finds_water_and_measures_in_utm(tmp_path):
    d = scenes(tmp_path)
    r = s1.run(d / "b.tif", d / "e.tif", d / "j.tif", tmp_path / "out")
    assert r["validated"] is False
    # 30 x 30 px of 10 m = 9 ha, the 0.36 ha speck is removed, the filter pulls the edge in by a pixel
    assert 7 <= r["final_area_ha"] <= 9.5
    assert r["final_polygons"] == 1
    assert r["area_ha"]["after_small_patch_removal"] < r["area_ha"]["detected"]
    with rasterio.open(tmp_path / "out" / "s1_flood_mask_2024-09-14.tif") as m:
        assert m.crs.to_string() == "EPSG:32635" and m.nodata == 255


def test_permanent_water_is_masked(tmp_path):
    d = scenes(tmp_path)
    jrc = np.zeros((60, 60), "uint8")
    jrc[:, :25] = 80  # left part of the new water is permanent
    write_jrc(d / "j.tif", jrc)
    r = s1.run(d / "b.tif", d / "e.tif", d / "j.tif", tmp_path / "out")
    assert r["final_area_ha"] < 5.5


def test_jrc_hole_fails_loudly(tmp_path):
    d = scenes(tmp_path)
    jrc = np.zeros((60, 60), "uint8")
    jrc[0:5, 0:5] = 255
    write_jrc(d / "j.tif", jrc)
    with pytest.raises(s1.S1FloodError, match="JRC has no data"):
        s1.run(d / "b.tif", d / "e.tif", d / "j.tif", tmp_path / "out")


def test_jrc_smaller_than_scene_fails(tmp_path):
    d = scenes(tmp_path)
    write_jrc(d / "j.tif", np.zeros((30, 30), "uint8"))
    with pytest.raises(s1.S1FloodError, match="JRC has no data"):
        s1.run(d / "b.tif", d / "e.tif", d / "j.tif", tmp_path / "out")


def test_dark_in_both_scenes_is_not_new_water(tmp_path):
    d = scenes(tmp_path)
    before = rasterio.open(d / "b.tif").read(1)
    before[10:40, 10:40] = -24  # already dark before: not a flood by change detection
    write_vv(d / "b.tif", before)
    r = s1.run(d / "b.tif", d / "e.tif", d / "j.tif", tmp_path / "out")
    assert r["final_area_ha"] == 0
    assert r["area_ha_threshold_only_method"] > 7


def test_nodata_pixels_are_not_dry_in_the_mask(tmp_path):
    d = scenes(tmp_path)
    e = rasterio.open(d / "e.tif").read(1)
    e[0, :4] = np.nan
    write_vv(d / "e.tif", e)
    s1.run(d / "b.tif", d / "e.tif", d / "j.tif", tmp_path / "out")
    with rasterio.open(tmp_path / "out" / "s1_flood_mask_2024-09-14.tif") as m:
        assert (m.read(1)[0, :4] == 255).all()


def test_otsu_splits_two_modes():
    x = np.r_[np.full(500, -22.0), np.full(500, -8.0)] + np.random.default_rng(0).normal(0, 0.3, 1000)
    assert -22 < s1.otsu(x) < -8


def test_data_in_wrong_utm_zone_fails(tmp_path):
    # Easting 830000 in zone 34 (central meridian 21 E) is about 24.7 E, which is zone 35.
    write_vv(tmp_path / "x.tif", np.zeros((5, 5)), crs="EPSG:32634",
             transform=from_origin(830000, 5050000, 10, 10))
    with pytest.raises(s1.S1FloodError, match="UTM zone"):
        s1.read_vv(tmp_path / "x.tif", 0.1)


def test_non_utm_projected_crs_fails(tmp_path):
    write_vv(tmp_path / "x.tif", np.zeros((5, 5)), crs="EPSG:3857")
    with pytest.raises(s1.S1FloodError, match="UTM"):
        s1.read_vv(tmp_path / "x.tif", 0.1)


def test_other_utm_zone_is_accepted_when_it_matches_the_data(tmp_path):
    # Zone 34 (central meridian 21 E): x = 500000 is on it, so this is a valid zone 34 raster.
    t = from_origin(500000, 5000000, 10, 10)
    write_vv(tmp_path / "x.tif", np.full((5, 5), -10.0), crs="EPSG:32634", transform=t)
    assert s1.read_vv(tmp_path / "x.tif", 0.1).crs == "EPSG:32634"


def test_raster_crossing_a_zone_boundary_fails(tmp_path):
    # 5 km wide raster whose west part is in zone 34: x about 170 km is ~ 18.4 E, so west of 18 E in zone 33.
    t = from_origin(150000, 5000000, 10000, 10000)
    write_vv(tmp_path / "x.tif", np.zeros((5, 60)), crs="EPSG:32634", transform=t)
    with pytest.raises(s1.S1FloodError, match="UTM zone"):
        s1.read_vv(tmp_path / "x.tif", 0.1)


def test_jrc_in_another_zone_fails(tmp_path):
    d = scenes(tmp_path)
    with rasterio.open(d / "j.tif", "w", driver="GTiff", height=60, width=60, count=1, dtype="uint8",
                       crs="EPSG:32634", transform=from_origin(500000, 5050000, 10, 10), nodata=255) as dst:
        dst.write(np.zeros((60, 60), "uint8"), 1)
    with pytest.raises(s1.S1FloodError, match="CRS"):
        s1.run(d / "b.tif", d / "e.tif", d / "j.tif", tmp_path / "out")


# Settings of a made-up event: the values are not those of any real scene.
OTHER_EVENT = {
    "event_date": "2030-01-10", "platform": "Test platform", "collection": "test", "band": "VV",
    "instrument_mode": "IW", "product": "GRDH", "orbit_direction": "ascending", "relative_orbit": 7,
    "scale_m": 10, "crs": "EPSG:32635", "units": "dB",
    "scenes": {"before": "S1A_IW_GRDH_1SDV_20300104T042150_20300104T042215_000001_000001_AAAA",
               "event": "S1A_IW_GRDH_1SDV_20300110T042150_20300110T042215_000002_000002_BBBB"},
}


def test_another_event_keeps_its_own_names_and_source(tmp_path):
    d = scenes(tmp_path)
    r = s1.run(d / "b.tif", d / "e.tif", d / "j.tif", tmp_path / "out", OTHER_EVENT)
    assert (tmp_path / "out" / "s1_flood_mask_2030-01-10.tif").is_file()
    assert (tmp_path / "out" / "s1_flood_extent_2030-01-10.geojson").is_file()
    assert not list((tmp_path / "out").glob("*2024*"))  # the 2024 map is never touched
    ex = r["export_settings"]
    assert ex["platform"] == "Test platform" and ex["relative_orbit"] == 7 and r["event_date"] == "2030-01-10"
    assert "Earth Engine" not in str(r) and "20240914" not in str(r)


def test_default_settings_are_still_september_2024(tmp_path):
    d = scenes(tmp_path)
    r = s1.run(d / "b.tif", d / "e.tif", d / "j.tif", tmp_path / "out")
    assert r["export_settings"] == s1.EXPORT_SETTINGS_2024_09 and r["event_date"] == "2024-09-14"


def test_settings_missing_a_field_stop_the_run(tmp_path):
    d = scenes(tmp_path)
    bad = {k: v for k, v in OTHER_EVENT.items() if k != "relative_orbit"}
    with pytest.raises(s1.S1FloodError, match="relative_orbit"):
        s1.run(d / "b.tif", d / "e.tif", d / "j.tif", tmp_path / "out", bad)
    assert not (tmp_path / "out").exists()


def test_event_date_must_match_the_scene_id(tmp_path):
    d = scenes(tmp_path)
    with pytest.raises(s1.S1FloodError, match="event_date"):
        s1.run(d / "b.tif", d / "e.tif", d / "j.tif", tmp_path / "out", {**OTHER_EVENT, "event_date": "2030-01-11"})


def test_the_dry_scene_must_be_before_the_event(tmp_path):
    d = scenes(tmp_path)
    swapped = {**OTHER_EVENT, "scenes": {"before": OTHER_EVENT["scenes"]["event"],
                                         "event": OTHER_EVENT["scenes"]["before"]},
               "event_date": "2030-01-04"}
    with pytest.raises(s1.S1FloodError, match="before"):
        s1.run(d / "b.tif", d / "e.tif", d / "j.tif", tmp_path / "out", swapped)


@pytest.mark.parametrize("role", ["before", "event"])
def test_an_unreadable_scene_id_stops_the_run(tmp_path, role):
    d = scenes(tmp_path)
    bad = {**OTHER_EVENT, "scenes": {**OTHER_EVENT["scenes"], role: "S1A_IW_GRDH_typo"}}
    with pytest.raises(s1.S1FloodError, match="cannot read the acquisition date"):
        s1.run(d / "b.tif", d / "e.tif", d / "j.tif", tmp_path / "out", bad)


def test_the_cems_note_is_only_in_the_2024_report(tmp_path):
    d = scenes(tmp_path)
    r24 = s1.run(d / "b.tif", d / "e.tif", d / "j.tif", tmp_path / "o24")
    r30 = s1.run(d / "b.tif", d / "e.tif", d / "j.tif", tmp_path / "o30", OTHER_EVENT)
    assert "CEMS" in r24["note"] and "CEMS" not in r30["note"]
