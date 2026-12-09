# Sentinel-1 flood extent for Pechea

Our own flood map from Sentinel-1 radar, so Land Check processes satellite data and does not only
show third-party layers. Issue #25, PRD Review point 1. **Every threshold is unvalidated.**

Code: `landcheck/processing/s1_flood.py` (method) and `landcheck/processing/s1_compare.py`
(comparison with CEMS). Thresholds: `config/thresholds.yaml`, section `flood` (version 0.2).
Tests: `tests/test_s1_flood.py`, `tests/test_s1_compare.py`.

## 1. Earth Engine export settings

These are the settings of the September 2024 event, kept in code as `EXPORT_SETTINGS_2024_09`, the default of `run()`. For any other event they come from a JSON file given with `--settings` (Section 6). They are copied into every `s1_flood_report.json`.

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
`s1_flood_extent_2024-09-14.geojson` (WGS84 polygons, a plain working file, not served by the API;
the served layer is built from the mask, Section 5) and `s1_flood_report.json` (parameters, input SHA-256, area after each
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

## 5. The layer in the pilot dataset (issue #26)

Code: `landcheck/ingest/s1_cells.py`. Tests: `tests/test_s1_cells.py`. It reads the mask and the
report of Section 2 and writes a dataset folder in the shared format (`docs/LAYER_FORMAT.md`):

```bash
python -m landcheck.ingest.s1_cells \
  --mask   data/s1_flood/s1_flood_mask_2024-09-14.tif \
  --report data/s1_flood/s1_flood_report.json \
  --out    datasets/pechea-s1-flood/v1
```

Layer `flood_s1_pechea_20240914`, hazard type `flood_history`, not visible by default. The CEMS
layers stay the default: this one is for comparing with them. The API serves one dataset folder,
so merge this dataset with the CEMS one (`landcheck.ingest.merge_datasets`, issue #65).

**How the mask becomes cells (200 m grid, `galati-utm35n-200m-v1`):**

- The **footprint** is the set of mask pixels that are not nodata (255): inside the scene and with
  data in both scenes. The coverage of the layer is the union of the cells that pass the next step,
  so a click outside it returns `no_coverage`.
- A cell needs at least 50% valid pixels (`min_valid_share`). Thinner cells are left out, never
  written as dry.
- Cell with water: `observed`, `measurement` = water pixels / valid pixels in %, `unit` `%`.
- Cell with valid data and no water: `not_observed`, no measurement.
- `classification` is always null. No Low, Medium or High is given, because the thresholds are
  unvalidated.

The manifest records both scene IDs and their SHA-256, the method version (`s1-flood-0.1+cells-0.1`),
the thresholds version and status, all parameters, the SHA-256 of the mask and the report, the
cell counts and `output_sha256` of the layer file. The ingest stops if the mask and the report do
not come from the same run (water area differs) or if the pixels do not line up with the grid.

Running it again on the same mask and report gives byte-identical layer and coverage files. Only
`created_at` in the manifest changes, as in the other ingests.

**For the analyst.** This is Land Check's own flood map for the 13-14 September 2024 Pechea
flood, from one Sentinel-1 radar scene of 14 September 2024 (04:21 UTC) compared with 2 September.
Each cell shows what share of its valid radar area was mapped as water. Read it as "radar saw
water here on that morning", not as a flood depth, a flood extent for insurance, or a risk level.
Limits:

- The thresholds are unvalidated. The area changes from about 330 ha to about 1,080 ha with them
  (Section 3), so do not quote a total area.
- Our map found 58% of the CEMS First Estimate area, and CEMS is made from the same scene, so the
  match is not independent proof.
- "Not observed" means radar looked and mapped no water. It is not "safe": radar can miss flooded
  vegetation, water between buildings and shallow water.
- One image is one moment, not the flood peak. A cell with a small value may only touch the
  edge of the flooded area.
- Cells without enough valid data are absent and show as no coverage.

## 6. Choosing events and scenes (issue #86)

The method runs on any event, as long as the two scenes fit it. The settings of each event go in a
JSON file (`--settings`) with the event date, the platform, the collection, band, mode, product,
orbit, scale, CRS, units and both scene IDs. The run stops if a field is missing, if the date in
the event scene ID is not `event_date`, or if the dry scene is not before the event scene. The
output files carry the event date (`s1_flood_mask_<date>.tif`), so an event never overwrites another.

**Choosing the event.** Every date needs a source: a Copernicus EMS activation, an ANAR or INHGA
report, or a dated news report. A date no source confirms is not used. If a source gives no exact
day, the event is written with the range the source supports. Sentinel-1 starts in 2014 and is
usable from 2015, so earlier floods cannot be mapped with this method.

**Choosing the scenes.**
- Same satellite track: the same relative orbit and direction for both scenes, and the same
  platform where possible. Different tracks see the ground at a different angle.
- Event scene: the first acquisition after the peak. Flash floods recede in days, so a scene
  several days after the peak can show little water. If the scene came after the water had gone,
  or the map does not look like a flood, stop. Do not lower the thresholds.
- Before scene: a dry acquisition before the rain, as close as possible to the event, in the same
  season if there is a choice.
- Record both scene IDs in the settings. The layer text (`EVENTS` in `landcheck/ingest/s1_cells.py`)
  must say what the map was checked against and how long after the peak the scene is.

**Thresholds stay as they are.** They were set on one September 2024 pair and are unvalidated. Soil
moisture and vegetation differ between seasons, so a map for another season is reported as
unvalidated, with no change to the thresholds. Check the result against the terrain: mapped water
should sit in valley bottoms, not on slopes.

**October 2016** (first extra event). Flood of about 12-13 October 2016. Sources:
[Viața Liberă Galați, 13 October 2016](https://www.viata-libera.ro/prima-pagina/82015-potop-in-comunele-judetului-galati-zeci-de-case-inundate-mii-de-oameni-evacuati-foto-si-video)
(flooding and evacuations at Pechea, Slobozia Conachi and Cuza Vodă, river Suhu above the danger level at 12:00);
[Bursa](https://www.bursa.ro/cod-rosu-de-inundatii-pentru-judetul-galati-42539032)
(INHGA red flood code for Galați County, 12 October 2016);
[Puterea](https://www.puterea.ro/?p=384194) (about 560 houses affected in Pechea and neighbouring communes);
[Europa Liberă](https://romania.europalibera.org/a/comune-judetul-galati-inundatii-programe-investitii-guvern/33126493.html)
(the mayor of Cuza Vodă says 2016 was about 10% of 2024, which fits the small mapped area). Scenes: before `S1A_IW_GRDH_1SDV_20161002T042113_20161002T042138_013306_015354_534D`,
event `S1A_IW_GRDH_1SDV_20161014T042113_20161014T042138_013481_0158DA_20CE`, relative orbit 109,
descending. No CEMS product exists for it, so there is no reference map. The map shows 264 ha of
water, all in the lowest quarter of the terrain, with nothing mapped higher up the valley where the
September 2024 map has water. The scene is 1 to 2 days after the peak. Layer
`flood_s1_pechea_20161014`, not visible by default, in its own dataset,
`datasets/pechea-s1-flood-2016/v1`. The API serves one dataset, so `landcheck.ingest.merge_datasets`
(Section 5) copies the layer into `datasets/pilot-pechea/v3` (#88). `datasets/pechea-s1-flood-2016/v2`
adds its 10 m raster (Section 7) and the #76 legend, and `datasets/pilot-pechea/v4` serves that
version (#127). `datasets/pilot-pechea/v5` adds the ANAR flood-hazard layer and keeps the rest of v4 as it is (#37).

## 7. Full-resolution raster for the PDF map (issues #86, #89)

The PDF export draws a grid layer from its source pixels where the layer has a raster
(`docs/LAYER_FORMAT.md` Section 9, PRD LC-34 and LC-37). For this layer, the source is the 10 m
water mask that Section 5 counts the cells from. `landcheck.ingest.s1_raster` writes a new version
of the dataset with the same layer and cells, plus `rasters/<layer_id>.tif`:

```bash
python -m landcheck.ingest.s1_raster \
  --dataset datasets/pechea-s1-flood/v1 \
  --mask data/s1_flood/s1_flood_mask_2024-09-14.tif \
  --out datasets/pechea-s1-flood/v2
```

- **Same mask:** the mask's SHA-256 must equal the layer's `provenance.mask_sha256`. Otherwise the
  run stops. The mask is not in git (`data/` is ignored). For `pechea-s1-flood/v1`, use the
  `s1_flood_mask_2024-09-14.tif` that Alex regenerated with the same method and shared on
  [#90](https://github.com/AlexFar10/LandCheck/pull/90#issuecomment-7436650396)
  (`s1_flood_2024_mask.zip`). Its SHA-256 must be
  `f4f07dd768102a2b169d8d6386232a08b08edf35d20f1227f1cf81e9a3474eab`. The `--mask` path above is
  only where you unpack it.
- **Classes:** 1 = water mapped, 2 = no water mapped in the scene, 0 = nodata (outside the scene
  footprint, or without data). The colours come from the layer's legend, so the raster adds none.
- **Checked against the cells:** before writing, the raster is turned back into a mask and its
  cells are counted again with Section 5's rule. They must equal the published cells exactly. For
  `pechea-s1-flood/v2` all 15,119 cells match, with 66,277 water pixels (662.77 ha) and 123,663
  nodata pixels, as in v1's provenance.
- **Use v3, not v2.** `pechea-s1-flood/v3` comes from the same command (`--out
  datasets/pechea-s1-flood/v3`) with two changes from #107. Pixels in the 243 cells the layer
  leaves out, under the grid's `min_valid_share`, are nodata (#105): 66,221 water pixels (662.21 ha)
  and 149,597 nodata pixels. The legend is the `coverage_status` one from #76 ("Water mapped in the
  cell", "In the scene, no water mapped"), so the map can colour the cells. The cells and texts
  are the same as v1's. v2 stays published as it was, but its raster breaks the masking rule, so
  `write_dataset` no longer accepts it as input.
- The raster shows where inside a cell the water was mapped. The thresholds are still unvalidated
  (Section 4), so it is not a more accurate flood extent, only the same result without the cells.
