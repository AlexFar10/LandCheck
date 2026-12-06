"""Production entry point: binds 0.0.0.0:${PORT:-3000} (PRD Section 11.4)."""

import uvicorn

from landcheck.api.config import get_settings

# One process. The sign-in attempt limits (PRD 12.8) and the rate limits (12.12) are kept in
# memory, so a second worker would keep its own counts. Set explicitly, because uvicorn otherwise reads WEB_CONCURRENCY.
WORKERS = 1


def main() -> None:
    uvicorn.run("landcheck.api.main:app", host="0.0.0.0", port=get_settings().port, workers=WORKERS)


if __name__ == "__main__":
    main()
