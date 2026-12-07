"""The full-resolution raster of the Sentinel-1 flood layer (issues #86, #89).

The builder runs on a synthetic mask on the real grid (tests/test_s1_cells.py). The last tests
check the committed pechea-s1-flood/v2 against v1.
"""

import json
from pathlib import Path

import numpy as np
import pytest

rasterio = pytest.importorskip("rasterio")
pytest.importorskip("scipy")
from rasterio.io import MemoryFile  # noqa: E402

from landcheck.api.config import REPO_ROOT  # noqa: E402
from landcheck.api.dataset import load_dataset  # noqa: E402
from landcheck.ingest import s1_cells, s1_raster  # noqa: E402
from tests.test_s1_cells import CREATED, mask_array, run, write_inputs  # noqa: E402

LAYER = "flood_s1_pechea_20240914"


def pixels(raster: bytes) -> np.ndarray:
    with MemoryFile(raster) as memfile, memfile.open() as src:
        return src.read(1)


@pytest.fixture()
def source(tmp_path: Path) -> tuple[Path, Path]:
    """A published v1 and the mask it was built from."""
    root = run(tmp_path, "v1")
    return root, tmp_path / "mask.tif"


def build(source, tmp_path: Path, name: str = "v2") -> Path:
    root, mask = source
    out = tmp_path / "ds" / name
    s1_raster.build(root, mask, out, created_at=CREATED, code_commit="abc123")
    return out


def test_classes_follow_the_mask_pixel_by_pixel(source):
    _, mask = source
    raster = s1_raster.class_raster(mask.read_bytes())
    data, original = pixels(raster), mask_array()
    assert (data == s1_raster.WATER).sum() == (original == 1).sum()
    assert ((data == s1_raster.WATER) == (original == 1)).all()
    assert ((data == s1_raster.DRY) == (original == 0)).all()
    assert ((data == 0) == (original == 255)).all()
    with MemoryFile(raster) as memfile, memfile.open() as src, rasterio.open(mask) as m:
        assert src.crs == m.crs and src.transform == m.transform
        assert src.nodata == 0 and src.dtypes == ("uint8",)


def test_the_new_version_has_the_raster_and_the_same_cells(source, tmp_path):
    root, mask = source
    out = build(source, tmp_path)
    v1, v2 = load_dataset(root), load_dataset(out)
    assert v2.manifest.dataset_version == "v2"
    meta = v2.layers[LAYER].meta
    assert meta.raster is not None
    assert [c.value for c in meta.raster.classes] == [1, 2]
    assert meta.raster.resolution_m == 10
    assert "unvalidated" in meta.raster.method.lower()
    assert meta.provenance["raster_from_mask"]["mask_sha256"] == meta.provenance["mask_sha256"]
    assert meta.feature_count == v1.layers[LAYER].meta.feature_count
    old = {
        k: (z.properties.coverage_status, z.properties.measurement)
        for k, (z, _) in v1.zones.items()
    }
    new = {
        k: (z.properties.coverage_status, z.properties.measurement)
        for k, (z, _) in v2.zones.items()
    }
    assert new == old
    assert all(z.properties.dataset_version == "v2" for z, _ in v2.zones.values())
    raster = (out / "rasters" / f"{LAYER}.tif").read_bytes()
    assert (pixels(raster) == s1_raster.WATER).sum() == (mask_array() == 1).sum()


def test_pixels_of_cells_the_layer_leaves_out_are_nodata(source, tmp_path):
    # The synthetic mask's bottom-left cell has data in 40% of it, under min_valid_share, so it
    # has no zone. Its dry pixels must not be drawn (issue #105). Every other pixel keeps its class.
    _, mask = source
    out = build(source, tmp_path)
    data = pixels((out / "rasters" / f"{LAYER}.tif").read_bytes())
    full = pixels(s1_raster.class_raster(mask.read_bytes()))
    left_out = np.zeros(data.shape, dtype=bool)
    left_out[40:60, 0:20] = True
    assert (full[left_out] == s1_raster.DRY).sum() == 160
    assert (data[left_out] == 0).all()
    assert (data[~left_out] == full[~left_out]).all()
    raster_from_mask = load_dataset(out).layers[LAYER].meta.provenance["raster_from_mask"]
    assert "without a zone" in raster_from_mask["masked"]


