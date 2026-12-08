# The CI and web stages write lint and test results to the Coolify build log.
FROM python:3.12-slim AS ci
WORKDIR /app
# rasterio needs libexpat at import time; the slim image does not ship it.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libexpat1 \
    && rm -rf /var/lib/apt/lists/*
COPY pyproject.toml ./
COPY landcheck ./landcheck
COPY config ./config
COPY tests ./tests
COPY Dockerfile ./
# tests/test_raster_render.py checks the raster tiles' faint share against the map's opacities.
COPY web/src/legendStyle.ts ./web/src/legendStyle.ts
COPY datasets ./datasets
RUN pip install --no-cache-dir -e ".[dev,ingest,landuse]" "ruff==0.8.4"
RUN set -e; \
    echo "===== CI: lint ====="; \
    ruff check --no-cache --select E9,F .; \
    echo "===== CI: tests ====="; \
    python -m pytest -q -p no:cacheprovider; \
    echo "===== CI: passed ====="; \
    touch /tmp/ci-passed

FROM node:24-slim AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN set -e; \
    echo "===== CI: web lint ====="; \
    npm run lint; \
    echo "===== CI: web tests ====="; \
    npm test; \
    echo "===== CI: web build ====="; \
    npm run build; \
    echo "===== CI: web passed ====="

# Copying the CI marker makes a passing CI stage a dependency of the runtime image.
FROM python:3.12-slim AS app
WORKDIR /app
# The API imports rasterio to draw full-resolution rasters (#96). It needs libexpat at import
# time, and the slim image does not ship it.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libexpat1 \
    && rm -rf /var/lib/apt/lists/*
COPY --from=ci /tmp/ci-passed /tmp/ci-passed
COPY pyproject.toml ./
COPY landcheck ./landcheck
COPY config ./config
RUN pip install --no-cache-dir -e ".[api]" && useradd --create-home app \
    && mkdir -p /data && chown app:app /data
# The accounts file (LANDCHECK_ACCOUNTS_DB=/data/accounts.sqlite3) lives here. Mount a volume on
# /data so accounts survive redeploys. A new volume takes this folder's owner, so the app can write.
COPY datasets ./datasets
COPY --from=web /web/dist ./web/dist
USER app
ENV PORT=3000
# The image serves the packaged pilot dataset, never the sample fixture.
ENV LANDCHECK_DATASET_DIR=/app/datasets/pilot-pechea/v5
EXPOSE 3000
# The API loads the whole dataset before it answers. Ceca measured 3.9 s for the eight land use
# years on a laptop (#84). 30 s leaves a margin for larger datasets on the server.
HEALTHCHECK --interval=15s --timeout=3s --start-period=30s --retries=5 \
  CMD ["python", "-c", "import os, urllib.request as r; r.urlopen('http://127.0.0.1:' + os.environ.get('PORT', '3000') + '/health', timeout=2)"]
CMD ["python", "-m", "landcheck.api"]
