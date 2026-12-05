"""Legend entries with an optional coverage_status (docs/LAYER_FORMAT.md, "Legend")."""

import json
import shutil

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from landcheck.api.config import SAMPLE_DATASET_DIR, Settings
from landcheck.api.main import create_app
from landcheck.api.models import LayerMeta, LegendEntry

WATER = {"label": "Water mapped in the cell", "color": "#0e7490", "coverage_status": "observed"}
NO_WATER = {"label": "In the scene, no water mapped", "color": "#64748b", "coverage_status": "not_observed"}
CLASS = {"label": "Mapped as flooded", "color": "#1d4ed8"}


def meta(legend: list[dict]) -> dict:
    return {
        "layer_id": "test_layer",
        "title": "TEST DATA",
        "hazard_type": "flood_history",
        "default_visible": False,
        "observation_date": "2024-09-14",
        "sensor": None,
        "source_name": "Test source",
        "source_url": "https://example.org/source",
        "attribution": "Test",
        "meaning": "Test layer.",
        "limitations": ["Test data."],
        "legend": legend,
        "feature_count": 0,
        "output_sha256": "0" * 64,
    }


def test_a_class_entry_keeps_its_label_and_color_shape():
    assert LegendEntry(**CLASS).model_dump() == CLASS
    assert json.loads(LegendEntry(**CLASS).model_dump_json()) == CLASS


def test_a_status_entry_keeps_its_status():
    assert LegendEntry(**WATER).model_dump() == WATER


def test_a_legend_can_mix_classes_and_statuses():
    layer = LayerMeta.model_validate(meta([CLASS, WATER, NO_WATER]))
    assert [entry.coverage_status for entry in layer.legend] == [None, "observed", "not_observed"]


@pytest.mark.parametrize("status", ["no_coverage", "not_assessed", "safe", ""])
def test_only_stored_statuses_are_allowed(status):
    with pytest.raises(ValidationError):
        LegendEntry(label="x", color="#000000", coverage_status=status)


def test_two_entries_for_one_status_are_refused():
    with pytest.raises(ValidationError, match="at most one entry per coverage_status"):
        LayerMeta.model_validate(meta([WATER, {**WATER, "label": "Other", "color": "#123456"}]))


def test_the_api_serves_coverage_status_only_where_it_is_set(tmp_path):
    root = tmp_path / "sample"
    shutil.copytree(SAMPLE_DATASET_DIR, root)
    manifest_path = root / "manifest.json"
    manifest = json.loads(manifest_path.read_text("utf-8"))
    manifest["layers"][0]["legend"] = [CLASS, WATER, NO_WATER]
    manifest_path.write_text(json.dumps(manifest), "utf-8")

    client = TestClient(create_app(Settings(_env_file=None, dataset_dir=root, cors_origins="")))
    response = client.get("/api/v1/layers")
    assert response.status_code == 200
    assert response.json()["layers"][0]["legend"] == [CLASS, WATER, NO_WATER]
