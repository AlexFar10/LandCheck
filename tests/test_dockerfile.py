"""Checks on the container's health check (#84 review)."""

import re
from pathlib import Path

DOCKERFILE = Path(__file__).resolve().parents[1] / "Dockerfile"


def test_health_check_gives_the_dataset_time_to_load():
    # The API loads the whole dataset before /health answers. A start period that is too short
    # marks a slow but healthy start as failed.
    text = DOCKERFILE.read_text(encoding="utf-8")
    match = re.search(r"^HEALTHCHECK .*--start-period=(\d+)s", text, re.MULTILINE)
    assert match, "the Dockerfile has a HEALTHCHECK with a start period"
    assert int(match.group(1)) >= 30
