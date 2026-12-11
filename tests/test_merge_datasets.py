"""Merging datasets into one version the API can serve (issue #65).

Uses the packaged pilot-pechea/v1 and a synthetic EGMS ground dataset. No real EGMS data.
"""

import json
import shutil
from datetime import datetime, timezone
from pathlib import Path

import pytest

from landcheck.api.config import REPO_ROOT
from landcheck.api.dataset import DatasetError, load_dataset
from landcheck.ingest import merge_datasets as md
from tests.test_ingest_egms_cells import POINTS, STEM_U, _rows, build, write_csv

PILOT_V1 = REPO_ROOT / "datasets" / "pilot-pechea" / "v1"
GROUND = "ground_egms_ortho_vertical_2020_2025"
WHEN = datetime(2026, 12, 2, tzinfo=timezone.utc)


@pytest.fixture
def ground(tmp_path) -> Path:
    raw = tmp_path / "raw"
    raw.mkdir()
    write_csv(raw / f"{STEM_U}.csv", _rows(POINTS))
    out = tmp_path / "datasets" / "galati-ground" / "v1"
    build([raw], out)
    return out


def test_merge_keeps_every_layer_and_the_api_loads_it(ground, tmp_path):
    out = tmp_path / "datasets" / "pilot-pechea" / "v2"
    ids = md.merge([PILOT_V1, ground], out, created_at=WHEN, code_commit="test")

    v1 = load_dataset(PILOT_V1)
    merged = load_dataset(out)
    assert ids == [*v1.layers, GROUND]
    assert merged.manifest.dataset_id == "pilot-pechea"
    assert merged.manifest.dataset_version == "v2"
    for layer_id, old in v1.layers.items():
        new = merged.layers[layer_id]
        assert new.meta.feature_count == old.meta.feature_count
        assert new.coverage_geometry == old.coverage_geometry
        assert merged.manifest.method_version_of(new.meta) == v1.manifest.method_version
        copied = new.meta.provenance["copied_from"]
        assert (copied["dataset_id"], copied["dataset_version"]) == ("pilot-pechea", "v1")
        assert len(copied["manifest_sha256"]) == 64
    ground_meta = merged.layers[GROUND].meta
    assert (
        merged.manifest.method_version_of(ground_meta)
        == load_dataset(ground).manifest.method_version
    )
    assert all(z.properties.dataset_version == "v2" for z, _ in merged.zones.values())
    assert (out / "cells" / f"{GROUND}.csv").read_bytes() == (
        ground / "cells" / f"{GROUND}.csv"
    ).read_bytes()


def test_inputs_are_not_changed(ground, tmp_path):
    before = (PILOT_V1 / "manifest.json").read_bytes()
    md.merge([PILOT_V1, ground], tmp_path / "x" / "v2", created_at=WHEN, code_commit="test")
    assert (PILOT_V1 / "manifest.json").read_bytes() == before
    assert json.loads((ground / "manifest.json").read_text())["dataset_version"] == "v1"


def test_existing_output_is_refused(ground, tmp_path):
    out = tmp_path / "x" / "v2"
    out.mkdir(parents=True)
    with pytest.raises(md.MergeError, match="already exists"):
        md.merge([PILOT_V1, ground], out)


def test_duplicate_layer_ids_are_refused(tmp_path):
    copy = tmp_path / "copy" / "v1"
    shutil.copytree(PILOT_V1, copy)
    with pytest.raises(md.MergeError, match="more than one input"):
        md.merge([PILOT_V1, copy], tmp_path / "x" / "v2")
    assert not (tmp_path / "x" / "v2").exists()


def test_a_replaced_layer_comes_from_the_last_input_that_has_it(ground, tmp_path):
    # v2 has the ground layer and its cells/ file. A later input has a newer copy of it.
    v2 = tmp_path / "datasets" / "pilot-pechea" / "v2"
    md.merge([PILOT_V1, ground], v2, created_at=WHEN, code_commit="test")
    out = tmp_path / "datasets" / "pilot-pechea" / "v3"
    ids = md.merge([v2, ground], out, created_at=WHEN, code_commit="test", replace=[GROUND])
    assert ids == [*load_dataset(PILOT_V1).layers, GROUND]
    copied = load_dataset(out).layers[GROUND].meta.provenance["copied_from"]
    assert (copied["dataset_id"], copied["dataset_version"]) == ("galati-ground", "v1")
    # One cells/ file, from the input the layer came from.
    assert (out / "cells" / f"{GROUND}.csv").read_bytes() == (
        ground / "cells" / f"{GROUND}.csv"
    ).read_bytes()


