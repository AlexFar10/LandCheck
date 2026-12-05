"""Sentinel-1 flood extent for Pechea (issue #25). Documented in docs/S1_FLOOD_METHOD.md.

Usage:
    python -m landcheck.processing.s1_flood \
        --before data/s1/pechea_s1_inainte_2024-09-02.tif \
        --event data/s1/pechea_s1_inundatie_2024-09-14.tif \
        --jrc data/context/pechea_jrc_occurrence_v1_5_eocube.tif \
        --out data/s1_flood
    (add --settings <file.json> for any event other than 14 September 2024)

Steps
1. Read both VV scenes (dB, 10 m, a WGS84 UTM zone; the zone is checked against where the data is). Nodata is NaN. It is counted, never filled.
2. Speckle filter (Lee, in linear power). Nodata pixels never enter the local statistics.
3. Water = event VV below the water threshold AND a drop of at least `change_db` against the
   "before" scene (method change_detection), or the first condition alone (method threshold).
4. Remove permanent water: JRC GSW v1.5 occurrence >= jrc_permanent_occurrence.
5. Remove patches smaller than min_patch_ha.
6. Areas come from the raster grid, which is metric (UTM), and are checked against the
   polygon areas. Output: mask GeoTIFF (1 water, 0 dry, 255 no data), polygons in WGS84 and a
   report with parameters, checksums and the area at every step.

All thresholds are in config/thresholds.yaml (flood.s1) and are UNVALIDATED.
"""

import argparse
import hashlib
import json
import re
import sys
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from typing import Any

import numpy as np
import rasterio
import shapely
from pyproj import Transformer
from rasterio.features import shapes
from rasterio.transform import Affine
from rasterio.warp import Resampling, reproject
from scipy import ndimage
from shapely.geometry import mapping, shape

from landcheck.core.config import thresholds
from landcheck.core.parcel import utm_epsg

PILOT_CRS = "EPSG:32635"  # recorded export setting for Pechea. Data is checked, never assumed (utm_crs_of).
MASK_NODATA = 255
JRC_NODATA = 255
METHOD_VERSION = "s1-flood-0.1"

# What was exported from Earth Engine for the September 2024 event (docs/GUIDE_DOWNLOAD_PECHEA_DATA.md,
# Steps 2 and 3). It is only the default of `run()` so that the 2024 result stays the same. Any other
# event passes its own settings (--settings), so its report never carries these values.
EXPORT_SETTINGS_2024_09: dict[str, Any] = {
    "event_date": "2024-09-14",
    "reference_note": "A match with CEMS First Estimate is not independent: it is also made from "
                      "this Sentinel-1 scene.",
    "platform": "Google Earth Engine, code editor",
    "collection": "COPERNICUS/S1_GRD",
    "band": "VV",
    "instrument_mode": "IW",
    "product": "GRDH",
    "orbit_direction": "descending",
    "relative_orbit": 109,
    "area_rectangle_wgs84": [27.6159, 45.4607, 27.8670, 45.7384],
    "scale_m": 10,
    "crs": PILOT_CRS,
    "units": "dB (10 * log10 of sigma0)",
    "preprocessing_already_applied_by_earth_engine": [
        "orbit file", "border noise removal", "thermal noise removal",
        "radiometric calibration", "terrain correction", "conversion to dB",
    ],
    "speckle_filter_applied_by_earth_engine": False,
    "scenes": {
        "before": "S1A_IW_GRDH_1SDV_20240902T042150_20240902T042215_055481_06C4C3_060D",
        "event": "S1A_IW_GRDH_1SDV_20240914T042150_20240914T042215_055656_06CBAD_DE46",
    },
}


class S1FloodError(ValueError):
    """The input does not match what the method expects. Never continue past this."""


REQUIRED_SETTINGS = ("event_date", "platform", "collection", "band", "instrument_mode", "product",
                     "orbit_direction", "relative_orbit", "scale_m", "crs", "units", "scenes")
_SCENE_DATE = re.compile(r"^S1[ABCD]_.*?_(\d{8})T\d{6}_")


