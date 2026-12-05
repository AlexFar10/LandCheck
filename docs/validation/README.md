# Validation of the pilot flood dataset (`pilot-pechea/v1`)

Issue #51 (LC-22). PRD Section 18.3. Run on December 2, 2026, on `dev` (dataset code commit `6fbb859`).

## How to run

From the repository root, with the three CEMS ZIPs from PRD Section 7.3 in `data/raw/cems/` (not in Git):

```bash
pip install -e ".[dev,ingest]" matplotlib
python docs/validation/validate_cems.py --raw data/raw/cems --out docs/validation/cems_v1.json
python docs/validation/visual_check.py --raw data/raw/cems --out docs/validation/visual
```

`validate_cems.py` exits with code 1 if any check fails.

## Results

| Check (PRD 18.3) | FEP | DEL | MONIT01 |
|---|---|---|---|
| 1. ZIP SHA-256 matches Section 7.3 | Pass | Pass | Pass |
| 2. Feature count matches Section 7.2 | 108 / 108 | 131 / 131 | 237 / 237 |
| 3. Area in EPSG:32635 (ha) | 1,078.6 | 866.7 | 427.4 |
| 3. Area change from geometry repair | 0.0% | 0.0012% | 0.0% |
| 4. All geometries valid, inside WGS84 bounds | Pass | Pass | Pass |
| 5. 10 random features vs the original product, IoU (min to max) | 0.9990 to 0.9998 | 0.9978 to 0.9998 | 0.9935 to 0.9989 |
| 6. 3 features drawn over the original polygon | Match | Match | Match |
| 7. API returns the dataset values for the same 10 features | 0 mismatches | 0 mismatches | 0 mismatches |
| 8. Sentinel-1 extent (C5) | Not built yet (PR #43) | | |

Full values and the sample IDs (seed `20261202`) are in `cems_v1.json`. The visual sample (seed `3`) is in `visual/chosen.json`, with one image per feature.

## Notes

- **Why IoU is not exactly 1.** The ingest snaps coordinates to 1e-6 degrees, about 0.1 m (`GRID` in `landcheck/ingest/cems.py`), so that the output is identical on every run. On small polygons this moves a little area. MONIT01 has the most small polygons, so it has the lowest values. The pass threshold is 0.99 (at most 1% of a polygon changed by rounding). No mismatches were found beyond this rounding.
- **Check 7 covers the API, not the UI.** The UI part of check 7 is covered by `web/src/RealLayer.test.tsx` (PR #60), which tests that the map shows API values only.
- **On `dev` the API serves the sample fixture by default.** The real dataset is served only when `LANDCHECK_DATASET_DIR` points to `datasets/pilot-pechea/v1`. PR #49 changes this.
- These checks show that the app serves the CEMS data unchanged. They do not show that CEMS itself is accurate.

## Ground stability layer (EGMS, `pilot-pechea/v2`)

Run on December 5, 2026, on `dev`, with the original tiles from the EGMS download. Layer `ground_egms_ortho_vertical_2020_2025` (Galați city, 2,289 cells).

```bash
python docs/validation/validate_egms.py --out docs/validation/egms_v2.json
# with the original EGMS U tiles (not in Git), as .csv or the .zip downloads:
python docs/validation/validate_egms.py --raw data/egms/galati --out docs/validation/egms_v2.json
```

| Check | Result |
|---|---|
| A. Each zone equals the median in the layer's cells file, at least 2 points per zone, counts match the manifest, cells file checksum | Pass (2,289 zones, 550 cells left out with fewer than 2 points) |
| B. Recomputed from a second extract of the same EGMS points (`datasets/pilot-pechea/ground/`, a different ingest), on the 123 cells where both cover | Pass, 123 of 123 cells, same point count, largest difference 0.00 mm/year |
| C. API returns the dataset values for 10 random zones | 0 mismatches |
| D. SHA-256 of the original EGMS tiles (E56N26, E57N26, vertical, 2020-2025) | Pass, both equal the layer provenance |
| E. 10 random cells and the demo cell `E580800_N5031800` recomputed from the original tiles, and demo point `40WKPSGf2W` (-17.4 mm/year) found in that cell | Pass, 11 of 11 cells with the same point count, median, min and max; demo cell -4.20 mm/year from 5 points; demo point -17.4 mm/year in that cell |

Sample from check B (seed `20261205`, all in `egms_v2.json`):

| Cell | Points | Layer (mm/year) | Recomputed (mm/year) |
|---|---|---|---|
| E573400_N5039400 | 2 | -3.05 | -3.05 |
| E573800_N5042200 | 4 | -1.15 | -1.15 |
| E574800_N5050600 | 3 | -0.90 | -0.90 |
| E573400_N5041400 | 2 | -1.90 | -1.90 |
| E574800_N5051200 | 2 | -1.30 | -1.30 |

Notes:
- Check B only covers the western edge of the city, where the Pechea extract overlaps. Both extracts come from the same EGMS tiles, so B shows that the per-cell step is right, not that the tiles are the right ones. Check D does that.
- These checks show that the app serves the EGMS values unchanged. They do not show that EGMS itself is accurate.
