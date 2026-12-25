# Platform audit: what must change to ingest and serve Galați County

Date: 2026-12-24. Code audited: `dev` at commit `f35c1b8`, before the county work.
Nothing in the repository was changed. Scratch scripts and generated data live outside the repo.

Question: what must change so the app can ingest and serve data for the whole of Galați County instead of the Pechea pilot?

## 0. Short answer

1. **The grid already covers the county.** `galati-utm35n-200m-v1` contains every part of the county, with 6 to 11 km to spare on each side. The county is **111,572 cells** (at least half inside the GISCO outline), against 241,449 cells in the grid envelope and about 15,100 in the Pechea pilot box. No new grid is needed (Section 2).
2. **The API and the web app serve a county layer without code changes to the format.** The loader accepted every synthetic county layer, and the API answered every route (Section 4). The limits are size and time, not correctness.
3. **Every ingest module is pinned to Pechea in code**, in different ways: constants, pinned checksums, file-name regexes, text tables and bounding boxes. None takes an area polygon. Five need edits and three need only parameters (Section 1).
4. **One county grid layer is about 65 to 68 MB of GeoJSON** (3.0 to 3.4 MB gzipped). That is under GitHub's 100 MiB file limit and over its 50 MiB warning. 30 to 60 such layers are 2 to 4 GB per dataset version, and every new version rewrites all of it (Section 3).
5. **Startup is the main API cost.** The API reads every layer into RAM at start. Loading took about 5.5 s per layer on the test machine, so 16 layers took 88 to 110 s, and 30 to 60 layers would take about 3 to 7 minutes (extrapolated). The Docker health check gives up after about 105 s (Section 4).
6. **The web app works with a few more layers, but it has Pechea copy in about 12 places, three fixed section pages, and no way to cope with 30 to 60 layers** (Section 5).

All timings below come from one Linux machine with Python 3.14.4 that was busy with other work, so they are noisy and probably pessimistic. Memory use was deliberately not measured.

## 1. Pilot-specific code (question 1)

### 1.1 Baseline

```bash
cd <worktree> && python3 -m venv --copies .venv && . .venv/bin/activate
nice -n 10 pip install -e ".[dev]"
nice -n 10 pytest -q -rs          # 872 passed, 5 skipped, 10 warnings in 170 s (two runs: 172 s and 170 s)
```

The 5 skips are tests that need data not in git: the raw CEMS ZIPs (`tests/test_ingest_cems.py:46,64,72`), the national ANAR ZIP (`tests/test_ingest_anar.py:177`) and the NDVI raster (`tests/test_landuse.py:70`). So the CEMS and ANAR ingests are **never checked against their real packages in CI**. The run used Python 3.14.4; the Dockerfile and AGENTS.md use 3.12. The warnings are the deprecated `shapely.ops.transform`.

### 1.2 Dataset ids, versions, layer ids, file names

| Where | What is pinned | For another area |
|---|---|---|
| `landcheck/ingest/cems.py:34-35` | `DATASET_ID = "pilot-pechea"`, `DATASET_VERSION = "v1"`, written into the manifest at `:327` | Must become arguments. A second county run would overwrite the same id. |
| `landcheck/ingest/anar.py:51-52` | `DATASET_ID = "pechea-anar-flood"`, `"v1"`, written at `:324` | Same. |
| `landcheck/ingest/egms.py:33` | `DATASET_ID = "egms-ortho-l3-pechea"` | Legacy point cutter for `modules/ground.py`. Not used by the API. |
| `landcheck/ingest/egms_cells.py:698`, `ndvi_cells.py:313`, `s1_cells.py:413`, `merge_datasets.py:154` | Id and version come from the `--out` path (`datasets/<id>/<version>`) | Already area-free. |
| `landcheck/ingest/ndvi_cells.py:55,135,142` | Input must be named `pechea_ndvi_summer_<year>.tif` | One regex and two messages. |
| `docs/landuse/export_ndvi_cdse.py:79` | Writes `pechea_ndvi_summer_<year>.tif` | Rename. |
| `landcheck/ingest/s1_cells.py:312` | `layer_id = f"flood_s1_pechea_{date}"` | Layer id carries the area. The web tests and `tests/test_limits.py:24` use this id. |
| `landcheck/ingest/cems.py:40-44,76-114` | Three layer ids `flood_emsr758_aoi03_*`, package names, SHA-256 pins, byte sizes, expected polygon counts (108, 131, 237) | A table keyed to one activation and one AOI. |
| `landcheck/ingest/anar.py:65-71` | `PACKAGE`, `PACKAGE_SIZE = 454_227_583`, `EXPECTED_SOURCE_FEATURES = 535` | National package, so these stay valid for any area. |
| `landcheck/ingest/egms_cells.py:531` | Layer id `ground_egms_ortho_vertical_{release}` | Area-free. |
| `landcheck/ingest/ndvi_cells.py:207` | Layer id `landuse_ndvi_summer_{year}_v1` | Area-free. |

### 1.3 Bounding boxes and areas