def check_settings(settings: dict[str, Any]) -> dict[str, Any]:
    """The description of where the two scenes came from. Everything in it ends up in the report,
    so nothing is guessed: a missing field stops the run. The dates in the Sentinel-1 scene IDs are
    checked against `event_date`, and the dry scene must be before the event scene."""
    missing = [k for k in REQUIRED_SETTINGS if k not in settings]
    if missing:
        raise S1FloodError(f"export settings are missing: {', '.join(missing)}")
    try:
        date.fromisoformat(str(settings["event_date"]))
    except ValueError:
        raise S1FloodError(f"event_date {settings['event_date']!r} is not YYYY-MM-DD") from None
    scenes = settings["scenes"]
    if not isinstance(scenes, dict) or set(scenes) != {"before", "event"}:
        raise S1FloodError("scenes must have exactly 'before' and 'event' (scene IDs)")
    days = {}
    for role, sid in scenes.items():
        m = _SCENE_DATE.match(str(sid))
        if not m:
            raise S1FloodError(f"cannot read the acquisition date from the {role} scene ID {sid!r}: "
                               "the dates are checked, so an unreadable ID stops the run")
        days[role] = m.group(1)
    if days["event"] != str(settings["event_date"]).replace("-", ""):
        raise S1FloodError(f"event scene {scenes['event']} was acquired on {days['event']}, "
                           f"but event_date is {settings['event_date']}")
    if days["before"] >= days["event"]:
        raise S1FloodError("the 'before' scene must be acquired before the event scene")
    return settings


def utm_crs_of(crs: Any, bounds: tuple[float, float, float, float], name: str) -> str:
    """The raster's UTM CRS, after checking it is the right zone for where the data is.

    Fails if the CRS is not a WGS84 UTM zone, if the data crosses a zone boundary, or if the
    zone of the data is not the zone of the CRS. Areas are only measured in a CRS that passes."""
    epsg = crs.to_epsg() if crs is not None else None
    if epsg is None or not (32601 <= epsg <= 32660 or 32701 <= epsg <= 32760):
        raise S1FloodError(f"{name}: CRS is {crs}, expected a WGS84 UTM zone (EPSG:326xx or 327xx)")
    west, south, east, north = bounds
    to_wgs = Transformer.from_crs(f"EPSG:{epsg}", "EPSG:4326", always_xy=True)
    points = [(west, south), (west, north), (east, south), (east, north),
              ((west + east) / 2, (south + north) / 2)]
    zones = {utm_epsg(*to_wgs.transform(x, y)) for x, y in points}
    if zones != {epsg}:
        raise S1FloodError(f"{name}: data is in UTM zone(s) {sorted(zones)} but its CRS is EPSG:{epsg}. "
                           "Areas would be wrong. Reproject it to the zone of the data first")
    return f"EPSG:{epsg}"


@dataclass(frozen=True)
class Scene:
    path: str
    sha256: str
    db: np.ndarray  # float32, NaN where there is no data
    valid: np.ndarray  # bool
    transform: Affine
    crs: str


@dataclass(frozen=True)
class Params:
    water_vv_db: float
    change_db: float
    method: str
    window_px: int
    enl: float
    min_patch_ha: float
    jrc_permanent_occurrence: float
    max_nodata_share: float
    config_version: str

    @staticmethod
    def from_config() -> "Params":
        cfg = thresholds()
        f = cfg["flood"]
        s = f["s1"]
        if s.get("status") != "unvalidated":
            raise S1FloodError("flood.s1.status must stay 'unvalidated' until someone validates it")
        return Params(
            water_vv_db=float(f["s1_water_vv_db"]), change_db=float(s["change_db"]),
            method=str(s["method"]), window_px=int(s["speckle_window_px"]), enl=float(s["speckle_enl"]),
            min_patch_ha=float(s["min_patch_ha"]),
            jrc_permanent_occurrence=float(f["jrc_permanent_occurrence"]),
            max_nodata_share=float(s["max_nodata_share"]), config_version=str(cfg["version"]))