def test_only_the_replaced_layers_own_cells_file_is_left_out(ground, tmp_path):
    # The replaced copy's table is exactly cells/<layer_id>.csv. Another file that only starts
    # with the layer id is not that table, so it is not dropped with it.
    v2 = tmp_path / "datasets" / "pilot-pechea" / "v2"
    md.merge([PILOT_V1, ground], v2, created_at=WHEN, code_commit="test")
    (v2 / "cells" / f"{GROUND}.notes.csv").write_text("note\n")
    out = tmp_path / "datasets" / "pilot-pechea" / "v3"
    md.merge([v2, ground], out, created_at=WHEN, code_commit="test", replace=[GROUND])
    assert sorted(p.name for p in (out / "cells").iterdir()) == [
        f"{GROUND}.csv",
        f"{GROUND}.notes.csv",
    ]
    assert (out / "cells" / f"{GROUND}.csv").read_bytes() == (
        ground / "cells" / f"{GROUND}.csv"
    ).read_bytes()


def test_without_replace_the_same_layer_twice_is_still_refused(ground, tmp_path):
    v2 = tmp_path / "datasets" / "pilot-pechea" / "v2"
    md.merge([PILOT_V1, ground], v2, created_at=WHEN, code_commit="test")
    with pytest.raises(md.MergeError, match="more than one input"):
        md.merge([v2, ground], tmp_path / "x" / "v3")


def test_replacing_a_layer_only_one_input_has_stops_the_run(ground, tmp_path):
    with pytest.raises(md.MergeError, match="is in 1 input"):
        md.merge([PILOT_V1, ground], tmp_path / "x" / "v2", replace=[GROUND])
    with pytest.raises(md.MergeError, match="is in 0 input"):
        md.merge([PILOT_V1, ground], tmp_path / "x" / "v2", replace=["nope"])
    assert not (tmp_path / "x" / "v2").exists()


def test_a_copied_layer_keeps_where_it_was_copied_from_before(ground, tmp_path):
    v2 = tmp_path / "datasets" / "pilot-pechea" / "v2"
    md.merge([PILOT_V1, ground], v2, created_at=WHEN, code_commit="test")
    out = tmp_path / "datasets" / "pilot-pechea" / "v3"
    md.merge([v2, ground], out, created_at=WHEN, code_commit="test", replace=[GROUND])
    copied = load_dataset(out).layers["flood_emsr758_aoi03_del_v1"].meta.provenance["copied_from"]
    assert (copied["dataset_id"], copied["dataset_version"]) == ("pilot-pechea", "v2")
    earlier = copied["copied_from"]
    assert (earlier["dataset_id"], earlier["dataset_version"]) == ("pilot-pechea", "v1")
    assert "copied_from" not in earlier


def test_a_broken_input_stops_the_run(ground, tmp_path):
    bad = tmp_path / "bad" / "v1"
    shutil.copytree(ground, bad)
    layer = bad / "layers" / f"{GROUND}.geojson"
    layer.write_bytes(layer.read_bytes().replace(b"-3.0", b"-4.0"))  # checksum no longer matches
    with pytest.raises(DatasetError):
        md.merge([PILOT_V1, bad], tmp_path / "x" / "v2")
    assert not (tmp_path / "x" / "v2").exists()


PILOT_V2 = REPO_ROOT / "datasets" / "pilot-pechea" / "v2"
PILOT_V3 = REPO_ROOT / "datasets" / "pilot-pechea" / "v3"
PILOT_V4 = REPO_ROOT / "datasets" / "pilot-pechea" / "v4"
PILOT_V5 = REPO_ROOT / "datasets" / "pilot-pechea" / "v5"
ANAR_V1 = REPO_ROOT / "datasets" / "pechea-anar-flood" / "v1"
ANAR = "flood_anar_hazard_1pct_cycle2"
S1_2024_V3 = REPO_ROOT / "datasets" / "pechea-s1-flood" / "v3"
S1_2016_V1 = REPO_ROOT / "datasets" / "pechea-s1-flood-2016" / "v1"
S1_2016_V2 = REPO_ROOT / "datasets" / "pechea-s1-flood-2016" / "v2"
LANDUSE_V1 = REPO_ROOT / "datasets" / "pechea-landuse" / "v1"
S1_2024 = "flood_s1_pechea_20240914"
S1_2016 = "flood_s1_pechea_20161014"
LANDUSE = tuple(f"landuse_ndvi_summer_{year}_v1" for year in range(2018, 2026))
PILOT_V3_LAYERS = {
    "flood_emsr758_aoi03_fep_v1",
    "flood_emsr758_aoi03_del_v1",
    "flood_emsr758_aoi03_monit01_v1",
    GROUND,
    S1_2024,
    S1_2016,
    *LANDUSE,
}


