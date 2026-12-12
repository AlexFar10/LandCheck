"""FastAPI app (PRD Section 12).

Dev:  uvicorn landcheck.api.main:app --reload --host 127.0.0.1 --port 3000
Prod: python -m landcheck.api   (binds 0.0.0.0:${PORT:-3000})
"""

import logging
import math
import os
import re
import subprocess
from collections.abc import Callable
from importlib.metadata import version as package_version
from typing import TYPE_CHECKING, Annotated, Any
from urllib.parse import quote

from fastapi import Depends, FastAPI, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from shapely.geometry import Point
from starlette.concurrency import run_in_threadpool

from landcheck.api.config import REPO_ROOT, Settings, get_settings
from landcheck.api.dataset import BBox, Dataset, DatasetError, load_dataset
from landcheck.api.errors import ApiError, install_error_handlers
from landcheck.api.geocode import Geocoder, GeocoderUnavailable, OpenCageGeocoder, Place
from landcheck.api.limits import GEOCODE, RASTER_IMAGE, RASTER_TILES, Limiter, rate_limited
from landcheck.api.models import (
    GeocodeResult,
    Health,
    Layer,
    LayersResponse,
    RasterSource,
    RasterSourceClass,
    SummaryResponse,
    TileSource,
)
from landcheck.api.raster_render import RasterRenderer, RenderError
from landcheck.api.seo import install_seo
from landcheck.api.summary import SummaryError, build_summary
from landcheck.api.tiles import MAX_ZOOM, MIN_ZOOM, TileCache, TileError, check_tile

if TYPE_CHECKING:
    from landcheck.api.auth import GoogleClient

log = logging.getLogger(__name__)

BBOX_MESSAGE = "bbox must be west,south,east,north in WGS84."
# Manifest layer fields that GET /api/v1/layers serves as they are (PRD 12.4).
SERVED_LAYER_FIELDS = {
    "title",
    "hazard_type",
    "default_visible",
    "observation_date",
    "sensor",
    "source_name",
    "attribution",
    "meaning",
    "limitations",
    "legend",
    "grid_id",
}
WEB_DIST = REPO_ROOT / "web" / "dist"
# Responses from 1 KB up are gzipped when the client accepts it. Level 4 shrinks one land use
# layer (10.7 MB of JSON) to 0.49 MB in about 60 ms; level 9 saves 0.04 MB more and takes twice
# as long (issue #82).
GZIP_MINIMUM_BYTES = 1000
GZIP_LEVEL = 4
TILE_URL = "/api/v1/tiles/{layer_id}/{{z}}/{{x}}/{{y}}.mvt"
TILE_MEDIA_TYPE = "application/vnd.mapbox-vector-tile"
# Tiles change only with a new deployment, which a browser picks up within this time.
TILE_CACHE_CONTROL = "private, max-age=300"
_TILE_NUMBER = re.compile(r"[0-9]{1,8}")
# Address search (issue #70). Longer input is refused rather than sent to the geocoder.
ADDRESS_MIN_CHARS = 3
ADDRESS_MAX_CHARS = 200
ADDRESS_MESSAGE = (
    f'Send a JSON object {{"q": address}} with {ADDRESS_MIN_CHARS} to '
    f"{ADDRESS_MAX_CHARS} characters."
)
RASTER_URL = "/api/v1/layers/{layer_id}/raster.png"
RASTER_TILE_URL = "/api/v1/tiles/{layer_id}/{{z}}/{{x}}/{{y}}.png"
# A raster image changes only with a new deployment, like a tile.
RASTER_CACHE_CONTROL = TILE_CACHE_CONTROL
_SIZE = re.compile(r"[0-9]{1,5}")
# Every code RasterRenderer raises. Any other error reaches the 500 handler (INTERNAL_ERROR).
_RENDER_STATUS = {
    "LAYER_NOT_FOUND": 404,
    "NO_RASTER": 404,
    "INVALID_BBOX": 400,
    "INVALID_SIZE": 400,
    "INVALID_OPACITY": 400,
    "RENDER_BUSY": 503,
}


def git_commit() -> str:
    """Use the configured or deployed commit, then fall back to the checkout's HEAD."""
    for name in ("GIT_COMMIT", "SOURCE_COMMIT"):
        if commit := os.environ.get(name, "").strip():
            return commit
    try:
        out = subprocess.run(
            ["git", "rev-parse", "HEAD"],
            cwd=REPO_ROOT,
            capture_output=True,
            text=True,
            timeout=2,
            check=True,
        )
    except (OSError, subprocess.SubprocessError):
        return "unknown"
    return out.stdout.strip() or "unknown"