| Where | Value | Meaning |
|---|---|---|
| `landcheck/ingest/anar.py:75` | `PILOT_BBOX = (27.611409, 45.389235, 28.211367, 45.740491)` | Used to read (`:91`) and clip (`:119`, `:213`) the polygons. `run()` (`:309-321`) calls `build_layer(gdf, total)` without a bbox and the CLI has no bbox flag, so the pilot box cannot be changed from the command line. |
| `landcheck/processing/s1_flood.py:67` | `area_rectangle_wgs84: [27.6159, 45.4607, 27.8670, 45.7384]` inside `EXPORT_SETTINGS_2024_09` (`:56-87`), used as the default when `--settings` is missing (`:319`) | Record of the Earth Engine export of the 2024 event. |
| `landcheck/processing/s1_flood.py:48` | `PILOT_CRS = "EPSG:32635"`, `:66-69` | Written into the report. The data is checked against its zone (`utm_crs_of`), so this is a label. |
| `docs/landuse/export_ndvi_cdse.py:30` | `AOI = {west 27.6159, south 45.4607, east 27.8670, north 45.7384}`, `YEARS = range(2018, 2026)` (`:31`) | The NDVI export box. |
| `landcheck/ingest/cems.py:36` | `METRIC_CRS = "EPSG:32635"` | A zone is hard-coded in a shared module, which AGENTS.md forbids. It happens to be right for the county. |
| `landcheck/ingest/egms_cells.py:394-412, 761` | `--bbox west,south,east,north`, default "whole grid" | Rectangle only. |
| `config/grid.yaml` | Envelope extent | Fine (Section 2). |

No ingest module takes an area as a polygon. Every "area" is a rectangle, a pin, or the extent of the grid. `grid.yaml:15-16` and `docs/LAYER_FORMAT.md` Section 6 say to clip to an official boundary "once one is pinned". No code does that yet.

### 1.4 EVENTS tables and texts that name Pechea

| Where | Content |
|---|---|
| `landcheck/ingest/s1_cells.py:57-92` | `EVENTS`: two entries, `2024-09-14` ("the 13-14 September 2024 flood near Pechea", sensitivity "about 330 to 1,080 ha", a CEMS comparison) and `2016-10-14` ("the October 2016 flood near Pechea"). `build()` raises `S1CellsError` for any other event date (`:296-300`). Each new flood needs a hand-written entry. |
| `landcheck/ingest/cems.py:51,229` | Attribution "[EMSR758] Pechea (AOI03)" and meaning "near Pechea, Galati". |
| `landcheck/ingest/cems.py:48-53` | The citation format CEMS requires, one per product. |
| `landcheck/processing/s1_flood.py:5-7,56-87` | Docstring file names `pechea_s1_*`, and the 2024 scene ids, orbit 109, Earth Engine settings. |
| `landcheck/api/config.py:25` | Comment says the image serves `pilot-pechea/v4` (it serves `v5`). |
| `landcheck/modules/flood.py:43`, `flood_context.py:29-32`, `ground.py:35-36`, `landuse.py:32-33` | Default paths into `datasets/pilot-pechea/...` and `pechea_*` file names. These modules are stubs the API does not call (AGENTS.md "Current state"), but `pipeline.py` and their tests still use them. |
| `docs/landuse/*.py`, `docs/landuse/README.md`, `docs/GUIDE_*PECHEA*`, `docs/GHID_SCRIPTURI_PECHEA.md` | Pechea commands and file names. |

### 1.5 Map centre, zoom, search and geocode bounds

| Where | Value |
|---|---|
| `web/src/basemap.ts:3-5` | `PILOT_CENTER = [27.8, 45.63]`, `PILOT_ZOOM = 11`, used at `web/src/MapView.tsx:10,172-173`. |
| `landcheck/api/geocode.py:23,64` | `COUNTRY_CODE = "ro"` only. There is **no bounds or proximity hint** to the geocoder. It returns up to 5 matches (`RESULTS_LIMIT`) and the API keeps the first one inside the data (`main.py:371`). Nothing else is pinned. |
| `landcheck/api/models.py:221`, `web/src/types.ts:134`, `web/src/SearchBox.tsx:71,129` | The API field is called `in_pilot` (PRD 12.13). Renaming it is a contract change: PRD, backend and frontend in one PR (AGENTS.md). |
| `web/src/copy.ts:27,30` | Examples "45.61, 27.80". |

For the county, the bounding box is 27.2276, 45.3913, 28.2114, 46.1631 (WGS84, from the GISCO outline) and its centre is about 27.72 E, 45.78 N. The current default centre (Pechea) is inside the county. A map 1,000 by 800 px needs about zoom 9 to show all of it (computed from the bbox, not tested in a browser), and the vector tiles start at zoom 8 (`landcheck/api/tiles.py:30`).

### 1.6 Summary texts, Dockerfile, environment

| Where | Pilot content |
|---|---|
| `Dockerfile:60` | `ENV LANDCHECK_DATASET_DIR=/app/datasets/pilot-pechea/v5`. |
| `Dockerfile:55` | `COPY datasets ./datasets` copies every dataset folder and every old version (about 494 MB, of which `v5` is 111 MB). |
| `Dockerfile:64-65` | Health check: start period 30 s, interval 15 s, 5 retries. |
| `docs/PRD.md` Sections 5, 7.2, 7.3, 11.5 (default `datasets/pilot-pechea/v5`), 12.13 | Pilot decision, layer table, pins, default dir, `in_pilot`. |
| `README.md`, `AGENTS.md` | "Pilot zone: Pechea", "serves `datasets/pilot-pechea/v5` with 15 layers". |
| `web/index.html:13,21,27,35` | Description and Open Graph text "an area in Pechea, Galați County", "Pilot: Pechea". |
| `web/public/privacy.html:34`, `terms.html:39` | "a pilot area around Pechea, Galați County". |
| `web/src/copy.ts:64-66`, `AppMenu.tsx:94,289-294`, `pages/SectionPage.tsx:89` | Menu card "Pilot area: Pechea, Galați County". |
| `web/src/SignIn.tsx:79`, `web/src/tourSteps.ts:19` | "Pilot: Pechea, Galați County", "the Pechea pilot area". |
| `landcheck/api/summary.py` | No Pechea text. `/api/v1/summary` is computed from the served data. |

### 1.7 Tests that pin pilot values

