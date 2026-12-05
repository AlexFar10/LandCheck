"""Draw a layer's full-resolution raster for the PDF map (PRD LC-34, LC-37, issue #96).

A grid layer may carry `rasters/<layer_id>.tif` (docs/LAYER_FORMAT.md Section 9): a class code per
pixel at the source's resolution, in the grid's CRS. The PDF export asks for the area of its map,
in WGS84, at the size of its map image. The raster is reprojected to Web Mercator (EPSG:3857),
like the basemap, with nearest-neighbour resampling so classes are never mixed. Each class takes
the colour of the legend entry it names, and nodata stays transparent. Nothing is computed from
the pixels: the evidence keeps quoting the cells, and the image only shows where they come from.

The raster is precomputed (AGENTS.md rule 8). Drawing it reads one small file and resamples it.
"""

from __future__ import annotations

import struct
import zlib
from collections import OrderedDict
from dataclasses import dataclass, field
from pathlib import Path
from threading import BoundedSemaphore, Lock

import numpy as np
import rasterio
from rasterio.io import MemoryFile
from rasterio.transform import from_bounds
from rasterio.warp import Resampling, reproject, transform_bounds

from landcheck.api.dataset import Dataset, LoadedLayer
from landcheck.rasters import NODATA

WEB_MERCATOR = "EPSG:3857"
# Web Mercator cannot show the poles.
MAX_LATITUDE = 85.0511
# 4096 px is a full A4 page at 350 dpi. Larger images only cost memory.
MAX_SIZE_PX = 4096
# Raster tiles for the live map (PRD 12.11): 256 px Web Mercator tiles.
TILE_PX = 256
# Half the width of the Web Mercator square, in metres.
MERCATOR_HALF = 20037508.342789244
# Built tiles kept in memory. Most are a few KB.
TILE_CACHE_ENTRIES = 4096
# On map tiles only, the alpha of not_observed classes relative to the others: the map's 0.15
# against 0.45 (NOT_OBSERVED_OPACITY and GRID_FILL_OPACITY in web/src/legendStyle.ts, checked by
# tests/test_raster_render.py). The PDF image keeps full alpha and its legend explains the classes.
NOT_OBSERVED_ALPHA_SHARE = 1 / 3
# A 4096 px image holds about 90 MB while it is drawn (PRD 12.10). Two at once bound the route's
# memory, and a third request waits this long for a slot before it is refused.
MAX_CONCURRENT_RENDERS = 2
RENDER_WAIT_S = 10.0
# Rows coloured at a time when writing the PNG: 256 rows of 4096 px are 4 MB of RGBA.
_PNG_BAND_ROWS = 256


