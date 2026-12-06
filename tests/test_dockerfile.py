"""Checks on the container (#84 review, #96)."""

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


def stages(text: str) -> dict[str, str]:
    """Each build stage's instructions, by stage name."""
    parts = re.split(r"^FROM \S+ AS (\w+)\s*$", text, flags=re.MULTILINE)
    return dict(zip(parts[1::2], parts[2::2]))


def test_the_runtime_image_has_the_library_rasterio_needs():
    # The api extra installs rasterio, whose wheel needs the system libexpat. Without it the
    # API fails at import and the container never answers /health (#96, CI on #97).
    text = DOCKERFILE.read_text(encoding="utf-8")
    app = stages(text)["app"]
    assert re.search(r'pip install .*"\.\[api\]"', app)
    assert "libexpat1" in app


def test_the_ci_stage_has_every_web_file_the_python_tests_read():
    # The ci stage runs pytest without the web app. A Python test that reads a web file needs
    # that file copied, or CI fails only in the container (CI on #100).
    root = DOCKERFILE.parent
    read = set()
    for test in (root / "tests").glob("test_*.py"):
        read |= set(re.findall(r'"web" / "src" / "([\w.]+)"', test.read_text(encoding="utf-8")))
    assert read, "some Python test reads a web file"
    ci = stages(DOCKERFILE.read_text(encoding="utf-8"))["ci"]
    for name in sorted(read):
        assert f"COPY web/src/{name} ./web/src/{name}" in ci, name
