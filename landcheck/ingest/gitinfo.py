"""The code commit every ingest records in its manifest.

One helper for all ingest commands. A working tree with changed or untracked files is recorded
as `<sha>-dirty`, so a manifest never names a commit that lacks the code that built the data.
"""

from __future__ import annotations

import subprocess


def git_commit(error: type[Exception] = RuntimeError) -> str:
    """HEAD commit, with `-dirty` added when tracked files changed or files are untracked.
    Ignored files do not count. Raises `error` when git cannot be read."""
    try:
        sha = subprocess.run(
            ["git", "rev-parse", "HEAD"], capture_output=True, text=True, check=True
        ).stdout.strip()
        dirty = subprocess.run(
            ["git", "status", "--porcelain"], capture_output=True, text=True, check=True
        ).stdout.strip()
    except (OSError, subprocess.CalledProcessError) as exc:
        raise error("cannot read the git commit, pass --code-commit") from exc
    return f"{sha}-dirty" if dirty else sha