def test_a_mask_the_layer_was_not_built_from_is_refused(source, tmp_path):
    root, _ = source
    other = mask_array()
    other[30, 30] = 1
    other_dir = tmp_path / "other"
    other_dir.mkdir()
    other_mask, _ = write_inputs(other_dir, other)
    with pytest.raises(s1_raster.S1RasterError, match="the mask of 0 layers"):
        s1_raster.build(root, other_mask, tmp_path / "ds" / "v2", code_commit="abc123")
    assert not (tmp_path / "ds" / "v2").exists()


def test_cells_that_disagree_with_the_raster_stop_the_build(source, tmp_path, monkeypatch):
    real = s1_raster.class_raster

    def one_pixel_more_water(mask: bytes) -> bytes:
        raster = real(mask)
        with MemoryFile(raster) as memfile, memfile.open() as src:
            data, profile = src.read(1), src.profile
        data[59, 59] = s1_raster.WATER  # bottom-right cell, published as dry
        with MemoryFile() as memfile:
            with memfile.open(**profile) as dst:
                dst.write(data, 1)
            return memfile.read()

    monkeypatch.setattr(s1_raster, "class_raster", one_pixel_more_water)
    with pytest.raises(s1_raster.S1RasterError, match="other cells"):
        build(source, tmp_path)


def test_an_existing_version_is_never_overwritten(source, tmp_path):
    out = build(source, tmp_path)
    with pytest.raises(s1_raster.S1RasterError, match="already exists"):
        build(source, tmp_path)
    assert out.exists()


def test_the_output_must_be_a_version_of_the_same_dataset(source, tmp_path):
    root, mask = source
    with pytest.raises(s1_raster.S1RasterError, match="not a version of"):
        s1_raster.build(root, mask, tmp_path / "other-ds" / "v2", code_commit="abc123")


def test_a_mask_with_other_values_is_refused(tmp_path):
    data = mask_array()
    data[0, 0] = 7
    mask, _ = write_inputs(tmp_path, data)
    with pytest.raises(s1_raster.S1RasterError, match="values other than"):
        s1_raster.class_raster(mask.read_bytes())


# The committed dataset: v2 is v1 plus the raster built from the published mask.
V1 = REPO_ROOT / "datasets" / "pechea-s1-flood" / "v1"
V2 = REPO_ROOT / "datasets" / "pechea-s1-flood" / "v2"


def test_committed_v2_keeps_v1_cells_and_adds_the_raster():
    v1, v2 = load_dataset(V1), load_dataset(V2)
    old, new = v1.layers[LAYER].meta, v2.layers[LAYER].meta
    assert new.raster is not None and old.raster is None
    assert new.provenance["raster_from_mask"]["mask_sha256"] == old.provenance["mask_sha256"]
    for field in ("title", "meaning", "limitations", "legend", "attribution", "observation_date"):
        assert getattr(new, field) == getattr(old, field)
    assert {
        k: (z.properties.coverage_status, z.properties.measurement)
        for k, (z, _) in v2.zones.items()
    } == {
        k: (z.properties.coverage_status, z.properties.measurement)
        for k, (z, _) in v1.zones.items()
    }
    data = pixels((V2 / "rasters" / f"{LAYER}.tif").read_bytes())
    pixel_ha = new.raster.resolution_m**2 / 10_000
    assert (
        round(int((data == s1_raster.WATER).sum()) * pixel_ha, 2) == old.provenance["mask_water_ha"]
    )
    assert int((data == 0).sum()) == old.provenance["mask_nodata_pixels"]


def test_committed_v2_raster_gives_the_published_cells():
    meta = json.loads((V2 / "manifest.json").read_text(encoding="utf-8"))["layers"][0]
    features = json.loads((V2 / "layers" / f"{LAYER}.geojson").read_text(encoding="utf-8"))[
        "features"
    ]
    raster = (V2 / "rasters" / f"{LAYER}.tif").read_bytes()
    assert s1_raster._cells_of(raster, meta["grid_id"]) == s1_raster._published_cells(features)


V3 = REPO_ROOT / "datasets" / "pechea-s1-flood" / "v3"


