"""Summer NDVI for Pechea, 2018-2025, from Copernicus Data Space (openEO). Issue #28.

Replaces the Earth Engine export (docs/GUIDE_DOWNLOAD_PECHEA_DATA.md Step 9), because the free
Earth Engine tier is for non-commercial use only. Same area, same grid (20 m, EPSG:32635).

Differences from the Earth Engine version:
- Full SCL mask from the team rule: classes 0, 1, 3, 8, 9, 10, 11 are removed.
- Each year has 2 bands: NDVI (median of clear summer pixels) and CLEAR (number of clear
  observations per pixel). CLEAR lets the classification leave out cells with too few
  clear pixels (no_coverage), instead of guessing.

Run (needs a free account on https://dataspace.copernicus.eu):
    pip install openeo
    python export_ndvi_cdse.py --out data/landuse/cdse
The first run opens a browser page to log in. Each year is one batch job, about 5-15 minutes.
Output: data/landuse/cdse/pechea_ndvi_summer_<year>.tif (not in Git).
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

import openeo

BACKEND = "openeo.dataspace.copernicus.eu"
# Same box as the Earth Engine export (docs/GUIDE_DOWNLOAD_PECHEA_DATA.md, var zona), lon/lat.
AOI = {"west": 27.6159, "south": 45.4607, "east": 27.8670, "north": 45.7384, "crs": "EPSG:4326"}
YEARS = range(2018, 2026)
SCL_INVALID = (0, 1, 3, 8, 9, 10, 11)  # no data, saturated, shadow, cloud x3, snow
MAX_SCENE_CLOUD = 60                   # same scene filter as the Earth Engine version
RESOLUTION_M = 20
CRS_EPSG = 32635                       # UTM 35N, the zone of Pechea (config/grid.yaml)


def summer_ndvi(con: openeo.Connection, year: int) -> openeo.DataCube:
    cube = con.load_collection(
        "SENTINEL2_L2A",
        spatial_extent=AOI,
        temporal_extent=[f"{year}-06-01", f"{year}-09-01"],  # end is exclusive: June-August
        bands=["B04", "B08", "SCL"],
        max_cloud_cover=MAX_SCENE_CLOUD,
    )
    cube = cube.resample_spatial(resolution=RESOLUTION_M, projection=CRS_EPSG, method="near")
    scl = cube.band("SCL")
    invalid = scl == SCL_INVALID[0]
    for c in SCL_INVALID[1:]:
        invalid = invalid | (scl == c)
    # ndvi(target_band=...) appends NDVI to B04 and B08, so keep only the NDVI band.
    ndvi = (cube.filter_bands(["B04", "B08"]).mask(invalid)
            .ndvi(nir="B08", red="B04", target_band="NDVI").filter_bands(["NDVI"]))
    median = ndvi.reduce_dimension(dimension="t", reducer="median")
    clear = (ndvi.reduce_dimension(dimension="t", reducer="count")
             .rename_labels("bands", target=["CLEAR"], source=["NDVI"]))
    return median.merge_cubes(clear)


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", type=Path, default=Path("data/landuse/cdse"))
    ap.add_argument("--years", type=int, nargs="*", default=list(YEARS))
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)

    con = openeo.connect(BACKEND).authenticate_oidc()
    record = {"backend": BACKEND, "collection": "SENTINEL2_L2A", "aoi": AOI,
              "scl_invalid": SCL_INVALID, "max_scene_cloud": MAX_SCENE_CLOUD,
              "resolution_m": RESOLUTION_M, "crs": f"EPSG:{CRS_EPSG}", "files": {}}
    for year in a.years:
        path = a.out / f"pechea_ndvi_summer_{year}.tif"
        if path.exists():
            print(f"{year}: {path} exists, skipped")
        else:
            print(f"{year}: starting batch job (5-15 minutes)...")
            summer_ndvi(con, year).execute_batch(
                outputfile=str(path), out_format="GTiff", title=f"landcheck ndvi {year}")
        record["files"][path.name] = sha256(path)
        print(f"{year}: {path} sha256 {record['files'][path.name]}")
    (a.out / "export_record.json").write_text(json.dumps(record, indent=2) + "\n")
    print("written", a.out / "export_record.json")


if __name__ == "__main__":
    main()
