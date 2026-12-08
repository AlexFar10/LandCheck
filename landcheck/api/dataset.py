"""Load a dataset folder (PRD Section 7.4) and answer zone queries.

Layout: manifest.json, coverage.geojson (one feature per layer, properties.layer_id) and
layers/<layer_id>.geojson. Any missing, extra or inconsistent file is an error. The rules
checked here are the shared layer format in docs/LAYER_FORMAT.md.

A dataset can hold hundreds of thousands of grid cells (one land use layer per year), so zones
are kept lean (issue #82): each keeps its id and its feature JSON, zones with equal properties
share one validated copy, and each layer has a spatial index. Grid cells are checked in bulk.
"""

import hashlib
import json
import math
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import shapely
from pydantic import ValidationError
from shapely.geometry import box, shape
from shapely.geometry.base import BaseGeometry

from landcheck.api.models import LayerMeta, Manifest, QueryCoverage, ZoneProperties
from landcheck.grid import Grid, GridError, load_grid
from landcheck.rasters import RasterError, check_raster_meta, is_tiff

# Zones may stick out of their coverage by this much (degrees, about 0.1 m), the precision
# ingest snaps coordinates to.
COVERAGE_TOLERANCE_DEG = 1e-6

BBox = tuple[float, float, float, float]

# Compact JSON, as the API sends it.
_dumps = json.JSONEncoder(separators=(",", ":"), ensure_ascii=False, allow_nan=False).encode


class DatasetError(Exception):
    """The dataset is missing or invalid."""


@dataclass(frozen=True, slots=True)
class Zone:
    id: str
    # The feature JSON up to its properties: {"type":"Feature","id":...,"geometry":...,"properties":
    head: str
    # Shared by every zone of the layer with the same values.
    properties: ZoneProperties
    properties_json: str

    def json(self) -> str:
        return f"{self.head}{self.properties_json}}}"

    def feature(self, extra: dict[str, Any] | None = None) -> dict[str, Any]:
        feature = json.loads(self.json())
        feature["properties"].update(extra or {})
        return feature


@dataclass(frozen=True)
class LoadedLayer:
    meta: LayerMeta
    coverage_geometry: dict[str, Any]
    coverage_shape: BaseGeometry
    zones: tuple[Zone, ...]
    # The zones' geometries, in the same order, and a spatial index over them.
    shapes: np.ndarray
    index: shapely.STRtree

    def zones_in(self, query: BaseGeometry) -> list[Zone]:
        """The zones that share an area with the query, in file order."""
        hits = np.sort(self.index.query(query, predicate="intersects"))
        hits = hits[~shapely.touches(self.shapes[hits], query)]
        return [self.zones[i] for i in hits]


@dataclass(frozen=True)
class Dataset:
    manifest: Manifest
    layers: dict[str, LoadedLayer]
    zones: dict[str, tuple[Zone, LoadedLayer]]

    def query_zones_json(self, bbox: BBox, layer_ids: list[str]) -> bytes:
        """GET /api/v1/zones as JSON bytes, written from the stored feature JSON."""
        query = box(*bbox)
        coverage: list[dict[str, str]] = []
        features: list[str] = []
        for layer_id in layer_ids:
            layer = self.layers[layer_id]
            coverage.append({"layer_id": layer_id, "status": _coverage(layer, query)})
            features.extend(zone.json() for zone in layer.zones_in(query))
        body = (
            f'{{"type":"FeatureCollection","coverage":{_dumps(coverage)},'
            f'"features":[{",".join(features)}]}}'
        )
        return body.encode("utf-8")

    def query_zones(self, bbox: BBox, layer_ids: list[str]) -> dict[str, Any]:
        result: dict[str, Any] = json.loads(self.query_zones_json(bbox, layer_ids))
        return result


def _coverage(layer: LoadedLayer, query: BaseGeometry) -> QueryCoverage:
    if layer.coverage_shape.contains(query):
        return "full"
    if _overlaps(layer.coverage_shape, query):
        return "partial"
    return "none"


def _overlaps(geometry: BaseGeometry, query: BaseGeometry) -> bool:
    """True when they share an area. A bbox that only touches an edge has no data inside it, so
    it must read as no coverage, never as a partial result."""
    return geometry.intersects(query) and not geometry.touches(query)


