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


def test_the_dataset_the_container_serves_loads():
    # The Dockerfile's LANDCHECK_DATASET_DIR is what the demo shows, so it must exist and load.
    line = next(
        line
        for line in (REPO_ROOT / "Dockerfile").read_text(encoding="utf-8").splitlines()
        if line.startswith("ENV LANDCHECK_DATASET_DIR=")
    )
    path = line.split("=", 1)[1].strip().removeprefix("/app/")
    dataset = load_dataset(REPO_ROOT / path)
    assert not dataset.manifest.sample


def test_layers_endpoint_on_pilot_v2_lists_ground_and_sentinel1():
    # Issue #65: the ground layer reaches the app, next to the CEMS layers and the Sentinel-1 layer (#69).
    from fastapi.testclient import TestClient

    from landcheck.api.config import Settings
    from landcheck.api.main import create_app

    v2 = REPO_ROOT / "datasets" / "pilot-pechea" / "v2"
    client = TestClient(create_app(Settings(dataset_dir=v2, cors_origins="")))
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