def sha256_file(path: Path) -> str:
    path = Path(path)
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def read_vv(path: Path, max_nodata_share: float) -> Scene:
    """Read a VV dB raster. Fails on a wrong CRS, band, infinite values or too much nodata."""
    path = Path(path)
    if not path.is_file():
        raise S1FloodError(f"missing file: {path}")
    with rasterio.open(path) as src:
        if src.count != 1:
            raise S1FloodError(f"{path.name}: expected 1 band, found {src.count}")
        crs = utm_crs_of(src.crs, tuple(src.bounds), path.name)
        if src.descriptions[0] != "VV":
            raise S1FloodError(f"{path.name}: band is {src.descriptions[0]!r}, expected 'VV'")
        if abs(abs(src.res[0]) - 10) > 1e-6 or abs(abs(src.res[1]) - 10) > 1e-6:
            raise S1FloodError(f"{path.name}: pixel size is {src.res}, expected 10 m")
        raw = src.read(1).astype("float64")
        nodata, transform = src.nodata, src.transform
    if np.isinf(raw).any():
        raise S1FloodError(f"{path.name}: infinite values")
    valid = np.isfinite(raw)
    if nodata is not None:
        valid &= raw != nodata
    share = 1 - valid.mean()
    if not valid.any():
        raise S1FloodError(f"{path.name}: no valid pixels")
    if share > max_nodata_share:
        raise S1FloodError(f"{path.name}: {share:.1%} nodata, more than the allowed {max_nodata_share:.1%}")
    db = np.where(valid, raw, np.nan).astype("float32")
    return Scene(str(path), sha256_file(path), db, valid, transform, crs)


def lee_filter(db: np.ndarray, valid: np.ndarray, window: int, enl: float) -> np.ndarray:
    """Lee speckle filter in linear power. Statistics use valid pixels only. Nodata stays NaN."""
    if window < 3 or window % 2 == 0:
        raise S1FloodError("speckle window must be an odd number >= 3")
    lin = np.where(valid, 10.0 ** (db.astype("float64") / 10.0), 0.0)
    w = valid.astype("float64")
    n = ndimage.uniform_filter(w, window, mode="nearest")
    n_safe = np.where(n > 0, n, 1.0)
    mean = ndimage.uniform_filter(lin, window, mode="nearest") / n_safe
    mean_sq = ndimage.uniform_filter(lin * lin, window, mode="nearest") / n_safe
    var = np.maximum(mean_sq - mean * mean, 0.0)
    cu2 = 1.0 / enl
    ci2 = var / np.maximum(mean * mean, 1e-30)
    weight = np.clip((ci2 - cu2) / (ci2 * (1 + cu2) + 1e-30), 0.0, 1.0)
    out = mean + weight * (lin - mean)
    with np.errstate(divide="ignore"):
        out_db = 10.0 * np.log10(np.maximum(out, 1e-12))
    return np.where(valid, out_db, np.nan).astype("float32")


def otsu(values: np.ndarray, bins: int = 256) -> float:
    """Otsu threshold of a 1-D sample (diagnostic only, it is not used for the mask)."""
    hist, edges = np.histogram(values, bins=bins)
    centers = (edges[:-1] + edges[1:]) / 2
    w0 = np.cumsum(hist)
    w1 = w0[-1] - w0
    m0 = np.cumsum(hist * centers) / np.maximum(w0, 1)
    m1 = (np.sum(hist * centers) - np.cumsum(hist * centers)) / np.maximum(w1, 1)
    between = w0 * w1 * (m0 - m1) ** 2
    return float(centers[int(np.argmax(between))])


def detect_water(event_f: np.ndarray, before_f: np.ndarray, valid: np.ndarray,
                 water_vv_db: float, change_db: float, method: str) -> np.ndarray:
    """Water mask. Pixels without data in either scene are never water."""
    if method not in ("change_detection", "threshold"):
        raise S1FloodError(f"unknown method {method!r}")
    with np.errstate(invalid="ignore"):
        water = event_f < water_vv_db
        if method == "change_detection":
            water &= (event_f - before_f) < change_db
    return water & valid


