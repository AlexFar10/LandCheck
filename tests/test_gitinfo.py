import shutil
import subprocess
from pathlib import Path

import pytest

from landcheck.ingest import gitinfo


def _git(path, *args):
    subprocess.run(
        ["git", "-c", "user.name=t", "-c", "user.email=t@example.org", *args],
        cwd=path, check=True, capture_output=True,
    )  # fmt: skip


@pytest.fixture
def repo(tmp_path, monkeypatch):
    # The image build runs these tests in a slim image, which has no git.
    if shutil.which("git") is None:
        pytest.skip("git is not installed")
    _git(tmp_path, "init", "-q")
    (tmp_path / "a.txt").write_text("a")
    _git(tmp_path, "add", "a.txt")
    _git(tmp_path, "commit", "-q", "-m", "first")
    monkeypatch.chdir(tmp_path)
    return tmp_path


def test_clean_tree_gives_the_plain_sha(repo):
    sha = gitinfo.git_commit()
    assert len(sha) == 40 and not sha.endswith("-dirty")


def test_changed_tracked_file_is_dirty(repo):
    (repo / "a.txt").write_text("changed")
    assert gitinfo.git_commit().endswith("-dirty")


def test_untracked_file_is_dirty(repo):
    (repo / "new_module.py").write_text("x = 1")
    assert gitinfo.git_commit().endswith("-dirty")


def test_unreadable_git_raises_the_given_error(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("GIT_CEILING_DIRECTORIES", str(tmp_path.parent))
    with pytest.raises(ValueError, match="--code-commit"):
        gitinfo.git_commit(ValueError)


def test_no_ingest_reads_the_commit_on_its_own():
    """The county ingests and the two older ones that shared the same code use the helper."""
    folder = Path(gitinfo.__file__).parent
    users = [f.name for f in sorted(folder.glob("*.py")) if "shared_git_commit" in f.read_text(encoding="utf-8")]
    assert {"cems.py", "egms_cells.py"} <= set(users)
    for name in users:
        assert "rev-parse" not in (folder / name).read_text(encoding="utf-8"), name
