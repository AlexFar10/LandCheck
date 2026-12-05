"""Full-resolution rasters of grid layers (docs/LAYER_FORMAT.md Section 9).

A grid layer may carry rasters/<layer_id>.tif: one uint8 band at the source's resolution, in the
grid's CRS, with a class code per pixel. The PDF export draws it for its map (#71). Zone queries
never read it, so the cells stay the only source of values.

The API loader checks the bytes (file set, checksum, TIFF signature) without rasterio, so
loading stays fast. check_raster checks the header and pixels with rasterio, and write_dataset
runs it, so a raster cannot be written with metadata that disagrees with it. The API draws a
raster with landcheck.api.raster_render (issue #96).
"""

from typing import Any

from landcheck.grid import Grid

NODATA = 0
# Little-endian and big-endian TIFF, and BigTIFF.
TIFF_SIGNATURES = (b"II*\x00", b"MM\x00*", b"II+\x00", b"MM\x00+")


class RasterError(ValueError):
    """A raster does not match the layer format."""


def is_tiff(data: bytes) -> bool:
    return data[:4] in TIFF_SIGNATURES


def check_raster_meta(meta: dict[str, Any], grid: Grid) -> None:
    """Rules that need the grid: the grid's CRS, and pixels finer than a cell."""
    if meta["crs"] != grid.crs:
        raise RasterError(f"raster CRS {meta['crs']} is not the grid CRS {grid.crs}")
    if not 0 < meta["resolution_m"] < grid.cell_size_m:
        raise RasterError(
            f"raster resolution {meta['resolution_m']} m must be finer than the "
            f"{grid.cell_size_m} m cell"
        )


def check_raster(data: bytes, meta: dict[str, Any], grid: Grid) -> None:
    """Check a raster's header and pixels against its manifest entry. Needs rasterio."""
    try:
        import numpy as np
        from rasterio.crs import CRS
        from rasterio.io import MemoryFile
    except ImportError as exc:  # pragma: no cover - depends on the installed extras
        raise RasterError("checking a raster needs rasterio: install the landuse extra") from exc

    check_raster_meta(meta, grid)
    if not is_tiff(data):
        raise RasterError("raster is not a GeoTIFF")
    with MemoryFile(data) as memfile, memfile.open() as src:
        if src.count != 1 or src.dtypes[0] != "uint8":
            raise RasterError("raster must have one uint8 band")
        if src.nodata != NODATA:
            raise RasterError(f"raster nodata must be {NODATA}, got {src.nodata}")
        if src.crs is None or src.crs != CRS.from_user_input(meta["crs"]):
            raise RasterError(f"raster CRS {src.crs} does not match the manifest {meta['crs']}")
        t = src.transform
        if t.b != 0 or t.d != 0:
            raise RasterError("raster must not be rotated")
        if abs(t.a) != meta["resolution_m"] or abs(t.e) != meta["resolution_m"]:
            raise RasterError(
                f"raster pixels are {abs(t.a)} x {abs(t.e)} m, manifest says "
                f"{meta['resolution_m']} m"
            )
        west, south, east, north = src.bounds
        min_x, min_y, max_x, max_y = grid.extent_m
        if west < min_x or south < min_y or east > max_x or north > max_y:
            raise RasterError("raster extends outside the grid extent")
        values = set(np.unique(src.read(1)).tolist())
    declared = {c["value"] for c in meta["classes"]}
    unknown = values - declared - {NODATA}
    if unknown:
        raise RasterError(f"raster has pixel values without a class: {sorted(unknown)}")
    if not values & declared:
        raise RasterError("raster has no classified pixel")
