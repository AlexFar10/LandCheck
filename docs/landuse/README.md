# Summer vegetation per cell (issue #28)

A smaller first version of the land-use module, agreed in #28 for M3: one vegetation class per
200 m cell and year from summer NDVI. The full land-use classification is decided at the
December 4 go/no-go (PRD C4).

| Step | Command | Output |
|---|---|---|
| 1. Export summer NDVI on Copernicus Data Space (openEO, needs a free account) | `pip install openeo` then `python docs/landuse/export_ndvi_cdse.py --out data/landuse/cdse` | `data/landuse/cdse/pechea_ndvi_summer_<year>.tif` (not in Git) and `export_record.json` |
| 2. Quick check of one year | `python docs/landuse/check_ndvi.py data/landuse/cdse/pechea_ndvi_summer_2021.tif` | Median NDVI, clear observations |
| 3. Build the dataset | `python -m landcheck.ingest.ndvi_cells --input data/landuse/cdse --out datasets/pechea-landuse/v1` | One grid layer per year, shared layer format |
| 4. Compare with WorldCover 2021 | `python docs/landuse/worldcover_compare.py --worldcover <tile> --dataset datasets/pechea-landuse/v1 --out docs/landuse/worldcover_2021_comparison.md` | Agreement table per class |

Why Copernicus Data Space and not Earth Engine: the free Earth Engine tier is for non-commercial
use, and the demo is shown to insurers (#28). The export masks SCL classes 0, 1, 3, 8, 9, 10 and
11, as AGENTS.md requires.

Check of the exports (December 2-3), median NDVI over the area against the earlier Earth Engine
export (docs/GUIDE_DOWNLOAD_PECHEA_DATA.md Step 9):

| Year | Copernicus Data Space | Earth Engine | Clear observations per pixel (min to max) |
|---|---:|---:|---|
| 2018 | 0.56 | 0.56 | 16 to 27 |
| 2019 | 0.55 | 0.55 | 18 to 30 |
| 2020 | 0.29 | 0.30 | 15 to 27 |
| 2021 | 0.66 | 0.65 | 14 to 29 |
| 2022 | 0.33 | 0.33 | 13 to 27 |
| 2023 | 0.42 | 0.43 | 14 to 29 |
| 2024 | 0.24 | 0.24 | 20 to 30 |
| 2025 | 0.38 | 0.39 | 27 to 40 |

The medians agree within 0.01, so the reflectance offset is applied. Same grid as before: 995 x
1553 pixels of 20 m in EPSG:32635, no empty pixels. A few very dark pixels (water) have NDVI just
below -1 after the offset (minimum -1.21 in 2025). The ingest masks and counts them, and stops if
they are more than 0.1% of a year.

The class boundaries in `config/thresholds.yaml` (`landuse.ndvi_cell`) are unvalidated
placeholders. The classes describe how green a cell was in summer. They are not land-use or crop
types and not risk levels.