def test_committed_v3_is_v2_without_the_pixels_of_cells_that_have_no_zone():
    from landcheck.grid import load_grid
    from landcheck.rasters import check_raster, mask_cells_without_zone

    v2, v3 = load_dataset(V2), load_dataset(V3)
    old, new = v2.layers[LAYER].meta, v3.layers[LAYER].meta
    # The same cells and texts. The raster, its provenance and the legend change.
    for field in ("title", "meaning", "limitations", "attribution", "observation_date"):
        assert getattr(new, field) == getattr(old, field)
    # The #76 legend, so the map colours the cells by coverage_status (Ceca's review of #107).
    assert [e.model_dump() for e in new.legend] == list(s1_cells.LEGEND)
    assert [c.legend_label for c in new.raster.classes] == [
        "Water mapped in the cell",
        "In the scene, no water mapped",
    ]
    assert "legend_marked" in new.provenance
    assert {
        k: (z.properties.coverage_status, z.properties.measurement)
        for k, (z, _) in v3.zones.items()
    } == {
        k: (z.properties.coverage_status, z.properties.measurement)
        for k, (z, _) in v2.zones.items()
    }
    features = json.loads((V3 / "layers" / f"{LAYER}.geojson").read_text(encoding="utf-8"))[
        "features"
    ]
    zone_cells = set(s1_raster._published_cells(features))
    grid = load_grid(new.grid_id)
    raster_v2 = (V2 / "rasters" / f"{LAYER}.tif").read_bytes()
    raster_v3 = (V3 / "rasters" / f"{LAYER}.tif").read_bytes()
    # v3's pixels are exactly v2's with the cells without a zone blanked.
    assert (pixels(raster_v3) == pixels(mask_cells_without_zone(raster_v2, grid, zone_cells))).all()
    meta = json.loads((V3 / "manifest.json").read_text(encoding="utf-8"))["layers"][0]["raster"]
    check_raster(raster_v3, meta, grid, zone_cells)
    # v2 broke the rule in 243 cells on the edges of the scene and the raster: 56 water pixels in
    # two of them, and pale "no water mapped" pixels in the rest (issue #105).
    with pytest.raises(ValueError, match="in 243 cells without a zone"):
        meta_v2 = json.loads((V2 / "manifest.json").read_text(encoding="utf-8"))["layers"][0]
        check_raster(raster_v2, meta_v2["raster"], grid, zone_cells)
    changed = pixels(raster_v2) != pixels(raster_v3)
    assert int((pixels(raster_v2)[changed] == s1_raster.WATER).sum()) == 56
    assert s1_raster._cells_of(raster_v3, new.grid_id) == s1_raster._published_cells(features)


def test_classes_name_the_legend_entries_by_coverage_status_or_legacy_label():
    marked = [
        {"label": "Water mapped in the cell", "color": "#0e7490", "coverage_status": "observed"},
        {"label": "No water", "color": "#64748b", "coverage_status": "not_observed"},
    ]
    legacy = [
        {"label": "Share of the cell mapped as water (%)", "color": "#0e7490"},
        {"label": "In the scene, no water mapped", "color": "#e5e7eb"},
    ]
    assert [c["legend_label"] for c in s1_raster.raster_classes(marked)] == [
        "Water mapped in the cell",
        "No water",
    ]
    assert [c["legend_label"] for c in s1_raster.raster_classes(legacy)] == [
        "Share of the cell mapped as water (%)",
        "In the scene, no water mapped",
    ]
    with pytest.raises(s1_raster.S1RasterError, match="no single entry for not_observed"):
        s1_raster.raster_classes(marked[:1])


def test_a_pre_76_legend_is_replaced_by_the_coverage_status_legend():
    legacy = [
        {"label": "Share of the cell mapped as water (%)", "color": "#0e7490"},
        {"label": "In the scene, no water mapped", "color": "#e5e7eb"},
    ]
    assert s1_raster.marked_legend(legacy) == list(s1_cells.LEGEND)
    marked = [dict(e) for e in s1_cells.LEGEND]
    assert s1_raster.marked_legend(marked) is marked
    with pytest.raises(s1_raster.S1RasterError, match="neither marked"):
        s1_raster.marked_legend([{"label": "Something else", "color": "#000000"}])