def _manifest(root: Path) -> dict:
    return json.loads((root / "manifest.json").read_text(encoding="utf-8"))


def _sha256(path: Path) -> str:
    import hashlib

    return hashlib.sha256(path.read_bytes()).hexdigest()


def test_the_dataset_the_container_serves_loads_and_lists_all_layers():
    # The Dockerfile's LANDCHECK_DATASET_DIR is what the demo shows, so it must exist, load and
    # list every layer on /api/v1/layers. Issue #37: pilot-pechea/v5, 15 layers.
    from fastapi.testclient import TestClient

    from landcheck.api.config import Settings
    from landcheck.api.main import create_app

    line = next(
        line
        for line in (REPO_ROOT / "Dockerfile").read_text(encoding="utf-8").splitlines()
        if line.startswith("ENV LANDCHECK_DATASET_DIR=")
    )
    path = REPO_ROOT / line.split("=", 1)[1].strip().removeprefix("/app/")
    assert path == PILOT_V5
    client = TestClient(create_app(Settings(dataset_dir=path, cors_origins="")))
    response = client.get("/api/v1/layers")
    assert response.status_code == 200
    layers = response.json()["layers"]
    assert {layer["id"] for layer in layers} == PILOT_V3_LAYERS | {ANAR}
    assert len(layers) == 15
    assert not any(layer["sample"] for layer in layers)


@pytest.mark.parametrize(
    ("pilot", "sources"),
    [
        # Issue #88: v3 = pilot-pechea/v2 + pechea-s1-flood/v3 + pechea-s1-flood-2016/v1 +
        # pechea-landuse/v1, merged with --replace flood_s1_pechea_20240914.
        (PILOT_V3, (PILOT_V2, S1_2024_V3, S1_2016_V1, LANDUSE_V1)),
        # Issue #127: v4 is the same merge with pechea-s1-flood-2016/v2, which adds the raster.
        (PILOT_V4, (PILOT_V2, S1_2024_V3, S1_2016_V2, LANDUSE_V1)),
    ],
    ids=["v3", "v4"],
)
def test_pilot_copies_every_layer_and_records_where_it_came_from(pilot, sources):
    dataset = load_dataset(pilot)
    assert not dataset.manifest.sample
    assert dataset.manifest.dataset_version == pilot.name
    assert set(dataset.layers) == PILOT_V3_LAYERS
    v3 = {layer["layer_id"]: layer for layer in _manifest(pilot)["layers"]}
    checked = set()
    for source in sources:
        source_manifest = _manifest(source)
        for layer in source_manifest["layers"]:
            if source == PILOT_V2 and layer["layer_id"] == S1_2024:
                continue  # replaced by the copy in pechea-s1-flood/v3
            checked.add(layer["layer_id"])
            copied = v3[layer["layer_id"]]
            expected = {
                "dataset_id": source_manifest["dataset_id"],
                "dataset_version": source_manifest["dataset_version"],
                "manifest_sha256": _sha256(source / "manifest.json"),
            }
            if "copied_from" in layer["provenance"]:  # an earlier copy stays in the record (#102)
                expected["copied_from"] = layer["provenance"]["copied_from"]
            assert copied["provenance"]["copied_from"] == expected
            # Everything but the copy record and the checksum of the rewritten file is unchanged.
            provenance = {k: v for k, v in copied["provenance"].items() if k != "copied_from"}
            original = {k: v for k, v in layer["provenance"].items() if k != "copied_from"}
            assert provenance == original
            same = {k: v for k, v in copied.items() if k not in ("provenance", "output_sha256")}
            assert same == {k: v for k, v in layer.items() if k not in ("provenance", "output_sha256")}
    assert checked == PILOT_V3_LAYERS


def test_pilot_v3_has_the_sentinel1_raster_and_legend_of_pechea_s1_flood_v3():
    # The map and the PDF draw the 10 m raster (#97, #100). v2 of the pilot had none.
    layer = next(x for x in _manifest(PILOT_V3)["layers"] if x["layer_id"] == S1_2024)
    raster = PILOT_V3 / "rasters" / f"{S1_2024}.tif"
    assert raster.read_bytes() == (S1_2024_V3 / "rasters" / raster.name).read_bytes()
    assert layer["raster"]["sha256"] == _sha256(raster)
    assert [entry["coverage_status"] for entry in layer["legend"]] == ["observed", "not_observed"]