| Test | What it pins |
|---|---|
| `tests/test_pilot_dataset.py:20-27` | Reads `datasets/pilot-pechea/v1` and asserts layer ids, feature counts 108/131/237, default layer `flood_emsr758_aoi03_del_v1`. |
| `tests/test_api_contract.py:113-115,235-240` | Runs the contract on `pilot-pechea/v1` and `pechea-s1-flood/v3`. |
| `tests/test_limits.py:23-24` | `pechea-s1-flood/v3`, layer `flood_s1_pechea_20240914`. |
| `tests/test_merge_datasets.py:18,34` | `pilot-pechea/v1` as input (103 mentions of Pechea or pilot). |
| `tests/test_grid.py:25-26,60-64,133-144` | `PECHEA_BBOX`, a cell near Pechea, "the extent covers the pilot and Galați city", and literal extents. Adding a second grid is fine. Changing `galati-utm35n-200m-v1` breaks these on purpose. |
| `tests/test_api.py:27-30,129-173` | A pilot bbox over the sample fixture, Timișoara as "outside". |
| `tests/test_ingest_cems.py`, `test_ingest_anar.py`, `test_ingest_ndvi_cells.py`, `test_s1_cells.py`, `test_s1_raster.py` | Pinned checksums, 535 ANAR polygons, `pechea_ndvi_summer_*` names, `EVENTS`. |
| `web/src/basemap.test.ts:11-22`, `motion.test.ts:31-47`, `seo.test.ts:48`, `App.test.tsx`, `SearchBox.test.tsx`, `sharedPlace.test.ts`, `RealLayer.test.tsx` | Pechea coordinates and the text "Pechea, Galați County". |

All of these read the **old dataset folders** in `datasets/`. Keep those folders in the repo, or the test suite fails. Any county dataset needs its own tests that do not rely on real data (tests must not need network or credentials).

### 1.8 What each ingest and processing module needs to run for any area

| Module | Takes now | Needs for any area |
|---|---|---|
| `ingest/cems.py` | `--raw <dir with 3 pinned ZIPs>`, `--out` | A table of activation, AOI, product, date, sensor, checksum, size, expected count, one row per product; dataset id and version; the area wording in `attribution()` and `layer_meta()`. Today only EMSR758 AOI03 can run. |
| `ingest/anar.py` | `--raw <dir with NZ_HazardArea_1_Ciclul2.zip>`, `--out` | An AOI as a bbox or, better, the county polygon; dataset id and version. The national package is already the source, so no new download. |
| `ingest/egms.py` | `--raw`, `--coverage <coverage.geojson>`, `--out CSV` | Only for the legacy module `ground.py`. Skip for the county. |
| `ingest/egms_cells.py` | `--input` (U tiles), `--out`, `--bbox` (default whole grid) | **Four tiles for the county** (see Section 2.3). Already area-free. Needs a county polygon instead of a rectangle if cells outside the county must be dropped. |
| `ingest/ndvi_cells.py` | `--input` (one GeoTIFF per year with bands `NDVI`, `CLEAR` in the grid CRS), `--out` | Rename the regex (`:55`). It reads a whole raster as arrays (`:146-188`), so a county-sized 20 m raster (3,840 x 4,270 px for the county bbox) needs a check that it still fits. |
| `ingest/s1_cells.py` | `--mask`, `--report`, `--out` | A new `EVENTS` entry per flood (`:57-92`) and a layer id without "pechea" (`:312`). |
| `ingest/s1_raster.py` | `--dataset`, `--mask`, `--out` | Already area-free (takes names from the source dataset). |
| `ingest/merge_datasets.py` | `--input` datasets, `--out` | Area-free. Rewrites every layer of every input into a new version. |
| `processing/s1_flood.py` | `--before`, `--event`, `--jrc` rasters, `--out`, `--settings` | One before/event pair and JRC raster on one UTM grid. The code never checks how many Sentinel-1 scenes cover the county. A county event may need a mosaic made before this step. This is **not verified**. |
| `processing/s1_compare.py` | `--mask`, `--cems-zip`, `--out` | Area-free. Compares with one CEMS ZIP. |
| `docs/landuse/export_ndvi_cdse.py` | `--out`, `--years`; fixed `AOI` | Replace `AOI` (`:30`) by an argument. A 20 m export of the county bbox is 16.4 million pixels (computed), larger than the pilot box. Whether the Copernicus Data Space batch job accepts it is not tested. |
| `docs/landuse/check_ndvi.py`, `worldcover_compare.py` | One file, one dataset | Pechea reference values in comments. |

## 2. The grid (question 2)

### 2.1 County outline used

Source: Eurostat GISCO, NUTS 2024, scale 1:1 million, EPSG:4326 GeoJSON, level 3, feature `RO224` (Galaţi). Downloaded for this measurement only, into the scratch folder:

```bash
curl -o nuts3.geojson https://gisco-services.ec.europa.eu/distribution/v2/nuts/geojson/NUTS_RG_01M_2024_4326_LEVL_3.geojson
# SHA-256 of the 27.6 MB file: 2f298a6546e022126b1d7666fc0d5ac549aa0239f3fdb2521051d203dcba1a1c
```

The outline is a MultiPolygon with area 4,462.4 km² in EPSG:32635. It is a generalised line (1:1 million), so a cell count from the real boundary will differ a little at the edges. This is only a measurement outline, not a pinned boundary for production. The pilot docs already use GISCO LAU 2024 for the Galați municipality (PRD 5.1), so a GISCO LAU or NUTS boundary at a larger scale is the natural source to pin.

### 2.2 Result

Command (project into the grid CRS, count cells whose intersection area with the county is at least 50% of 200 m x 200 m):