def jrc_on_grid(jrc_path: Path, like: Scene, valid: np.ndarray) -> np.ndarray:
    """JRC occurrence (0-100) on the S1 grid (nearest neighbour). Fails if it does not cover
    every valid S1 pixel: a hole is never read as 'no permanent water'."""
    with rasterio.open(jrc_path) as src:
        jrc_crs = utm_crs_of(src.crs, tuple(src.bounds), Path(jrc_path).name)
        if jrc_crs != like.crs:
            raise S1FloodError(f"{Path(jrc_path).name}: CRS is {jrc_crs}, the S1 scenes are in {like.crs}")
        dst = np.full(valid.shape, JRC_NODATA, dtype="uint8")
        reproject(rasterio.band(src, 1), dst, dst_transform=like.transform, dst_crs=like.crs,
                  src_nodata=JRC_NODATA, dst_nodata=JRC_NODATA, resampling=Resampling.nearest)
    holes = int(((dst == JRC_NODATA) & valid).sum())
    if holes:
        raise S1FloodError(f"JRC has no data under {holes} valid S1 pixels")
    return dst


def remove_small_patches(mask: np.ndarray, min_pixels: int) -> np.ndarray:
    labels, n = ndimage.label(mask, structure=np.ones((3, 3), dtype=int))
    if n == 0:
        return mask
    sizes = np.bincount(labels.ravel())
    keep = sizes >= min_pixels
    keep[0] = False
    return keep[labels]


def pixel_area_m2(transform: Affine) -> float:
    return abs(transform.a * transform.e)


def ha(n_pixels: int, transform: Affine) -> float:
    return round(n_pixels * pixel_area_m2(transform) / 1e4, 2)


def build_mask(before: Scene, event: Scene, jrc: np.ndarray, p: Params,
               water_vv_db: float | None = None, change_db: float | None = None,
               method: str | None = None) -> tuple[np.ndarray, dict[str, int]]:
    """Final water mask plus the pixel count after each step."""
    valid = before.valid & event.valid
    before_f = lee_filter(before.db, before.valid, p.window_px, p.enl)
    event_f = lee_filter(event.db, event.valid, p.window_px, p.enl)
    dark = detect_water(event_f, before_f, valid, water_vv_db if water_vv_db is not None else p.water_vv_db,
                        change_db if change_db is not None else p.change_db,
                        method or p.method)
    no_perm = dark & ~(jrc >= p.jrc_permanent_occurrence)
    min_px = (round(p.min_patch_ha * 1e4 / pixel_area_m2(event.transform)))
    final = remove_small_patches(no_perm, min_px)
    return final, {"detected": int(dark.sum()), "after_permanent_water_mask": int(no_perm.sum()),
                   "after_small_patch_removal": int(final.sum())}


def polygons_utm(mask: np.ndarray, transform: Affine) -> list[Any]:
    return [shape(g) for g, v in shapes(mask.astype("uint8"), mask=mask, transform=transform, connectivity=8)
            if v == 1]


