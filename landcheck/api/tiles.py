"""Mapbox Vector Tiles for the map (issue #83, PRD Section 12.9).

A tile holds one tile layer, named after the dataset layer, with the zones that share an area
with the tile and a small buffer around it. Each feature carries `zone_id`, `coverage_status`
and, when they are set, `classification` and `measurement`. The full evidence for a zone stays
in GET /api/v1/zones/{id}.

Tiles are cut from the zones loaded at startup: no satellite processing runs on a request
(AGENTS.md rule 8). The encoder follows the Mapbox Vector Tile specification 2.1:
https://github.com/mapbox/vector-tile-spec/tree/master/2.1
"""

import math
import struct
import threading
from collections import OrderedDict

import numpy as np
import shapely
from shapely.geometry import box

from landcheck.api.dataset import LoadedLayer

# Tile grid units per tile side, and the buffer around a tile that is drawn as well, so polygon
# edges do not show at tile borders.
EXTENT = 4096
BUFFER = 64
# Zooms served. A 200 m grid cell is about 5 tile units wide at zoom 8; below that, cells shrink
# to nothing. MapLibre draws the zoom 14 tiles larger beyond it.
MIN_ZOOM = 8
MAX_ZOOM = 14
# Built tiles kept in memory, by size.
CACHE_BYTES = 64 * 1024 * 1024

# Mapbox Vector Tile geometry commands and the polygon geometry type.
_MOVE_TO, _LINE_TO, _CLOSE_PATH = 1, 2, 7
_POLYGON = 3


class TileError(ValueError):
    """The tile address is outside the served zooms or outside the world."""


def check_tile(z: int, x: int, y: int) -> None:
    if not MIN_ZOOM <= z <= MAX_ZOOM:
        raise TileError(f"z must be between {MIN_ZOOM} and {MAX_ZOOM}")
    if not (0 <= x < 2**z and 0 <= y < 2**z):
        raise TileError("x and y must be between 0 and 2^z - 1")


def tile_bounds(z: int, x: float, y: float) -> tuple[float, float, float, float]:
    """(west, south, east, north) in WGS84 of a Web Mercator tile. x and y may be fractional."""
    n = 2**z
    west = x / n * 360 - 180
    east = (x + 1) / n * 360 - 180
    north = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))
    south = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + 1) / n))))
    return west, south, east, north


def build_tile(layer: LoadedLayer, z: int, x: int, y: int) -> bytes:
    """The encoded tile, or b"" when no zone is in it (an empty tile is valid)."""
    check_tile(z, x, y)
    margin = BUFFER / EXTENT
    west, south, east, north = tile_bounds(z, x - margin, y - margin)
    _, south, east, _ = tile_bounds(z, x + margin, y + margin)
    # The buffered tile, so a zone just across the border is drawn into the buffer.
    query = box(west, south, east, north)
    hits = np.sort(layer.index.query(query, predicate="intersects"))
    if len(hits) == 0:
        return b""

    n = 2**z

    def to_tile(coords: np.ndarray) -> np.ndarray:
        lon, lat = coords[:, 0], np.radians(coords[:, 1])
        px = ((lon + 180) / 360 * n - x) * EXTENT
        py = ((1 - np.arcsinh(np.tan(lat)) / math.pi) / 2 * n - y) * EXTENT
        return np.column_stack([px, py])

    shapes = shapely.transform(layer.shapes[hits], to_tile)
    shapes = shapely.clip_by_rect(shapes, -BUFFER, -BUFFER, EXTENT + BUFFER, EXTENT + BUFFER)

    encoder = _LayerEncoder(layer.meta.layer_id)
    for i, geometry in zip(hits, _polygon_commands(shapes)):
        if not geometry:
            continue  # too small to draw at this zoom, or only touched the buffer edge
        zone = layer.zones[i]
        props = zone.properties
        values: dict[str, str | float] = {
            "zone_id": zone.id,
            "coverage_status": props.coverage_status,
        }
        if props.classification is not None:
            values["classification"] = props.classification
        if props.measurement is not None:
            values["measurement"] = props.measurement
        encoder.add(values, geometry)
    return encoder.tile()


class TileCache:
    """Built tiles by (layer_id, z, x, y), least recently used first out, within a byte budget.
    Routes run in a thread pool, so access is locked."""

    def __init__(self, max_bytes: int = CACHE_BYTES) -> None:
        self.max_bytes = max_bytes
        self.size = 0
        self._tiles: OrderedDict[tuple[str, int, int, int], bytes] = OrderedDict()
        self._lock = threading.Lock()

    def get(self, layer: LoadedLayer, z: int, x: int, y: int) -> bytes:
        key = (layer.meta.layer_id, z, x, y)
        with self._lock:
            if key in self._tiles:
                self._tiles.move_to_end(key)
                return self._tiles[key]
        tile = build_tile(layer, z, x, y)
        with self._lock:
            if key not in self._tiles and len(tile) <= self.max_bytes:
                self._tiles[key] = tile
                self.size += len(tile)
                while self.size > self.max_bytes:
                    _, dropped = self._tiles.popitem(last=False)
                    self.size -= len(dropped)
        return tile


# Geometry