```bash
nice -n 10 python -I scripts/grid_count.py RO224_NUTS2024_01M.geojson county_cells.npy   # 0.5 s
```

| Measure | Value |
|---|---|
| Grid `galati-utm35n-200m-v1`, extent 511400, 5016200, 602000, 5122800 | 453 x 533 = **241,449** cells |
| Cells with any overlap | 112,810 (110,293 fully inside, 2,517 on the boundary) |
| **Cells with at least half their area inside** | **111,572** (46.2% of the envelope) |
| Same, equivalent to area | 111,559.7 cells x 4 ha = 4,462.4 km² |
| Pechea pilot box (`LAYER_FORMAT.md` Section 6) | about 15,100 cells. The county is about 7.4 times that. |

Is every part of the county inside the grid extent? **Yes.** The county bbox is 517,618 to 594,694 E and 5,026,893 to 5,112,526 N. The area outside the extent is 0.0 m². The margins between the county bbox and the extent are 6.2 km west, 10.7 km south, 7.3 km east and 10.3 km north. A generalised line cannot hide that. All 111,572 kept cells are inside the extent. The whole county is in UTM zone 35N (27.2 to 28.2 E).

A cell's membership in the layer is decided by the source's valid data (`min_valid_share`, `grid.py:cell_zone`), not by the county. A boundary cell at 50% county overlap is a separate policy, and **no code decides it today**.

### 2.3 EGMS tiles for the county

`egms_cells.py:14-16` says the tiles E56N26 and E57N26 cover "most of the county but not its northern edge". Measured with the same outline projected to EPSG:3035 (tile = 100 km square, `scripts/egms_tiles.py`):

| Tile | Share of county area |
|---|---|
| E56N26 | 47% (2,110 km²) |
| E56N27 | 21% (926 km²) |
| E57N26 | 27% (1,189 km²) |
| E57N27 | 5% (240 km²) |

So 74% is covered by the two tiles in the docstring. **All four tiles are needed** for the whole county. The docstring says two tiles are about 230 MB, so the four are a larger download (not measured).

## 3. Data size (question 3)

### 3.1 How the layers were built

Synthetic values on all 111,572 county cells, using the repo's own `grid_layer` and `write_dataset` (`landcheck.grid`, `landcheck.dataset_files`):

- **Measurement layer** (NDVI-like): every cell `observed`, a class and a measurement with unit.
- **Detection layer** (flood-like): 8% of cells `observed` with a `%` value, the rest `not_observed`.

```bash
nice -n 10 python -I scripts/q3_sizes.py      # builds both, gzips, builds the rasters
```

### 3.2 Layer GeoJSON

| One county layer | Bytes | MiB | gzip level 4 (what the API uses, `main.py:70`) | gzip 6 | gzip 9 |
|---|---:|---:|---:|---:|---:|
| NDVI-like (606 bytes per zone) | 67,603,483 | 64.5 | 3,360,966 | 3,098,294 | 3,029,742 |
| Flood-like (580 bytes per zone) | 64,665,776 | 61.7 | 3,059,342 | 2,870,832 | n/a |
| Layer coverage polygon (one per layer, in `coverage.geojson` and `/api/v1/layers`) | 53,931 | | | 15,807 | |

Build time on the test machine: `grid_layer` 8.0 to 12.9 s per layer (the first run was 12.9 s, later runs 8.0 to 9.7 s), `canonical_json` 2.5 s, `write_dataset` 2.4 to 5.3 s. `grid_layer` computes every cell polygon one at a time (`grid.py` `cell_geometry`) and then a `unary_union` of all cells, which is where the time goes.

For comparison, the pilot (same machine, `datasets/pilot-pechea/v5`): 15 layers, 157,827 zones, 111.4 MB of GeoJSON, one NDVI layer 10.7 MB for 15,598 cells.

### 3.3 Rasters (uint8, DEFLATE, the repo profile `compress="deflate"`, one band, nodata 0)

The county bbox on the grid is 7,680 x 8,540 px at 10 m (**65.6 million pixels**) and 3,840 x 4,270 px at 20 m (**16.4 million**). Pixels outside the county are nodata. The size depends on the content, which is unknown for real data, so three synthetic cases bound it:

| Raster | A class per cell, nothing else | 20% of pixels random class | Every pixel random (worst) |
|---|---:|---:|---:|
| 10 m, 3 classes (NDVI-like) | 1.65 MB | 7.56 MB | 10.81 MB |
| 20 m, 3 classes | 0.60 MB | 2.05 MB | 2.73 MB |

Flood-like, 2 classes: 10 m 0.83 MB (a class per cell) and 2.57 MB (plus 5% random); 20 m 0.29 and 0.72 MB.

The real pilot rasters are 49,340 and 59,976 bytes for about 6.2 million 10 m pixels (`datasets/pilot-pechea/v5/rasters/`), so a real flood mask compresses far better than my noisy cases. Scaled by pixel count to the county that is roughly 0.5 to 0.6 MB per flood raster (computed, not measured). Rasters are small next to the GeoJSON.

### 3.4 Against GitHub's limits (docs read on 2026-12-24)

| Limit | Value | County layer |
|---|---|---|
| Single file blocked | larger than 100 MiB (104.9 MB) | 61.7 to 64.5 MiB, **under** |
| Git warning | file larger than 50 MiB | **over** (a warning, the push succeeds) |
| Repository size guidance | ideally under 1 GB, strongly under 5 GB | see below |
| Git LFS (GitHub Free) | 10 GiB storage, 10 GiB bandwidth | see below |
| Release asset | each file under 2 GiB, no total limit | see below |

Numbers for a whole dataset version, if every layer is a full-county grid layer (an upper bound, since source-polygon layers such as CEMS are small):