def parse_bbox(raw: str | None) -> BBox:
    details = {"bbox": raw[:200] if raw is not None else None}
    parts = (raw or "").split(",")
    try:
        west, south, east, north = (float(p) for p in parts)
    except ValueError:
        raise ApiError(400, "INVALID_BBOX", BBOX_MESSAGE, details) from None
    values = (west, south, east, north)
    if not (
        all(math.isfinite(v) for v in values)
        and -180 <= west < east <= 180
        and -90 <= south < north <= 90
    ):
        raise ApiError(400, "INVALID_BBOX", BBOX_MESSAGE, details)
    return values


class DropQueryStrings(logging.Filter):
    """Removes the query string from uvicorn's access log lines.

    The bbox of GET /api/v1/zones is the location of a clicked or searched place, which can be
    turned back into an address, so it is not logged either (issue #70, PRD privacy requirement).
    uvicorn logs (client, method, path with query, HTTP version, status).
    """

    def filter(self, record: logging.LogRecord) -> bool:
        args = record.args
        if isinstance(args, tuple) and len(args) == 5 and isinstance(args[2], str):
            record.args = (args[0], args[1], args[2].split("?", 1)[0], args[3], args[4])
        return True


ACCESS_LOG_FILTER = DropQueryStrings()


async def read_address(request: Request) -> str:
    """The trimmed address from a {"q": "..."} body, or 400 without repeating the input."""
    try:
        body = await request.json()
    except ValueError:
        body = None
    query = body.get("q") if isinstance(body, dict) and set(body) == {"q"} else None
    if isinstance(query, str):
        query = query.strip()
        if ADDRESS_MIN_CHARS <= len(query) <= ADDRESS_MAX_CHARS:
            return query
    raise ApiError(400, "INVALID_ADDRESS", ADDRESS_MESSAGE)


def sign_in_dependency(
    app: FastAPI, settings: Settings, google: "GoogleClient | None"
) -> Callable[[Request], object]:
    """The dependency every /api/v1 route uses. Sign-in and its libraries (bcrypt, PyJWT,
    itsdangerous) are only imported with LANDCHECK_AUTH=on, so the demo path runs without them."""
    if settings.auth == "off":

        def no_sign_in(request: Request) -> None:
            return None

        return no_sign_in
    from landcheck.api.auth import install_auth

    return install_auth(app, settings, google)