def _read_json(path: Path, sha256: str | None = None) -> Any:
    if not path.is_file():
        raise DatasetError(f"Missing dataset file: {path}")
    data = path.read_bytes()
    if sha256 is not None and hashlib.sha256(data).hexdigest() != sha256:
        raise DatasetError(f"Checksum mismatch for {path}")
    try:
        return json.loads(data.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise DatasetError(f"Invalid JSON in {path}: {exc}") from exc


def _geometry(geometry: Any, where: str) -> BaseGeometry:
    try:
        geom = shape(geometry)
    except (KeyError, TypeError, ValueError, AttributeError) as exc:
        raise DatasetError(f"Invalid geometry in {where}: {exc}") from exc
    if geom.is_empty or not geom.is_valid:
        raise DatasetError(f"Empty or invalid geometry in {where}")
    west, south, east, north = geom.bounds
    if not (-180 <= west <= east <= 180 and -90 <= south <= north <= 90):
        raise DatasetError(f"Geometry in {where} is not WGS84 (lon, lat)")
    return geom


def load_dataset(root: Path) -> Dataset:
    try:
        return _load(root)
    except ValidationError as exc:
        raise DatasetError(f"Invalid dataset in {root}: {exc}") from exc


def _load(root: Path) -> Dataset:
    manifest = Manifest.model_validate(_read_json(root / "manifest.json"))
    layer_ids = [layer.layer_id for layer in manifest.layers]
    if len(set(layer_ids)) != len(layer_ids):
        raise DatasetError("Duplicate layer_id in manifest.json")

    coverage_by_layer: dict[str, Any] = {}
    coverage_file = _read_json(root / "coverage.geojson", manifest.coverage_sha256)
    for feature in coverage_file.get("features", []):
        layer_id = (feature.get("properties") or {}).get("layer_id")
        if layer_id in coverage_by_layer:
            raise DatasetError(f"coverage.geojson has two features for {layer_id}")
        coverage_by_layer[layer_id] = feature.get("geometry")
    if set(coverage_by_layer) != set(layer_ids):
        raise DatasetError("coverage.geojson must have exactly one feature per manifest layer")

    layer_files = {p.stem for p in (root / "layers").glob("*.geojson")}
    if layer_files != set(layer_ids):
        raise DatasetError(f"layers/ files {sorted(layer_files)} do not match the manifest")

    layers: dict[str, LoadedLayer] = {}
    zones: dict[str, tuple[Zone, LoadedLayer]] = {}
    for meta in manifest.layers:
        path = root / "layers" / f"{meta.layer_id}.geojson"
        features = _read_json(path, meta.output_sha256).get("features", [])
        if len(features) != meta.feature_count:
            raise DatasetError(
                f"{path} has {len(features)} features, manifest says {meta.feature_count}"
            )
        cov = coverage_by_layer[meta.layer_id]
        cov_shape = _geometry(cov, f"coverage.geojson {meta.layer_id}")
        layer = _load_layer(path, features, meta, manifest, cov, cov_shape)
        layers[meta.layer_id] = layer
        for zone in layer.zones:
            if zone.id in zones:
                raise DatasetError(f"Duplicate zone id {zone.id}")
            zones[zone.id] = (zone, layer)
    _check_rasters(root, manifest)
    return Dataset(manifest, layers, zones)


def _check_rasters(root: Path, manifest: Manifest) -> None:
    """Full-resolution rasters (docs/LAYER_FORMAT.md Section 9). Zone queries never read them,
    but a missing, extra or changed raster makes the dataset invalid, like any other file.
    The header and pixels are checked by write_dataset, which has rasterio."""
    expected = {meta.layer_id: meta for meta in manifest.layers if meta.raster is not None}
    folder = root / "rasters"
    found = {p.name for p in folder.iterdir()} if folder.is_dir() else set()
    if found != {f"{layer_id}.tif" for layer_id in expected}:
        raise DatasetError(f"rasters/ files {sorted(found)} do not match the manifest")
    for layer_id, meta in expected.items():
        grid = _grid(meta)
        if meta.raster is None or grid is None:
            raise DatasetError(f"Layer {layer_id}: a raster needs a grid layer")
        path = folder / f"{layer_id}.tif"
        if not path.is_file():
            raise DatasetError(f"Missing dataset file: {path}")
        data = path.read_bytes()
        if hashlib.sha256(data).hexdigest() != meta.raster.sha256:
            raise DatasetError(f"Checksum mismatch for {path}")
        if not is_tiff(data):
            raise DatasetError(f"{path} is not a GeoTIFF")
        try:
            check_raster_meta(meta.raster.model_dump(), grid)
        except RasterError as exc:
            raise DatasetError(f"{path}: {exc}") from exc


def _load_layer(
    path: Path,
    features: list[Any],
    meta: LayerMeta,
    manifest: Manifest,
    cov: dict[str, Any],
    cov_shape: BaseGeometry,
) -> LoadedLayer:
    grid = _grid(meta)
    prefix = f"{meta.layer_id}-"
    known: dict[Any, tuple[ZoneProperties, str]] = {}
    ids: list[str] = []
    heads: list[str] = []
    props: list[tuple[ZoneProperties, str]] = []
    origins: list[tuple[int, int]] = []
    for feature in features:
        zone_id = feature.get("id")
        if not isinstance(zone_id, str) or not zone_id:
            raise DatasetError(f"Feature without a string id in {path}")
        where = f"{path} feature {zone_id}"
        props.append(_properties(feature.get("properties"), meta, manifest, where, known))
        if grid is not None:
            if not zone_id.startswith(prefix):
                raise DatasetError(f"{where}: grid zone ids must be {prefix}<cell_id>")
            try:
                origins.append(grid.cell_origin(zone_id[len(prefix) :]))
            except GridError as exc:
                raise DatasetError(f"{where}: {exc}") from exc
        ids.append(zone_id)
        try:
            geometry_json = _dumps(feature.get("geometry"))
        except (TypeError, ValueError) as exc:
            raise DatasetError(f"Invalid geometry in {where}: {exc}") from exc
        heads.append(f'{{"type":"Feature","id":{_dumps(zone_id)},"geometry":{geometry_json},"properties":')

    wheres = [f"{path} feature {zone_id}" for zone_id in ids]
    geometries = [feature.get("geometry") for feature in features]
    if grid is None:
        shapes = np.array([_geometry(g, w) for g, w in zip(geometries, wheres)], dtype=object)
    else:
        rings = _cell_rings(geometries, wheres)
        shapes = shapely.polygons(rings) if len(rings) else np.array([], dtype=object)

    outside = _outside_coverage(cov_shape, shapes)
    if len(outside):
        raise DatasetError(f"{wheres[outside[0]]}: geometry is outside its layer coverage")

    if grid is not None and len(shapes):
        expected = grid.cell_rings(np.array(origins))
        # Same rule as shapely's equals_exact: every vertex, in order, within the tolerance.
        distance = np.hypot(*(rings - expected).transpose(2, 0, 1)).max(axis=1)
        moved = np.flatnonzero(~(distance <= COVERAGE_TOLERANCE_DEG))
        if len(moved):
            raise DatasetError(f"{wheres[moved[0]]}: geometry is not the polygon of its grid cell")

    layer_zones = tuple(
        Zone(zone_id, head, p, p_json) for zone_id, head, (p, p_json) in zip(ids, heads, props)
    )
    return LoadedLayer(meta, cov, cov_shape, layer_zones, shapes, shapely.STRtree(shapes))


def _outside_coverage(cov_shape: BaseGeometry, shapes: np.ndarray) -> np.ndarray:
    """Indexes of the zones that are not inside the coverage, within COVERAGE_TOLERANCE_DEG.

    Most zones are exactly inside, which the prepared coverage answers fast. For the others,
    the part that sticks out must be a sliver: every vertex within the tolerance of the coverage and
    thinner than the tolerance, the same vertex rule as for grid cells below. A zone is built from the same polygons as the coverage,
    so what sticks out is rounding slivers, and measuring a few vertices against the prepared
    coverage is cheap. Buffering a whole coverage with millions of vertices (the ANAR flood
    zones, issue #37) took two minutes. The 1% on top of the tolerance absorbs the rounding of
    a distance that equals it (one vertex measured 1.00000000103e-6)."""
    if not len(shapes):
        return np.array([], dtype=int)
    shapely.prepare(cov_shape)
    outside = []
    for i in np.flatnonzero(~shapely.contains(cov_shape, shapes)):
        left = shapely.difference(shapes[i], cov_shape)
        if left.is_empty:
            continue
        vertices = shapely.points(shapely.get_coordinates(left))
        near = shapely.dwithin(cov_shape, vertices, COVERAGE_TOLERANCE_DEG * 1.01).all()
        # A zone that bridges a gap in the coverage has no vertex in the gap: every vertex of what
        # sticks out lies on the coverage edge. A rounding sliver is thinner than the tolerance and
        # vanishes when shrunk by it, a strip over a gap does not.
        if not near or not left.buffer(-COVERAGE_TOLERANCE_DEG).is_empty:
            outside.append(i)
    return np.array(outside, dtype=int)


def _properties(
    raw: Any,
    meta: LayerMeta,
    manifest: Manifest,
    where: str,
    known: dict[Any, tuple[ZoneProperties, str]],
) -> tuple[ZoneProperties, str]:
    """Validate a zone's properties, once for each distinct set of values in a layer."""
    try:
        # The type is part of the key, so 1, 1.0 and True never share a validation.
        key: Any = tuple((name, type(value), value) for name, value in raw.items())
        found = known.get(key)
    except (AttributeError, TypeError):
        key = found = None
    if found is None:
        props = ZoneProperties.model_validate(raw)
        _check_props(props, meta, manifest, where)
        found = (props, _dumps(props.model_dump(mode="json")))
        if key is not None:
            known[key] = found
    return found


def _numbers(values: Any, shape: tuple[int, ...]) -> np.ndarray | None:
    """`values` as a float array of this shape, or None. Strings such as "27.7" are not numbers
    in GeoJSON, so they are refused rather than converted."""
    try:
        array = np.array(values)
    except (TypeError, ValueError):
        return None
    if array.shape != shape or array.dtype.kind not in "fi":
        return None
    array = array.astype(np.float64)
    return array if np.isfinite(array).all() else None


def _cell_rings(geometries: list[Any], wheres: list[str]) -> np.ndarray:
    """The rings of grid cell zones as one (n, 5, 2) array. A cell is a Polygon with one ring
    of five (lon, lat) points; anything else cannot be the polygon of its grid cell."""
    if not geometries:
        return np.empty((0, 5, 2))
    for geometry, where in zip(geometries, wheres):
        if not (
            isinstance(geometry, dict)
            and geometry.get("type") == "Polygon"
            and isinstance(geometry.get("coordinates"), list)
            and len(geometry["coordinates"]) == 1
            and isinstance(geometry["coordinates"][0], list)
            and len(geometry["coordinates"][0]) == 5
        ):
            raise DatasetError(f"{where}: geometry is not the polygon of its grid cell")
    rings = _numbers([g["coordinates"][0] for g in geometries], (len(geometries), 5, 2))
    if rings is None:
        for geometry, where in zip(geometries, wheres):
            if _numbers(geometry["coordinates"][0], (5, 2)) is None:
                raise DatasetError(f"{where}: geometry is not the polygon of its grid cell")
        raise DatasetError("Grid cell rings could not be read")  # unreachable: one ring failed
    return rings.reshape(len(geometries), 5, 2)


def _grid(meta: LayerMeta) -> Grid | None:
    if meta.grid_id is None:
        return None
    try:
        return load_grid(meta.grid_id)
    except (GridError, OSError) as exc:
        raise DatasetError(f"Layer {meta.layer_id}: {exc}") from exc


def _check_props(props: ZoneProperties, meta: LayerMeta, manifest: Manifest, where: str) -> None:
    # Every zone repeats its layer's evidence fields, so each one is traceable on its own
    # (AGENTS.md rule 5). They must agree with the manifest.
    expected = {
        "layer_id": meta.layer_id,
        "hazard_type": meta.hazard_type,
        "observation_date": meta.observation_date,
        "source_name": meta.source_name,
        "source_url": meta.source_url,
        "method_version": manifest.method_version_of(meta),
        "dataset_version": manifest.dataset_version,
        "sample": manifest.sample,
    }
    for field, value in expected.items():
        if getattr(props, field) != value:
            raise DatasetError(f"{where}: {field} does not match its layer or manifest")
    if props.measurement is not None and not math.isfinite(props.measurement):
        raise DatasetError(f"{where}: measurement is not finite")
