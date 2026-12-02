# Sentinel-1 flood extent for Pechea

Our own flood map from Sentinel-1 radar, so Land Check processes satellite data and does not only
show third-party layers. Issue #25, PRD Review point 1. **Every threshold is unvalidated.**

Code: `landcheck/processing/s1_flood.py` (method) and `landcheck/processing/s1_compare.py`
(comparison with CEMS). Thresholds: `config/thresholds.yaml`, section `flood` (version 0.2).
Tests: `tests/test_s1_flood.py`, `tests/test_s1_compare.py`.

## 1. Earth Engine export settings

Recorded in code as `EXPORT_SETTINGS` and copied into every `s1_flood_report.json`.

| Setting | Value |
|---|---|
| Collection | `COPERNICUS/S1_GRD` (Earth Engine) |
| Product, mode | GRDH, IW |
| Polarization | `VV` only |
| Orbit | relative orbit 109, descending |
| Scenes | before: `S1A_IW_GRDH_1SDV_20240902T042150_20240902T042215_055481_06C4C3_060D`; event: `S1A_IW_GRDH_1SDV_20240914T042150_20240914T042215_055656_06CBAD_DE46` |
| Area | rectangle `27.6159, 45.4607, 27.8670, 45.7384` (WGS84) |
| Scale, CRS | 10 m, `EPSG:32635` |
| Units | dB |
| Already applied by Earth Engine | orbit file, border noise removal, thermal noise removal, radiometric calibration, terrain correction, conversion to dB |
| Not applied by Earth Engine | **speckle filter** (we do it, Section 2) |

Exact export code: `docs/GUIDE_DOWNLOAD_PECHEA_DATA.md`, Steps 2 and 3. Files go in `data/s1/`
(not in Git). The permanent-water file is `data/context/pechea_jrc_occurrence_v1_5_eocube.tif`
(JRC Global Surface Water v1.5 occurrence, from EOCube, 30 m, `EPSG:32635`).

The guide's Earth Engine snippet for JRC uses `JRC/GSW1_4`. The method uses v1.5, the EOCube file.

## 2. Method

Run:

```bash
python -m landcheck.processing.s1_flood \
  --before data/s1/pechea_s1_inainte_2024-09-02.tif \
  --event  data/s1/pechea_s1_inundatie_2024-09-14.tif \
  --jrc    data/context/pechea_jrc_occurrence_v1_5_eocube.tif \
  --out    data/s1_flood
python -m landcheck.processing.s1_compare \
  --mask data/s1_flood/s1_flood_mask_2024-09-14.tif \
  --cems-zip data/cems/EMSR758_AOI03_FEP_PRODUCT_v1.zip --out data/s1_flood/s1_vs_cems_fep.json
```

1. **Read.** Each file must be one band named `VV`, `EPSG:32635`, 10 m pixels. Anything else
   stops the run. Infinite values stop it. More nodata than `max_nodata_share` stops it.
2. **Nodata.** The scenes carry nodata as NaN without a nodata tag (2.0% of pixels, the same in
   both scenes). We keep it as nodata: it is never filled, never counted as dry, and is written as
   255 in the mask.
3. **Speckle.** Lee filter, 5 x 5 pixels, ENL 4.4, applied in linear power. Nodata pixels do not
   enter the local statistics.
4. **Water.** Method `change_detection`: filtered event VV below `flood.s1_water_vv_db`
   (-18 dB) **and** a drop of at least `flood.s1.change_db` (-3 dB) against 2 September. The
   second condition keeps ground that is dark in both scenes (smooth fields, shadow, rivers) out.
   Method `threshold` uses the first condition alone and is reported next to it.
5. **Permanent water.** JRC v1.5 occurrence >= `jrc_permanent_occurrence` (50%) is removed. JRC is
   put on the S1 grid by nearest neighbour. If JRC has a hole under valid S1 pixels, the run
   fails: a hole is never read as "no permanent water".
6. **Small patches.** Patches (8-connected) under `min_patch_ha` (0.5 ha) are removed.
7. **Areas.** Counted on the raster grid, which is metric (`EPSG:32635`, 100 m2 per pixel), and
   checked against the polygon areas. Polygons are written in WGS84.

Output: `s1_flood_mask_2024-09-14.tif` (1 water, 0 dry, 255 no data),
`s1_flood_extent_2024-09-14.geojson` (WGS84 polygons, a plain file, **not yet in the shared layer
format**: that is issue #26) and `s1_flood_report.json` (parameters, input SHA-256, area after each
step, sensitivity table). Otsu on the filtered event image is reported as a diagnostic only.

Not done: terrain filters (`max_slope_deg`, `max_hand_m` in the config are not used), vegetation
and urban masks, the VH band, the second orbit (131).

## 3. First comparison with CEMS First Estimate (14 Sept 2024)

CEMS EMSR758 AOI03 First Estimate is also made from Sentinel-1 of 14 Sept 2024, 04:22. **Agreement
with it is not independent validation.** It only shows whether a simple method reproduces an
expert semi-automatic product. Compared inside the CEMS area of interest, where we have data.

| | Area |
|---|---:|
| Our extent (after JRC mask and patch removal) | 653.7 ha in the compared region (662.8 ha in the whole scene) |
| CEMS First Estimate (`EPSG:32635`) | 1,078.9 ha |
| Both | 625.1 ha |
| Only ours | 28.7 ha |
| Only CEMS | 453.8 ha |

| Metric | Value |
|---|---:|
| Share of our water that CEMS also maps (precision) | 95.6% |
| Share of CEMS water that we find (recall) | 57.9% |
| IoU | 0.564 |

Reading: what we map is almost always in the CEMS polygons, but we miss 42% of CEMS. Our result
is conservative. The area moves a lot with the threshold, so none of these numbers can be quoted
as the flood extent yet:

| Water threshold (dB) | change -2 | change -3 | change -4 |
|---|---:|---:|---:|
| -16 | 1,084 ha | 1,003 ha | 886 ha |
| -18 | 681 ha | 663 ha | 624 ha |
| -20 | 338 ha | 337 ha | 331 ha |

Steps in the base run: 778.8 ha dark with a drop, 720.1 ha after JRC, 662.8 ha after patch
removal. Threshold-only method: 697.5 ha.

Next steps to improve (not done): choose the threshold with a method that does not depend on CEMS
(for example Otsu on a water-balanced sample, or the Delineation product from PAZ, a different
sensor, as a check), add slope and HAND filters, look at the VH band.

## 4. Limits

- Radar misses flooded vegetation and water around buildings, and can mistake smooth surfaces for
  water (PRD 8.3). One image is one moment, not the flood peak.
- A pixel with no water in this map is **not observed as dry**: it is "not mapped", never "safe".
- No result here may be shown to users as a risk level (AGENTS.md rule 3).