def create_app(
    settings: Settings | None = None,
    google: "GoogleClient | None" = None,
    geocoder: Geocoder | None = None,
) -> FastAPI:
    """`google` and `geocoder` replace the calls to Google and OpenCage in tests."""
    settings = settings or get_settings()
    access_log = logging.getLogger("uvicorn.access")
    if ACCESS_LOG_FILTER not in access_log.filters:
        access_log.addFilter(ACCESS_LOG_FILTER)
    if geocoder is None:
        opencage = OpenCageGeocoder(settings.geocoder_key.get_secret_value())
        if not opencage.configured:
            log.warning("Address search is off: LANDCHECK_GEOCODER_KEY is not set.")
        geocoder = opencage
    dataset_dir = settings.resolved_dataset_dir
    # Loaded once at startup. A broken dataset is logged and reported as 503, never hidden.
    dataset: Dataset | None
    try:
        dataset = load_dataset(dataset_dir)
    except DatasetError:
        log.exception("Dataset unavailable: %s", dataset_dir)
        dataset = None
    else:
        if dataset.manifest.sample:
            log.warning("Serving SAMPLE fixture data from %s. Not real results.", dataset_dir)

    # The figures behind the Overview and section pages (PRD 12.14), counted once. A dataset that
    # cannot be summarised still serves the map; only the summary route reports the problem.
    summary: SummaryResponse | None = None
    if dataset is not None:
        try:
            summary = build_summary(dataset)
        except SummaryError:
            log.exception("Summary unavailable for %s", dataset_dir)

    tiles = TileCache()
    rasters = RasterRenderer(dataset_dir, dataset) if dataset is not None else None
    commit = git_commit()
    app_version = package_version("landcheck")

    app = FastAPI(title="Land Check API", version=app_version)
    install_error_handlers(app)
    app.add_middleware(GZipMiddleware, minimum_size=GZIP_MINIMUM_BYTES, compresslevel=GZIP_LEVEL)
    # With LANDCHECK_AUTH=on, every /api/v1 route needs a session (PRD 12.8). /health stays
    # public. With "off" the dependency does nothing.
    signed_in = [Depends(sign_in_dependency(app, settings, google))]
    # Limits for the costly routes (PRD 12.12). They run after sign-in, so a request without a
    # session gets 401 and takes no slot.
    limiter = app.state.limiter = Limiter()
    if settings.cors_origin_list:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origin_list,
            # POST only for address search, whose address must stay out of the URL (#70).
            allow_methods=["GET", "POST"],
            allow_headers=["Content-Type"],
        )

    def require_dataset() -> Dataset:
        if dataset is None:
            raise ApiError(503, "DATASET_UNAVAILABLE", "The dataset is not available.")
        return dataset

    @app.get("/health", response_model=Health)
    def health() -> Any:
        if dataset is None:
            body = Health(
                status="error",
                version=app_version,
                git_commit=commit,
                dataset_id=None,
                dataset_version=None,
                sample=None,
            )
            return JSONResponse(body.model_dump(), status_code=503)
        manifest = dataset.manifest
        return Health(
            status="ok",
            version=app_version,
            git_commit=commit,
            dataset_id=manifest.dataset_id,
            dataset_version=manifest.dataset_version,
            sample=manifest.sample,
        )

    @app.get("/api/v1/layers", dependencies=signed_in)
    def layers() -> LayersResponse:
        data = require_dataset()
        manifest = data.manifest
        return LayersResponse(
            layers=[
                Layer(
                    # Only the Section 12.4 fields. Provenance stays in the manifest.
                    **layer.meta.model_dump(include=SERVED_LAYER_FIELDS),
                    id=layer.meta.layer_id,
                    source_url=str(layer.meta.source_url),
                    feature_count=len(layer.zones),
                    coverage=layer.coverage_geometry,
                    method_version=manifest.method_version_of(layer.meta),
                    dataset_version=manifest.dataset_version,
                    sample=manifest.sample,
                    tiles=TileSource(
                        url=TILE_URL.format(layer_id=quote(layer.meta.layer_id, safe="")),
                        source_layer=layer.meta.layer_id,
                        minzoom=MIN_ZOOM,
                        maxzoom=MAX_ZOOM,
                    ),
                    raster=(
                        RasterSource(
                            url=RASTER_URL.format(layer_id=quote(layer.meta.layer_id, safe="")),
                            resolution_m=layer.meta.raster.resolution_m,
                            tiles=RASTER_TILE_URL.format(
                                layer_id=quote(layer.meta.layer_id, safe="")
                            ),
                            classes=[
                                RasterSourceClass(label=c.label, legend_label=c.legend_label)
                                for c in layer.meta.raster.classes
                            ],
                        )
                        if layer.meta.raster is not None
                        else None
                    ),
                )
                for layer in data.layers.values()
            ]
        )

    @app.get("/api/v1/summary", dependencies=signed_in)
    def summary_route() -> SummaryResponse:
        require_dataset()
        if summary is None:
            raise ApiError(503, "SUMMARY_UNAVAILABLE", "The summary of the dataset is not available.")
        return summary

    @app.get("/api/v1/zones", dependencies=signed_in)
    def zones(
        bbox: Annotated[str | None, Query(description="west,south,east,north in WGS84")] = None,
        layer: Annotated[str | None, Query(description="Optional layer ID")] = None,
    ) -> Response:
        data = require_dataset()
        bounds = parse_bbox(bbox)
        if layer is not None and layer not in data.layers:
            raise ApiError(404, "LAYER_NOT_FOUND", "Unknown layer ID.", {"layer": layer[:200]})
        layer_ids = [layer] if layer is not None else list(data.layers)
        # Written from the stored feature JSON, without building Python objects per zone.
        return Response(data.query_zones_json(bounds, layer_ids), media_type="application/json")

    @app.get("/api/v1/zones/{zone_id}", dependencies=signed_in)
    def zone(zone_id: str) -> dict[str, Any]:
        data = require_dataset()
        found = data.zones.get(zone_id)
        if found is None:
            raise ApiError(404, "ZONE_NOT_FOUND", "Unknown zone ID.", {"id": zone_id[:200]})
        feature, layer = found
        return feature.feature(
            {
                "meaning": layer.meta.meaning,
                "limitations": layer.meta.limitations,
                "attribution": layer.meta.attribution,
            }
        )

    @app.post(
        "/api/v1/geocode",
        dependencies=[*signed_in, Depends(rate_limited(limiter, GEOCODE))],
    )
    async def geocode(request: Request) -> GeocodeResult:
        # The address comes in the body, never in the URL, because access logs record the URL.
        # No error repeats it, and nothing here logs it (PRD privacy requirement).
        data = require_dataset()
        query = await read_address(request)
        try:
            found = await run_in_threadpool(geocoder, query)
        except GeocoderUnavailable:
            raise ApiError(
                503, "GEOCODER_UNAVAILABLE", "The address search service is not available."
            ) from None
        if not found:
            raise ApiError(404, "ADDRESS_NOT_FOUND", "No place was found for this address.")

        def has_data(place: Place) -> bool:
            point = Point(place.lng, place.lat)
            return any(layer.coverage_shape.covers(point) for layer in data.layers.values())

        # The first match inside the data, else the best match, so the user sees what was found.
        place = next((p for p in found if has_data(p)), found[0])
        return GeocodeResult(
            lng=place.lng, lat=place.lat, label=place.label, in_pilot=has_data(place)
        )

    @app.get("/api/v1/tiles/{layer_id}/{z}/{x}/{y}.mvt", dependencies=signed_in)
    def tile(layer_id: str, z: str, x: str, y: str) -> Response:
        data = require_dataset()
        layer = data.layers.get(layer_id)
        if layer is None:
            raise ApiError(404, "LAYER_NOT_FOUND", "Unknown layer ID.", {"layer": layer_id[:200]})
        details = {"z": z[:20], "x": x[:20], "y": y[:20]}
        if not all(_TILE_NUMBER.fullmatch(v) for v in (z, x, y)):
            raise ApiError(400, "INVALID_TILE", "z, x and y must be whole numbers.", details)
        try:
            check_tile(int(z), int(x), int(y))
        except TileError as exc:
            raise ApiError(400, "INVALID_TILE", f"{exc}.", details) from None
        body = tiles.get(layer, int(z), int(x), int(y))
        return Response(
            body, media_type=TILE_MEDIA_TYPE, headers={"Cache-Control": TILE_CACHE_CONTROL}
        )

    @app.get(
        "/api/v1/tiles/{layer_id}/{z}/{x}/{y}.png",
        dependencies=[*signed_in, Depends(rate_limited(limiter, RASTER_TILES))],
    )
    def raster_tile(layer_id: str, z: str, x: str, y: str) -> Response:
        """One Web Mercator tile of the layer's raster, for the live map (PRD 12.11)."""
        require_dataset()
        assert rasters is not None  # set whenever the dataset loaded
        details = {"z": z[:20], "x": x[:20], "y": y[:20]}
        if layer_id not in rasters.dataset.layers:
            raise ApiError(404, "LAYER_NOT_FOUND", "Unknown layer ID.", {"layer": layer_id[:200]})
        if not all(_TILE_NUMBER.fullmatch(v) for v in (z, x, y)):
            raise ApiError(400, "INVALID_TILE", "z, x and y must be whole numbers.", details)
        try:
            check_tile(int(z), int(x), int(y))
        except TileError as exc:
            raise ApiError(400, "INVALID_TILE", f"{exc}.", details) from None
        try:
            body = rasters.tile(layer_id, int(z), int(x), int(y))
        except RenderError as exc:
            status = _RENDER_STATUS.get(exc.code, 400)
            raise ApiError(status, exc.code, str(exc), {"layer": layer_id[:200]}) from None
        return Response(
            body, media_type="image/png", headers={"Cache-Control": RASTER_CACHE_CONTROL}
        )

    @app.get(
        "/api/v1/layers/{layer_id}/raster.png",
        dependencies=[*signed_in, Depends(rate_limited(limiter, RASTER_IMAGE))],
    )
    def raster(
        layer_id: str,
        bbox: str | None = None,
        width: str | None = None,
        height: str | None = None,
        opacity: str | None = None,
    ) -> Response:
        """The layer's full-resolution raster over bbox, for the PDF map (PRD 12.10)."""
        require_dataset()
        assert rasters is not None  # set whenever the dataset loaded
        bounds = parse_bbox(bbox)
        details = {"width": (width or "")[:20], "height": (height or "")[:20]}
        if not (width and height and _SIZE.fullmatch(width) and _SIZE.fullmatch(height)):
            raise ApiError(400, "INVALID_SIZE", "width and height must be whole numbers.", details)
        alpha = 1.0
        if opacity is not None:
            try:
                alpha = float(opacity)
            except ValueError:
                raise ApiError(
                    400, "INVALID_OPACITY", "opacity must be a number.", {"opacity": opacity[:20]}
                ) from None
        try:
            body = rasters.render(layer_id, bounds, int(width), int(height), alpha)
        except RenderError as exc:
            status = _RENDER_STATUS[exc.code]
            raise ApiError(status, exc.code, str(exc), {"layer": layer_id[:200]}) from None
        return Response(
            body, media_type="image/png", headers={"Cache-Control": RASTER_CACHE_CONTROL}
        )

    # robots.txt, the sitemap and the page's canonical and preview tags (#180). Before the
    # static files, so these routes win.
    install_seo(app, settings.public_url, WEB_DIST)
    if WEB_DIST.is_dir():
        app.router.default = StaticFiles(directory=WEB_DIST, html=True)

    return app


app = create_app()