def test_a_fresh_layer_keeps_its_legend(source, tmp_path):
    out = build(source, tmp_path)
    meta = json.loads((out / "manifest.json").read_text(encoding="utf-8"))["layers"][0]
    assert meta["legend"] == list(s1_cells.LEGEND)
    assert "legend_marked" not in meta["provenance"]


# The committed October 2016 layer (#127): v2 is v1 plus the raster from the mask AlexFar10 shared
# on #86, with the #76 legend. The mask itself is not in the repo, so these tests check the raster
# against the published cells and the numbers v1 recorded from the mask.
LAYER_2016 = "flood_s1_pechea_20161014"
V1_2016 = REPO_ROOT / "datasets" / "pechea-s1-flood-2016" / "v1"
V2_2016 = REPO_ROOT / "datasets" / "pechea-s1-flood-2016" / "v2"


def test_committed_2016_v2_keeps_v1_cells_and_texts():
    v1, v2 = load_dataset(V1_2016), load_dataset(V2_2016)
    old, new = v1.layers[LAYER_2016].meta, v2.layers[LAYER_2016].meta
    assert v2.manifest.dataset_version == "v2"
    assert old.raster is None and new.raster is not None
    for field in ("title", "meaning", "limitations", "attribution", "observation_date"):
        assert getattr(new, field) == getattr(old, field)
    assert new.default_visible is False
    assert {
        k: (z.properties.coverage_status, z.properties.measurement)
        for k, (z, _) in v2.zones.items()
    } == {
        k: (z.properties.coverage_status, z.properties.measurement)
        for k, (z, _) in v1.zones.items()
    }
    assert len(v2.zones) == 15_119
    # The provenance v1 recorded stays, and the raster names the mask it came from.
    for key, value in old.provenance.items():
        assert new.provenance[key] == value
    assert new.provenance["raster_from_mask"]["mask_sha256"] == old.provenance["mask_sha256"]


def test_committed_2016_v2_has_the_coverage_status_legend():
    # v1 had the pre-#76 legend, so the map could not colour its cells (#127).
    old = load_dataset(V1_2016).layers[LAYER_2016].meta
    new = load_dataset(V2_2016).layers[LAYER_2016].meta
    assert all(e.coverage_status is None for e in old.legend)
    assert [e.model_dump() for e in new.legend] == list(s1_cells.LEGEND)
    assert [c.legend_label for c in new.raster.classes] == [
        "Water mapped in the cell",
        "In the scene, no water mapped",
    ]
    assert "legend_marked" in new.provenance


def test_committed_2016_v2_raster_gives_the_published_cells():
    from landcheck.grid import load_grid
    from landcheck.rasters import check_raster

    meta = json.loads((V2_2016 / "manifest.json").read_text(encoding="utf-8"))["layers"][0]
    features = json.loads((V2_2016 / "layers" / f"{LAYER_2016}.geojson").read_text("utf-8"))[
        "features"
    ]
    raster = (V2_2016 / "rasters" / f"{LAYER_2016}.tif").read_bytes()
    zone_cells = set(s1_raster._published_cells(features))
    assert s1_raster._cells_of(raster, meta["grid_id"]) == s1_raster._published_cells(features)
    # No classified pixel outside a cell with a zone (#105).
    check_raster(raster, meta["raster"], load_grid(meta["grid_id"]), zone_cells)


def test_committed_2016_v2_raster_holds_the_mask_water_inside_the_layer_cells():
    v1 = json.loads((V1_2016 / "manifest.json").read_text(encoding="utf-8"))["layers"][0]
    data = pixels((V2_2016 / "rasters" / f"{LAYER_2016}.tif").read_bytes())
    water = int((data == s1_raster.WATER).sum())
    nodata = int((data == 0).sum())
    # 26,336 water pixels (263.36 ha at 10 m). The mask has 263.59 ha: the other 23 pixels lie
    # in the 243 cells the layer leaves out under min_valid_share, which are nodata here, as are
    # all their pixels.
    assert water == 26_336
    assert round(water * 0.01, 2) <= v1["provenance"]["mask_water_ha"]
    assert v1["provenance"]["cells_below_min_valid_share"] == 243
    assert nodata > v1["provenance"]["mask_nodata_pixels"]