def _polygon_commands(shapes: np.ndarray) -> list[list[int]]:
    """Geometry commands for each shape, in order; an empty list for a shape with nothing left.
    The shapes are in tile units. Rings are split out in bulk; the few points of each ring are
    then handled as plain integers, which is faster than numpy for arrays this small."""
    commands: list[list[int]] = [[] for _ in range(len(shapes))]
    parts, part_shape = shapely.get_parts(shapes, return_index=True)
    parts_are_polygons = shapely.get_type_id(parts) == shapely.GeometryType.POLYGON
    parts, part_shape = parts[parts_are_polygons], part_shape[parts_are_polygons]
    if len(parts) == 0:
        return commands
    rings, ring_part = shapely.get_rings(parts, return_index=True)
    # get_rings lists each polygon's exterior first, then its holes.
    first = np.ones(len(rings), dtype=bool)
    first[1:] = ring_part[1:] != ring_part[:-1]
    coords, coord_ring = shapely.get_coordinates(rings, return_index=True)
    starts = np.searchsorted(coord_ring, np.arange(len(rings) + 1))
    xs = np.rint(coords[:, 0]).astype(np.int64).tolist()
    ys = np.rint(coords[:, 1]).astype(np.int64).tolist()
    bounds = starts.tolist()
    owners = part_shape[ring_part].tolist()
    exteriors = first.tolist()

    cursor = [0, 0]
    skip_part = -1  # a part whose exterior vanished: its holes are dropped too
    for r, (owner, exterior) in enumerate(zip(owners, exteriors)):
        if exterior:
            skip_part = -1
        elif ring_part[r] == skip_part:
            continue
        start, end = bounds[r], bounds[r + 1] - 1  # without the closing point
        ring = _ring(xs[start:end], ys[start:end], exterior)
        if ring is None:
            if exterior:
                skip_part = ring_part[r]
            continue
        if not commands[owner]:
            cursor = [0, 0]  # every feature starts at the tile origin
        _encode_ring(ring, cursor, commands[owner])
    return commands


def _ring(xs: list[int], ys: list[int], exterior: bool) -> list[tuple[int, int]] | None:
    """A ring without repeated points, wound as the specification requires: exterior rings with
    a positive area in tile coordinates (clockwise on screen, y down), holes negative. None if
    nothing drawable is left."""
    points = [
        (x, y) for i, (x, y) in enumerate(zip(xs, ys)) if i == 0 or (x, y) != (xs[i - 1], ys[i - 1])
    ]
    while len(points) > 1 and points[-1] == points[0]:
        points.pop()
    if len(points) < 3:
        return None
    area = 0
    for (x0, y0), (x1, y1) in zip(points, points[1:] + points[:1]):
        area += x0 * y1 - x1 * y0
    if area == 0:
        return None
    if (area > 0) != exterior:
        points.reverse()
    return points


def _encode_ring(ring: list[tuple[int, int]], cursor: list[int], out: list[int]) -> None:
    """MoveTo the first point, LineTo the others, ClosePath. Coordinates are zigzag-encoded
    deltas from the cursor, which carries over between the rings of one feature."""
    cx, cy = cursor
    for i, (x, y) in enumerate(ring):
        if i == 0:
            out.append(_command(_MOVE_TO, 1))
        elif i == 1:
            out.append(_command(_LINE_TO, len(ring) - 1))
        dx, dy = x - cx, y - cy
        out.append((dx << 1) ^ (dx >> 63))
        out.append((dy << 1) ^ (dy >> 63))
        cx, cy = x, y
    out.append(_command(_CLOSE_PATH, 1))
    cursor[0], cursor[1] = cx, cy


def _command(command: int, count: int) -> int:
    return (command & 0x7) | (count << 3)


# Protocol buffers


def _varint(value: int) -> bytes:
    if value < _SMALL:
        return _SMALL_VARINTS[value]
    return _encode_varint(value)


def _encode_varint(value: int) -> bytes:
    out = bytearray()
    while True:
        bits = value & 0x7F
        value >>= 7
        if value:
            out.append(bits | 0x80)
        else:
            out.append(bits)
            return bytes(out)


# Varints below this are looked up. Tile coordinates and command counts stay well below it.
_SMALL = 1 << 15
_SMALL_VARINTS = [_encode_varint(v) for v in range(_SMALL)]


def _field(number: int, wire_type: int) -> bytes:
    return _varint(number << 3 | wire_type)


def _bytes_field(number: int, data: bytes) -> bytes:
    return _field(number, 2) + _varint(len(data)) + data


def _packed(number: int, values: list[int]) -> bytes:
    return _bytes_field(number, b"".join(_varint(v) for v in values))


def _value(value: str | float) -> bytes:
    if isinstance(value, str):
        return _bytes_field(1, value.encode("utf-8"))  # string_value
    return _field(3, 1) + struct.pack("<d", float(value))  # double_value


class _LayerEncoder:
    def __init__(self, name: str) -> None:
        self.name = name
        self.features: list[bytes] = []
        self.keys: dict[str, int] = {}
        self.values: dict[tuple[type, str | float], int] = {}

    def add(self, properties: dict[str, str | float], geometry: list[int]) -> None:
        tags: list[int] = []
        for key, value in properties.items():
            tags.append(self.keys.setdefault(key, len(self.keys)))
            tags.append(self.values.setdefault((type(value), value), len(self.values)))
        self.features.append(
            _packed(2, tags) + _field(3, 0) + _varint(_POLYGON) + _packed(4, geometry)
        )

    def tile(self) -> bytes:
        if not self.features:
            return b""
        layer = bytearray(_field(15, 0) + _varint(2))  # version 2
        layer += _bytes_field(1, self.name.encode("utf-8"))
        for feature in self.features:
            layer += _bytes_field(2, feature)
        for key in self.keys:
            layer += _bytes_field(3, key.encode("utf-8"))
        for _, value in self.values:
            layer += _bytes_field(4, _value(value))
        layer += _field(5, 0) + _varint(EXTENT)
        return _bytes_field(3, bytes(layer))