@pytest.mark.parametrize("pilot", [PILOT_V3, PILOT_V4, PILOT_V5], ids=["v3", "v4", "v5"])
def test_pilot_shows_only_the_delineation_layer_at_start(pilot):
    # The demo script (docs/DEMO_WALKTHROUGH.md) opens on the 15 Sep 2024 delineation only.
    visible = [layer["title"] for layer in _manifest(pilot)["layers"] if layer["default_visible"]]
    assert visible == ["Flood extent, delineation (15 Sep 2024)"]


@pytest.mark.parametrize("pilot", [PILOT_V3, PILOT_V4, PILOT_V5], ids=["v3", "v4", "v5"])
def test_pilot_vegetation_layers_keep_their_own_wording(pilot):
    # Summer vegetation, not land use, not risk (#81, AGENTS.md rule 3).
    for layer in _manifest(pilot)["layers"]:
        if layer["layer_id"] not in LANDUSE:
            continue
        assert layer["hazard_type"] == "land_use"
        assert layer["title"].startswith("Summer vegetation (NDVI), ")
        assert all("in summer" in entry["label"] for entry in layer["legend"])
        limitations = " ".join(layer["limitations"])
        assert "not a land-use or crop type" in limitations
        assert "Not a hazard or risk level." in layer["limitations"]


@pytest.mark.parametrize("pilot", [PILOT_V3, PILOT_V4, PILOT_V5], ids=["v3", "v4", "v5"])
def test_pilot_layers_record_the_thresholds_they_were_built_with(pilot):
    # Version note in the #67 review: each layer keeps the config/thresholds.yaml version it was
    # built with. Sentinel-1 2024 "0.2" (#69) and 2016 "0.4" (#86), land use "0.3" (#81), ground
    # "0.4" (#78). The CEMS layers use no thresholds.
    expected = {GROUND: "0.4", S1_2024: "0.2", S1_2016: "0.4", **dict.fromkeys(LANDUSE, "0.3")}
    for layer in _manifest(pilot)["layers"]:
        assert layer["provenance"].get("thresholds_version") == expected.get(layer["layer_id"])


def _features(root: Path, layer_id: str) -> list[dict]:
    """A layer's features without dataset_version, the one property a merge rewrites."""
    features = json.loads((root / "layers" / f"{layer_id}.geojson").read_text(encoding="utf-8"))
    return [
        {**f, "properties": {k: v for k, v in f["properties"].items() if k != "dataset_version"}}
        for f in features["features"]
    ]


def test_pilot_v4_is_v3_with_the_2016_raster_and_legend():
    # Issue #127: only the October 2016 layer changes, and only by its raster, its legend and the
    # provenance that records them. Its cells, and every other layer, stay as in v3.
    v3 = {layer["layer_id"]: layer for layer in _manifest(PILOT_V3)["layers"]}
    v4 = {layer["layer_id"]: layer for layer in _manifest(PILOT_V4)["layers"]}
    assert list(v4) == list(v3)  # the same order on /api/v1/layers and in the sources dialog
    for layer_id, old in v3.items():
        new = v4[layer_id]
        changed = {k for k in old.keys() | new.keys() if old.get(k) != new.get(k)}
        expected = {"output_sha256"}
        if layer_id == S1_2016:
            expected |= {"raster", "legend", "provenance"}
        assert changed == expected, layer_id
        assert _features(PILOT_V4, layer_id) == _features(PILOT_V3, layer_id), layer_id
    assert (PILOT_V4 / "coverage.geojson").read_bytes() == (
        PILOT_V3 / "coverage.geojson"
    ).read_bytes()
    for side in ("cells", "rasters"):
        for path in (PILOT_V3 / side).iterdir():
            assert (PILOT_V4 / side / path.name).read_bytes() == path.read_bytes()


def test_pilot_v4_has_the_2016_raster_and_legend_of_pechea_s1_flood_2016_v2():
    # The map and the PDF draw both Sentinel-1 layers from their 10 m pixels (#97, #100, #127).
    layers = {x["layer_id"]: x for x in _manifest(PILOT_V4)["layers"]}
    for layer_id, source in ((S1_2024, S1_2024_V3), (S1_2016, S1_2016_V2)):
        raster = PILOT_V4 / "rasters" / f"{layer_id}.tif"
        assert raster.read_bytes() == (source / "rasters" / raster.name).read_bytes()
        assert layers[layer_id]["raster"]["sha256"] == _sha256(raster)
        assert layers[layer_id]["raster"]["resolution_m"] == 10.0
        statuses = [entry["coverage_status"] for entry in layers[layer_id]["legend"]]
        assert statuses == ["observed", "not_observed"]
    assert sorted(p.name for p in (PILOT_V4 / "rasters").iterdir()) == [
        f"{S1_2016}.tif",
        f"{S1_2024}.tif",
    ]


