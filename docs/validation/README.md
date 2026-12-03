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