| Layers | Raw GeoJSON (working tree) | gzip 4 | gzip 6 (a proxy for git's zlib) |
|---|---:|---:|---:|
| 1 | 67.6 MB | 3.4 MB | 3.1 MB |
| 16 (the API test set) | 1.08 GB | 53.8 MB | 49.6 MB |
| 30 | 2.03 GB | 100.8 MB | 92.9 MB |
| 60 | 4.06 GB | 201.6 MB | 185.9 MB |

The raw working tree passes 1 GB at about 15 layers (1 GB / 67.6 MB).

### 3.5 Against the current repo

- Tracked files at `HEAD`: 514.0 MB, of which `datasets/` is **494.3 MB** (472 MB on disk). `datasets/pilot-pechea/` alone is 338 MB over its five versions.
- The git object store: 103.2 MiB of loose objects and 3.7 MiB in packs (`git count-objects -vH`).
- **Every new dataset version rewrites every layer file.** Each zone repeats `dataset_version` (LAYER_FORMAT Section 3), so a layer's bytes change with the version. In the repo, `pilot-pechea/v3`, `v4` and `v5` and `pechea-landuse/v1` each hold the 8 NDVI layers (about 86 MB) as different bytes, and git cannot share them. Only 20.5 MB of `datasets/` is byte-identical duplicates. At county scale a new version of a 30-layer dataset adds about 93 MB to the git history (gzip 6 proxy), and 2 GB to the working tree.
- The Docker image copies all of `datasets/` (`Dockerfile:55`), the old versions included.

### 3.6 Storage options (no recommendation)

| Option | What it means in numbers | What it costs in the code or process |
|---|---|---|
| Commit the GeoJSON as it is | 61.7 to 64.5 MiB per file (warning above 50 MiB). 30 layers: 2.0 GB working tree, about 93 MB added to history per version. 60 layers: 4.1 GB and about 186 MB per version | Nothing. The warning shows on every push of a layer. |
| Git LFS | GitHub Free: 10 GiB storage and 10 GiB bandwidth. 30 layers x 67.6 MB = 1.89 GiB per version, so about 5 versions fit. A fresh clone downloads 1.89 GiB, so about 5 clones or CI runs per bandwidth period. At 60 layers: 3.78 GiB, about 2 versions and 2 clones (computed from file sizes) | LFS on the build (Coolify) and CI. |
| Release assets | Each file under 2 GiB, no total limit. A tar of 30 layers is about 2.03 GB, which is just under; 60 layers need splitting. Gzipped, 100 to 200 MB | A download step with a pinned SHA-256 in the Dockerfile or deploy. |
| Data outside git (a volume or object storage), only manifests and checksums in git | Git holds the manifest (about 58 KB for the pilot v5) and `coverage.geojson` (2.7 MB for the pilot) | The API already loads from a folder (`LANDCHECK_DATASET_DIR`). `AGENTS.md` says "Never edit code on the VPS": data is not code, but a deploy step is new. |
| Store layers gzipped | 3.4 MB per layer (gzip 4). 30 layers: 101 MB, 60: 202 MB, under both limits | Loader, writer and checksum changes in `dataset.py`, `dataset_files.py` and `LAYER_FORMAT.md`. Not done today. |
| Fewer bytes per layer | A layer is 606 bytes per zone, about 5 times the vertex data. The five points of each cell are redundant with the cell id (`grid.py` rebuilds them) | A format change, `LAYER_FORMAT.md` and the loader's "polygon of its grid cell" check. |

## 4. API at county scale (question 4)

### 4.1 Setup

Synthetic dataset `audit-county`, built with the repo writer: 16 county layers, alternating NDVI-like and flood-like, with a 20 m raster on layer 1 and a 10 m raster on layer 2. Datasets of **1, 8 and 16 layers** reuse the same layer files. Everything went through the FastAPI `TestClient` against `create_app(Settings(dataset_dir=...))`, one fresh process per size. Requests sent `Accept-Encoding: gzip` (as a browser does), with the raw size taken from a second request with `identity`. The place is Pechea (27.76 E, 45.60 N); the county box is 27.2276, 45.3913, 28.2114, 46.1631.

```bash
nice -n 10 python -I scripts/q4_build.py        # 211 s, builds 16 layers and the 1/8/16 datasets
nice -n 10 python -I scripts/q4_measure.py 1    # then 8, then 16
nice -n 10 python -I scripts/q4_load.py 8 2     # load_dataset and build_summary alone, 2 runs
nice -n 10 python -I scripts/q4_pilot.py        # the same checks on datasets/pilot-pechea/v5
```

### 4.2 Startup

| Layers (zones) | `load_dataset` | `create_app` (load + summary + raster renderer) | PRD reference |
|---|---:|---:|---|
| 1 (111,572) | 5.0 to 5.9 s | 7.7 s | |
| 8 (892,576) | 37.4 to 49.5 s (3 runs) | 46.7 s | PRD 13: 5.8 s for the 8 pilot land use years |
| 16 (1,785,152) | 88.1 to 110.0 s | 88.1 s | |
| Pilot `v5`, 15 layers (157,827), same machine today | 14.0 s | | |

About **5.5 to 6.9 s per county layer**, linear in the number of layers. Extrapolated (not run): 30 layers 2.8 to 3.5 minutes, 60 layers 5.5 to 6.9 minutes. `build_summary` is 0.3 to 0.6 s per layer. The API loads at import, before it listens (`main.py:198-205,462`), so the Docker health check (`Dockerfile:64`: 30 s start period, then 5 failed checks 15 s apart, about 105 s) is at its limit at 16 layers on this busy machine and would very likely mark a 30-layer container unhealthy. The comment above it (`Dockerfile:62-63`) says "3.9 s for the eight land use years".

### 4.3 Routes

Times are the median of 3 requests (first request for builds), in seconds, in-process (no network). "Raw" is the JSON or tile size, "gz" the bytes on the wire with gzip level 4.

| Request | 1 layer | 8 layers | 16 layers |
|---|---|---|---|
| `GET /health` | 0.02 | 0.05 | 0.03 |
| `GET /api/v1/layers` | 0.017 s, 55 KB raw, 17.7 KB gz | 0.09 s, 439 KB, 140 KB | 0.08 s, 877 KB, 279 KB |
| `GET /api/v1/summary` | 0.017 s | 0.015 s | 0.26 s |
| `GET /zones` 1 km box, all layers | 0.013 s, 22 KB | 0.014 s, 171 KB | 0.029 s, 343 KB |
| `GET /zones` 10 km box, all layers | 0.045 s, 1.58 MB raw, 79 KB gz | 0.199 s, 12.3 MB, 562 KB | 0.443 s, 24.7 MB, 1.12 MB |
| `GET /zones` whole county, **one layer** | 1.14 s | 1.88 s | 1.17 s |
| (same response size) | 67.6 MB raw, 3.76 MB gz | same | same |
| `GET /zones` whole county, **all layers** | as one layer | not run: 541 MB raw (8 x 67.6, computed) | not run: 1.08 GB raw (computed) |

Whole county with all layers was not run, because it would have to hold the whole response in memory several times. Extrapolating the one-layer time, it would be about 9 to 15 s for 8 layers and 18 to 30 s for 16.

**Vector tiles** (`/api/v1/tiles/{layer}/{z}/{x}/{y}.mvt`, one layer, the tile that contains Pechea; sizes were identical in every run, build times are the range over the runs, zoom 9 was measured on the 8- and 16-layer datasets only). "Build" is the first request, "cached" the second.

| Zoom | Tile | Raw | gz | Build | Cached | Pilot, same tile and layer (today) |
|---|---|---:|---:|---:|---:|---|
| 8 | 8/147/91 | 7.86 MB | 1.28 MB | 2.8 to 3.3 s | 0.13 to 0.34 s | 1.24 MB raw, 0.28 s build |
| 9 | 9/295/182 | 5.57 MB | 0.90 MB | 1.9 to 2.1 s | 0.09 to 0.13 s | 0.73 MB, 0.26 s |
| 10 | 10/590/365 | 1.39 MB | 0.24 MB | 0.41 to 0.63 s | 0.02 to 0.04 s | 0.47 MB, 0.12 s |
| 12 | 12/2363/1463 | 0.108 MB | 0.024 MB | 0.03 to 0.10 s | 0.01 to 0.02 s | 0.11 MB, 0.05 s |

`TileCache` keeps 64 MB of built tiles (`tiles.py:33`). A county view at zoom 9 needs about 4 tiles per visible layer, each about 3 to 6 MB raw, so a few layers on at once can fill the cache.

**Rasters** (layer with a 20 m raster, and the 10 m flood-like one), all 200 OK:

| Request | 20 m NDVI-like | 10 m flood-like |
|---|---|---|
| `raster.png` 10 km box, 1024 px | 0.14 to 0.25 s, 134 KB | 0.12 s, 71 KB |
| `raster.png` county, 1024 px | 0.27 to 0.47 s, 223 KB | 0.34 to 0.56 s, 82 KB |
| `raster.png` county, 4096 px | 2.5 to 2.8 s, 2.8 MB | 1.6 to 2.6 s, 0.92 MB |
| raster tile z8 / z10 / z12 (first request) | 0.09-0.25 / 0.07-0.08 / 0.04-0.08 s, 9.2 / 19 / 17 KB | 0.28-0.46 / 0.08-0.32 / 0.04-0.07 s, 4.4 / 7.4 / 5.3 KB |

PRD 12.10 gives 0.9 s at 4096 px for the pilot raster (6.2 million pixels, December 5, another machine). The county raster is 10 times larger and took 1.6 to 2.8 s here (the 20 m one 2.5 to 2.8 s).

### 4.4 Against PRD Section 13

PRD 13 (Performance, a "proposed target"): `/api/v1/layers` and pilot `/api/v1/zones` answer in under 1 second. Reference: 124,784 cells, load 5.8 s, one whole layer 43 ms, 10.7 MB (0.49 MB gz).

| Target | County result | Verdict |
|---|---|---|
| `/api/v1/layers` under 1 s | 0.02 to 0.09 s up to 16 layers. 877 KB raw (279 KB gz) at 16 layers, 55 KB per layer, almost all of it the coverage polygon. Extrapolated 60 layers: about 3.3 MB raw, 1 MB gz | Met. The size grows with layers. |
| `/api/v1/zones` under 1 s, normal use (a point, 1 km, 10 km) | 0.013 to 0.44 s, 22 KB to 24.7 MB | Met up to 16 layers. At 10 km the time grows about 27 ms per layer (extrapolated 30 layers 0.8 s, 60 layers 1.6 s). |
| `/api/v1/zones` for the whole area, one layer | 1.1 to 1.9 s, 67.6 MB (pilot: 43 ms for 10.7 MB in PRD, 0.23 s for the same layer measured today) | **Not met**, and 6 times the bytes. The web app never asks for this (Section 5); the API allows it, since `parse_bbox` has no area limit (`main.py:324`) and PRD 12.12 lists zones as a cheap route with no rate limit. |
| `/api/v1/zones` whole area, all layers | the pilot already takes 1.97 s and 111 MB today. The county is 541 MB (8) to 1.08 GB (16) | Not met, and large enough to hurt the server. |
| Load | 6 s per layer | PRD gives no target. The health check fails first. |
| Determinism, "same dataset version, same values" | Unchanged. The synthetic datasets loaded and answered with the same bytes on every run | Met |

## 5. Web app (question 5)

Read in `web/src`; nothing was run in a browser, so layout statements are from the code.

### 5.1 What assumes one area

| Item | Where | Effect for the county |
|---|---|---|
| Default view | `basemap.ts:3-5`, `MapView.tsx:172-173` | Opens on Pechea at zoom 11 (about 20 km wide). The county does not fit. Needs a county centre and zoom, or a fit to the layers' coverage. |
| Pechea copy | `index.html:13,21,27,35`, `privacy.html:34`, `terms.html:39`, `copy.ts:64-66`, `AppMenu.tsx:94,289-294`, `SectionPage.tsx:89`, `SignIn.tsx:79`, `tourSteps.ts:19`, and the tests that assert them (`seo.test.ts:48`, `AppMenu.test.tsx`, `App.test.tsx`) | Static strings. Privacy and terms are legal text, which needs a person's review. |
| Search | `SearchBox.tsx`, `in_pilot` | Works as is. The "outside the areas where Land Check has data" message (`copy.ts:14-15`) stays correct. The rename `in_pilot` is a contract change. |
| Coverage in the browser | `App.tsx:746` | The client tests every layer's coverage polygon (from `/api/v1/layers`) to decide if a pasted point has data. With many layers this runs over every polygon. |
| Section pages | `viewLink.ts:4` (`PAGES`), `SectionPage.tsx:71-73,248-310` | Three fixed pages (Flood, Ground stability, Summer vegetation) plus Overview and Sources. A new hazard type does not get a page (and cannot be served: `HazardType` in `models.py:20` is a fixed enum, so a new type needs a backend change as well). |
| Vegetation page | `pages/data.ts:41-46`, `series.ts:17` | Takes the **first** year series among `land_use` layers, found by a title ending `, YYYY`. A second land use product (for example a land cover map) would be ignored on this page or mixed into it. |
| Layer grouping | `evidence.ts:21-24,57-70` | Three modules by `hazard_type`; `flood*` all in "Flood". |
| Source labels | `legendStyle.ts:229-236`, `LayerPanel.tsx:55-61`, `SourceTag.tsx` | Four kinds: sample, CEMS (`method_version` starts `cems-ingest`), ANAR (`anar-ingest`), everything else "Land Check analysis". An official county source added later would be labelled as our own work, which the comment at `legendStyle.ts:227-228` says must not happen. |
| Compare | `compare.ts:14-26` | Picks the partner by hazard type and nearest date. With many flood layers the partner is arbitrary, but a picker lets the user change it. |
| Year series | `series.ts` | Grouping only for titles that end in `, YYYY`. Flood layers by event are not grouped. |

There are no layer ids, years or dataset ids in the web code (a search for `2018`, `2025`, `flood_emsr`, `landuse_ndvi` found only tests and fixtures). The web app learns its layers from `GET /api/v1/layers`.

### 5.2 What gets crowded with 30 to 60 layers

- **Layer panel.** `LayerPanel.tsx:98-99,140-300` lists one card per layer (a card is a title, tag, checkbox and, when on, its legend). Only year series are folded into one card. With 30 to 60 layers and no series (flood per event, ground per release), the panel is one long scroll. A source filter exists; there is no search and no folding by module (the module heading collapses only its "Not assessed" state).
- **Map drawing.** `MapView.tsx:323-420` adds, for every layer, a GeoJSON source for its coverage polygon (the 54 KB polygon in `/api/v1/layers`), a vector source, and 3 to 4 map layers, **even when the layer is off**. 60 layers means 60 coverage sources, 60 tile sources and about 240 map layers created at start. Tiles are only requested for layers that are on.
- **Look-alike layers.** Polygon layers cycle three outline styles (`legendStyle.ts:30`), so the fourth polygon layer repeats the first style and colour. Grid layers share one palette per kind (the flood grid layers all use `#0e7490` and `#64748b`; every NDVI year uses the same three colours), so three flood layers on at once cannot be told apart.
- **Evidence panel.** `EvidencePanel.tsx:570-670` shows one card per visible layer and folds the others under their module. Many layers on makes a long panel; the fold keeps it bounded for layers that are off.
- **Overview and section pages.** `SectionPage.tsx:201-225` draws one bar per flood layer and `Flood` page lists them all; 30 flood layers would be a long list of bars with long titles. The Overview card prints one row per flood layer. No cap or grouping.
- **PDF export.** `prepareReport.ts:94-110`: the map shows all visible layers; the summary and evidence have one row or section per visible layer; each raster layer asks `raster.png` one at a time. `RASTER_IMAGE` is limited to **30 per minute per client** (`limits.py:57-60`), so a report with more than 30 visible raster layers fails with 429, and the code rejects the whole report if one layer fails ("never a partial report"). Not tested with 30.
- **Raster tiles.** 1,200 per minute per client (`limits.py:66-70`). A pan loads a few dozen tiles per visible raster layer, so ten or more such layers on at once can reach it (estimate, not tested).
- **Link length.** `viewLink.ts:70` writes `layers=<every visible id>` in the URL fragment. Layer ids such as `landuse_ndvi_summer_2018_v1` are 27 characters, so 60 visible layers is about 1.7 KB in the link. Fine for browsers, long to paste.
- **Click.** `getZonesAt` (`api.ts:113`) asks for all layers at a point. That took 0.013 to 0.029 s for 1 to 16 layers; the response is a few KB per layer.

What is **fine**: the map draws zones from vector tiles per layer on screen (the whole-county `zones` request is never made by the app, only by PDF for a 3 km box, `exportStyle.ts:32`), the grid layers are drawn without outlines, and the number of layers in the contract is open (no limit in `models.py`).

## 6. Anything else that would block a county build (question 6)

1. **One dataset folder, loaded whole.** `LANDCHECK_DATASET_DIR` names one folder (`config.py:23-26`, `main.py:198`), and `load_dataset` reads every layer's GeoJSON and builds a shapely index for it. There is no lazy loading, no second dataset, no partial reload. Startup grows linearly with layers (Section 4.2). PRD 13 says "New regions are added as new dataset packages, without API changes". That holds for the format, but not for size.
2. **A county dataset has to be one dataset.** The API cannot serve several datasets, so the county layers and the pilot layers either merge (`merge_datasets` rewrites every layer into a new version) or the pilot is dropped. `pilot-pechea/v5` is a merge of five folders already.
3. **Version churn.** Every new version rewrites every layer (Section 3.5). Adding one new flood to a 30-layer dataset means a new 2 GB folder in the working tree and image.
4. **The grid is fine, but `grid_layer` is slow** (8 to 13 s per layer): one coordinate transform per cell and a union of 111,572 polygons. 30 to 60 layers is 5 to 13 minutes of ingest time in this step alone, on top of reading the sources. The loader's bulk check (`dataset.py` `_cell_rings`) is already vectorised.
5. **No county polygon anywhere in the ingest.** Every area is a rectangle (Section 1.3), so cells outside the county but inside the box (for example across the Prut or Danube) are kept if the source has data there. A rule for boundary cells is needed.
6. **Sources not yet pinned for the county.** CEMS products are pinned only for EMSR758 AOI03 (PRD 7.3). Which other EMS activations or other official layers exist for the county was not checked in this audit. S1 scene coverage of the county, and the EGMS tile list (four, Section 2.3), are the two facts to confirm before ingest.
7. **Health check and CI time.** The Docker health check window (about 105 s) is shorter than a 16-layer load on the test machine. CI loads the pilot datasets in tests; a county fixture in `datasets/` would add minutes per test run unless tests use small synthetic data.
8. **Whole-area `zones` query is unbounded** (Section 4.4). On a county dataset one request can produce hundreds of MB. There is no area limit or layer cap in `parse_bbox` or the route, and no rate limit (PRD 12.12 lists zones as cheap).
9. **`summary.py` runs once at start** and loops per zone in Python (0.3 to 0.6 s per layer here). Fine now, adds about 20 to 40 s for 60 layers (extrapolated).
10. **Legacy modules and docs.** `landcheck/modules/*.py` and `pipeline.py` still point at pilot folders (Section 1.4). They are not on the API path, so they do not block a county build.
11. **Python version.** CI and the image use 3.12; the baseline here passed on 3.14.4, so there is no conflict seen, but the county ingest was not run on 3.12.

## 7. Order of work this audit suggests (for the plan, not a decision)

1. Decide the storage option (Section 3.6) and the boundary policy for cells (Section 2.2), because they shape everything after.
2. Remove the Pechea constants from the five ingest modules (CEMS, ANAR, NDVI, S1 cells, the NDVI export script) and add an area polygon argument (Section 1.8).
3. Pin the county sources and their checksums (CEMS products, EGMS four tiles, Sentinel-1 scenes, Sentinel-2 years).
4. Decide the layer count and how the API loads it (Section 4.2): load time and the health check are the first thing that breaks.
5. Web: county view, copy, a layer panel that folds, and the three fixed pages (Section 5).
6. Update tests and docs (PRD Section 5, 7.2, 11.5, 12.13; README; AGENTS.md; the tests in Section 1.7).

## Appendix A. Reproducing the measurements

The scripts are scratch files, outside the repo, in a `landcheck-data/audit/scripts/` folder next to the generated data. Each is short; their content is what the sections above describe.

| Script | Does |
|---|---|
| `extract_ro224.py` | Picks `RO224` out of the GISCO file. |
| `grid_count.py` | Section 2.2: `load_grid()`, projects the outline to the grid CRS, builds one box per candidate cell with `shapely.box`, intersects the boundary cells, counts share >= 0.5, checks the extent. |
| `egms_tiles.py` | Section 2.3: area of the outline in each EPSG:3035 100 km tile. |
| `build_lib.py` | Synthetic `CellResult`s for the county cells, `LayerInfo`, raster encoding (`rasterio` `MemoryFile`, `compress="deflate"`). |
| `q3_sizes.py` | Section 3.2 and 3.3. |
| `q4_build.py` | Section 4.1: `grid_layer` and `write_dataset` for 16 layers, then the 1/8/16 datasets. |
| `q4_measure.py`, `q4_load.py`, `q4_pilot.py` | Sections 4.2 and 4.3. |

The 1 km box is 1 km wide and tall around 27.76 E, 45.60 N; the 10 km box is 10 km. Repeat counts: layers, summary, zones 3 requests (county 2), tiles 2 (build and cached), rasters 1.

## Appendix B. Limits of this audit

- Synthetic values: sizes depend on the real content (class mix, the share of `not_observed` cells), so real layers can be smaller or larger. GeoJSON size depends mainly on the cell count and properties, which are real.
- The county outline is generalised (1:1 million). A cell count from a larger-scale boundary will differ, but not by the margins in Section 2.2.
- 8 and 16 layers ran on the same layer files, and timings come from a machine that was busy with other work. Order of magnitude and growth with layers are reliable; single numbers are not.
- 30 and 60 layers, whole-county zones for all layers, and the PDF and map behaviour with many layers are **extrapolated or read from code, not run**.
- The CEMS and ANAR ingests could not be run (no raw packages here; their tests skip).
- Memory use was not measured, as asked.