def test_layers_endpoint_on_pilot_v2_lists_ground_and_sentinel1():
    # Issue #65: the ground layer reaches the app, next to the CEMS layers and the Sentinel-1 layer (#69).
    from fastapi.testclient import TestClient

    from landcheck.api.config import Settings
    from landcheck.api.main import create_app

    client = TestClient(create_app(Settings(dataset_dir=PILOT_V2, cors_origins="")))
    response = client.get("/api/v1/layers")
    assert response.status_code == 200
    ids = {layer["id"] for layer in response.json()["layers"]}
    # v2 is exactly the three CEMS layers, the ground layer and the Sentinel-1 layer. Land use
    # (pechea-landuse/v1) goes into a later version, not v2.
    assert ids == set(load_dataset(PILOT_V1).layers) | {GROUND, "flood_s1_pechea_20240914"}
    assert len(ids) == 5


def test_pilot_v2_ground_layer_records_the_thresholds_it_was_built_with():
    # The ground layer was built with config/thresholds.yaml version "0.4" (#78). "0.3" names a
    # different file (#81), so the recorded version must stay "0.4" for traceability.
    manifest = json.loads(
        (REPO_ROOT / "datasets" / "pilot-pechea" / "v2" / "manifest.json").read_text(
            encoding="utf-8"
        )
    )
    ground = next(layer for layer in manifest["layers"] if layer["layer_id"] == GROUND)
    assert ground["provenance"]["thresholds_version"] == "0.4"
    assert ground["feature_count"] == 2289
    assert ground["provenance"]["pid_check"]["mean_velocity_mm_yr"] == -17.4


def test_pilot_v5_is_v4_plus_the_anar_flood_hazard_layer():
    # Issue #37: v5 = pilot-pechea/v4 + pechea-anar-flood/v1. Every v4 layer, its coverage, cells/
    # and rasters stay as they were, except dataset_version and the copy record.
    v4 = {layer["layer_id"]: layer for layer in _manifest(PILOT_V4)["layers"]}
    v5 = {layer["layer_id"]: layer for layer in _manifest(PILOT_V5)["layers"]}
    assert list(v5) == [*v4, ANAR]  # the new layer goes last on /api/v1/layers
    for layer_id, old in v4.items():
        new = v5[layer_id]
        changed = {k for k in old.keys() | new.keys() if old.get(k) != new.get(k)}
        assert changed == {"output_sha256", "provenance"}, layer_id
        provenance = {k: v for k, v in new["provenance"].items() if k != "copied_from"}
        assert provenance == {k: v for k, v in old["provenance"].items() if k != "copied_from"}
        assert new["provenance"]["copied_from"]["dataset_version"] == "v4"
        assert _features(PILOT_V5, layer_id) == _features(PILOT_V4, layer_id), layer_id
    for side in ("cells", "rasters"):
        for path in (PILOT_V4 / side).iterdir():
            assert (PILOT_V5 / side / path.name).read_bytes() == path.read_bytes()
    assert (PILOT_V5 / "layers" / f"{ANAR}.geojson").read_bytes().count(b"dataset_version") > 0
    assert _manifest(PILOT_V5)["dataset_version"] == "v5"


def test_pilot_v5_anar_layer_is_the_official_hazard_zone_with_both_credit_lines():
    layer = next(x for x in _manifest(PILOT_V5)["layers"] if x["layer_id"] == ANAR)
    source = _manifest(ANAR_V1)["layers"][0]
    assert layer["provenance"]["copied_from"]["dataset_id"] == "pechea-anar-flood"
    assert layer["provenance"]["copied_from"]["manifest_sha256"] == _sha256(ANAR_V1 / "manifest.json")
    assert layer["hazard_type"] == "flood_hazard_zone"
    assert layer["default_visible"] is False  # the demo still opens on the CEMS delineation
    assert layer["source_package_sha256"] == source["source_package_sha256"]
    assert "licențiat sub CC BY 4.0" in layer["attribution"]
    assert "http://www.rowater.ro/default.aspx" in layer["attribution"]
    zones = json.loads((PILOT_V5 / "layers" / f"{ANAR}.geojson").read_text(encoding="utf-8"))
    statuses = {f["properties"]["coverage_status"] for f in zones["features"]}
    # The geodatabase gives no modelled area, so nothing outside a polygon is "not observed".
    assert statuses == {"observed"}
    assert {f["properties"]["measurement"] for f in zones["features"]} == {None}