class RenderError(ValueError):
    """The request cannot be drawn. `code` is the API error code."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code


def _hex_rgb(color: str) -> tuple[int, int, int]:
    # The loader accepts only #rrggbb (LegendEntry), so a bad colour never reaches a request.
    return int(color[1:3], 16), int(color[3:5], 16), int(color[5:7], 16)


def palette(layer: LoadedLayer, opacity: float, faint_not_observed: bool = False) -> np.ndarray:
    """RGBA per pixel value: each class gets its legend entry's colour, the rest is transparent.

    With `faint_not_observed` (map tiles, PRD 12.11), a class whose legend entry is for
    not_observed places (the source looked and found nothing) is drawn faintly, as the map draws
    those cells, so it does not look like a result. The PDF image (12.10) keeps full alpha."""
    raster = layer.meta.raster
    if raster is None:
        raise RenderError("NO_RASTER", "This layer has no full-resolution raster.")
    entries = {entry.label: entry for entry in layer.meta.legend}
    lut = np.zeros((256, 4), dtype=np.uint8)
    for cls in raster.classes:
        entry = entries[cls.legend_label]
        faint = faint_not_observed and entry.coverage_status == "not_observed"
        share = NOT_OBSERVED_ALPHA_SHARE if faint else 1.0
        lut[cls.value] = (*_hex_rgb(entry.color), round(255 * opacity * share))
    lut[NODATA] = (0, 0, 0, 0)
    return lut


def png(classes: np.ndarray, lut: np.ndarray) -> bytes:
    """An 8-bit RGBA PNG of `lut[classes]`. Written here so the same pixels always give the same
    bytes with the same zlib build. The colours are written straight into the PNG rows, so the
    image is held once, not three times."""
    height, width = classes.shape
    rows = np.zeros((height, 1 + width * 4), dtype=np.uint8)  # filter byte 0 per row
    pixels = rows[:, 1:].reshape(height, width, 4)
    if not np.shares_memory(pixels, rows):  # a copy would leave the rows empty
        raise RuntimeError("PNG rows are not a view")
    # Coloured a band of rows at a time, so the temporary RGBA is a few MB, not the whole image.
    for top in range(0, height, _PNG_BAND_ROWS):
        pixels[top : top + _PNG_BAND_ROWS] = lut[classes[top : top + _PNG_BAND_ROWS]]

    def chunk(kind: bytes, data: bytes) -> bytes:
        body = kind + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body))

    header = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(rows, 6))
        + chunk(b"IEND", b"")
    )


def check_request(bbox: tuple[float, float, float, float], width: int, height: int) -> None:
    west, south, east, north = bbox
    if not -MAX_LATITUDE <= south < north <= MAX_LATITUDE:
        raise RenderError(
            "INVALID_BBOX", f"Latitudes must be between -{MAX_LATITUDE} and {MAX_LATITUDE}."
        )
    if not (1 <= width <= MAX_SIZE_PX and 1 <= height <= MAX_SIZE_PX):
        raise RenderError(
            "INVALID_SIZE", f"width and height must be whole numbers from 1 to {MAX_SIZE_PX}."
        )


def mercator_tile_bounds(z: int, x: int, y: int) -> tuple[float, float, float, float]:
    """(west, south, east, north) in EPSG:3857 metres of tile z/x/y."""
    size = 2 * MERCATOR_HALF / 2**z
    # Each edge from its own index, so neighbouring tiles share exactly the same edge.
    west, east = -MERCATOR_HALF + x * size, -MERCATOR_HALF + (x + 1) * size
    north, south = MERCATOR_HALF - y * size, MERCATOR_HALF - (y + 1) * size
    return west, south, east, north


@dataclass
class RasterRenderer:
    """Draws the rasters of one dataset. Each file is read once, after the loader checked it."""

    root: Path
    dataset: Dataset
    max_concurrent: int = MAX_CONCURRENT_RENDERS
    wait_s: float = RENDER_WAIT_S
    _files: dict[str, bytes] = field(default_factory=dict)
    _extents: dict[str, tuple[float, float, float, float]] = field(default_factory=dict)
    _tiles: OrderedDict[tuple[str, int, int, int], bytes] = field(default_factory=OrderedDict)
    _lock: Lock = field(default_factory=Lock)
    _slots: BoundedSemaphore = field(init=False)

    def __post_init__(self) -> None:
        self._slots = BoundedSemaphore(self.max_concurrent)

    def _bytes(self, layer_id: str) -> bytes:
        with self._lock:
            if layer_id not in self._files:
                self._files[layer_id] = (self.root / "rasters" / f"{layer_id}.tif").read_bytes()
            return self._files[layer_id]

    def render(
        self,
        layer_id: str,
        bbox: tuple[float, float, float, float],
        width: int,
        height: int,
        opacity: float = 1.0,
    ) -> bytes:
        """The raster over bbox (WGS84 west, south, east, north) as a width x height PNG in
        EPSG:3857, aligned with a basemap image drawn for the same bbox and size."""
        layer = self._layer(layer_id)
        if not 0 < opacity <= 1:
            raise RenderError("INVALID_OPACITY", "opacity must be above 0 and at most 1.")
        check_request(bbox, width, height)
        lut = palette(layer, opacity)
        if not self._slots.acquire(timeout=self.wait_s):
            raise RenderError(
                "RENDER_BUSY", "Other map images are being drawn. Try again in a few seconds."
            )
        try:
            return self._draw(layer_id, lut, bbox, width, height)
        finally:
            self._slots.release()

    def _draw(
        self,
        layer_id: str,
        lut: np.ndarray,
        bbox: tuple[float, float, float, float],
        width: int,
        height: int,
    ) -> bytes:
        bounds = transform_bounds("EPSG:4326", WEB_MERCATOR, *bbox, densify_pts=21)
        return png(self._classes(layer_id, bounds, width, height), lut)

    def tile(self, layer_id: str, z: int, x: int, y: int) -> bytes:
        """Web Mercator tile z/x/y of the raster, TILE_PX square, for the live map. The caller
        checks z, x and y (landcheck.api.tiles.check_tile)."""
        layer = self._layer(layer_id)
        lut = palette(layer, 1.0, faint_not_observed=True)
        key = (layer_id, z, x, y)
        with self._lock:
            if key in self._tiles:
                self._tiles.move_to_end(key)
                return self._tiles[key]
        bounds = mercator_tile_bounds(z, x, y)
        body = png(self._classes(layer_id, bounds, TILE_PX, TILE_PX), lut)
        with self._lock:
            self._tiles[key] = body
            while len(self._tiles) > TILE_CACHE_ENTRIES:
                self._tiles.popitem(last=False)
        return body

    def _layer(self, layer_id: str) -> LoadedLayer:
        layer = self.dataset.layers.get(layer_id)
        if layer is None:
            raise RenderError("LAYER_NOT_FOUND", "Unknown layer ID.")
        if layer.meta.raster is None:
            raise RenderError("NO_RASTER", "This layer has no full-resolution raster.")
        return layer

    def _extent(self, layer_id: str) -> tuple[float, float, float, float]:
        """The raster's bounds in EPSG:3857, to skip images that miss it."""
        with self._lock:
            if layer_id in self._extents:
                return self._extents[layer_id]
        with MemoryFile(self._bytes(layer_id)) as memfile, memfile.open() as src:
            extent = transform_bounds(src.crs, WEB_MERCATOR, *src.bounds, densify_pts=21)
        with self._lock:
            self._extents[layer_id] = extent
        return extent

    def _classes(
        self, layer_id: str, bounds: tuple[float, float, float, float], width: int, height: int
    ) -> np.ndarray:
        """The class under each pixel of a width x height image of bounds (EPSG:3857)."""
        classes = np.full((height, width), NODATA, dtype=np.uint8)
        west, south, east, north = self._extent(layer_id)
        if bounds[0] >= east or bounds[2] <= west or bounds[1] >= north or bounds[3] <= south:
            return classes
        dst_transform = from_bounds(*bounds, width, height)
        with MemoryFile(self._bytes(layer_id)) as memfile, memfile.open() as src:
            reproject(
                source=rasterio.band(src, 1),
                destination=classes,
                dst_transform=dst_transform,
                dst_crs=WEB_MERCATOR,
                src_nodata=NODATA,
                dst_nodata=NODATA,
                resampling=Resampling.nearest,
            )
        return classes