def run(before_path: Path, event_path: Path, jrc_path: Path, out_dir: Path,
        settings: dict[str, Any] | None = None) -> dict[str, Any]:
    """`settings` describes the scenes (see REQUIRED_SETTINGS). Without it the September 2024
    export is assumed. The output file names carry settings["event_date"]."""
    settings = check_settings(dict(EXPORT_SETTINGS_2024_09 if settings is None else settings))
    event_date = str(settings["event_date"])
    p = Params.from_config()
    before = read_vv(before_path, p.max_nodata_share)
    event = read_vv(event_path, p.max_nodata_share)
    if before.crs != event.crs or before.transform != event.transform or before.db.shape != event.db.shape:
        raise S1FloodError("the two scenes are not on the same grid")
    valid = before.valid & event.valid
    jrc = jrc_on_grid(jrc_path, event, valid)
    mask, steps = build_mask(before, event, jrc, p)
    event_f = lee_filter(event.db, event.valid, p.window_px, p.enl)

    # Sensitivity: how much the area moves when the thresholds move. Not a validation.
    sens = []
    for wdb in (p.water_vv_db + 2, p.water_vv_db, p.water_vv_db - 2):
        for cdb in (p.change_db + 1, p.change_db, p.change_db - 1):
            m, _ = build_mask(before, event, jrc, p, water_vv_db=wdb, change_db=cdb)
            sens.append({"water_vv_db": wdb, "change_db": cdb, "area_ha": ha(int(m.sum()), event.transform)})
    thr_only, _ = build_mask(before, event, jrc, p, method="threshold")

    out_dir.mkdir(parents=True, exist_ok=True)
    out = np.where(valid, mask.astype("uint8"), MASK_NODATA).astype("uint8")
    with rasterio.open(out_dir / f"s1_flood_mask_{event_date}.tif", "w", driver="GTiff", height=out.shape[0],
                       width=out.shape[1], count=1, dtype="uint8", crs=event.crs,
                       transform=event.transform, nodata=MASK_NODATA, compress="deflate") as dst:
        dst.write(out, 1)
        dst.set_band_description(1, "1 = water (not validated), 0 = dry, 255 = no data")

    polys = polygons_utm(mask, event.transform)
    to_wgs = Transformer.from_crs(event.crs, "EPSG:4326", always_xy=True).transform
    features = []
    for i, poly in enumerate(sorted(polys, key=lambda g: (g.bounds[1], g.bounds[0]))):
        wgs = shapely.transform(poly, lambda c: np.column_stack(to_wgs(c[:, 0], c[:, 1])))
        features.append({"type": "Feature", "id": f"s1-{i:05d}", "geometry": mapping(wgs),
                         "properties": {"area_ha": round(poly.area / 1e4, 4)}})
    poly_ha = round(sum(g.area for g in polys) / 1e4, 2)
    raster_ha = ha(int(mask.sum()), event.transform)
    if abs(poly_ha - raster_ha) > 0.01:
        raise S1FloodError(f"polygon area {poly_ha} ha differs from raster area {raster_ha} ha")
    (out_dir / f"s1_flood_extent_{event_date}.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": features}, separators=(",", ":")) + "\n")

    land = event_f[valid]
    report = {
        "method_version": METHOD_VERSION, "validated": False,
        "note": "No threshold is validated. " + str(settings.get("reference_note", "")),
        "event_date": event_date,
        "export_settings": settings,
        "parameters": {**p.__dict__, "config_file": "config/thresholds.yaml"},
        "inputs": {"before": {"file": Path(before.path).name, "sha256": before.sha256},
                   "event": {"file": Path(event.path).name, "sha256": event.sha256},
                   "jrc": {"file": Path(jrc_path).name, "sha256": sha256_file(Path(jrc_path)),
                           "collection": "JRC Global Surface Water v1.5 occurrence, via EOCube"}},
        "grid": {"crs": event.crs, "shape": list(event.db.shape), "pixel_m": 10,
                 "nodata_pixels": int((~valid).sum()), "nodata_share": round(float((~valid).mean()), 4),
                 "nodata_handling": "kept as nodata (255 in the mask); never filled, never counted as dry"},
        "diagnostics": {"otsu_event_filtered_db": round(otsu(land), 2),
                        "event_filtered_db_percentiles": {str(q): round(float(np.percentile(land, q)), 2)
                                                          for q in (1, 5, 25, 50, 75, 95, 99)}},
        "area_ha": {k: ha(v, event.transform) for k, v in steps.items()},
        "area_ha_threshold_only_method": ha(int(thr_only.sum()), event.transform),
        "final_area_ha": raster_ha, "final_polygons": len(polys),
        "sensitivity": sens,
    }
    (out_dir / "s1_flood_report.json").write_text(json.dumps(report, indent=2, sort_keys=True) + "\n")
    return report


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--before", type=Path, required=True)
    ap.add_argument("--event", type=Path, required=True)
    ap.add_argument("--jrc", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--settings", type=Path, default=None,
                    help="JSON file describing the scenes (event_date, platform, scene IDs, orbit, ...). "
                         "Without it the September 2024 export is assumed")
    a = ap.parse_args(argv)
    try:
        settings = json.loads(a.settings.read_text()) if a.settings else None
        r = run(a.before, a.event, a.jrc, a.out, settings)
    except (S1FloodError, OSError, json.JSONDecodeError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    print(json.dumps({"final_area_ha": r["final_area_ha"], "area_ha": r["area_ha"]}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
