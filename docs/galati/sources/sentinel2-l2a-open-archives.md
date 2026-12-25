# Sentinel-2 L2A: login-free archives (Earth Search, Planetary Computer, EOCube, Google bucket)

| Field | Value |
|---|---|
| Card id | `sentinel2-l2a-open-archives` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable-with-conditions`. Earth Search `sentinel-2-c1-l2a` (2018-2021, 2023-2025) plus `sentinel-2-l2a` (2022) supplies all eight summers with no account. Condition: read the BOA offset by rule (see Radiometry), never by the first asset |
| Provider | Element 84 (AWS Open Data), Microsoft Planetary Computer, UVT EOCube, Google Cloud public bucket |
| Product and version | Sentinel-2 L2A (Sen2Cor), COG on Earth Search, PC and EOCube; JP2 on the Google bucket |
| Covers Galați County | yes. MGRS tiles over the envelope (27.15-28.30 E, 45.30-46.25 N): **35TNL, 35TNM, 35TPL, 35TPM** (every STAC search below returned only these four). Galați city (28.03 E, 45.44 N) is in 35TNL |
| Access | Anonymous on all four. See sections |
| Format and CRS | COG (JP2 on Google), EPSG:32635, B04/B08 10 m, SCL 20 m |
| Resolution or scale | 10 m / 20 m |
| Time | June to August 2018-2025, tested |
| Size for the county | about 1080 scenes for eight summers, about 80-110 GB for B04+B08+SCL at 20 m (estimate below) |
| Licence | Sentinel Data Legal Notice, settled in PRD 7.1. Hosts add their own terms (below) |
| Commercial-facing use | allowed under the Sentinel notice (PRD 7.1). Host terms: Earth Search none found beyond AWS registry text; Planetary Computer "Preview" terms, see below |
| Derived data in a public repo | allowed under the Sentinel notice (PRD 7.1) |
| Attribution text | "Contains modified Copernicus Sentinel data [year]" (PRD 7.1). EOCube items also carry `attribution`: "EOCube.Ro Product (ROCS Project -- EOCube.ro, West University of Timisoara). Contains modified Copernicus Sentinel data 2024." |

## Comparison table

Scenes per summer (1 June to 31 August), bbox of the envelope, `eo:cloud_cover < 80`, summed over the four tiles. "dup" = more than one item for the same tile and day.

| Summer | ES `sentinel-2-l2a` | ES `sentinel-2-c1-l2a` | Planetary Computer | EOCube | Google bucket (no cloud filter) |
|---|---|---|---|---|---|
| 2018 | 230 (101 are 05.00 reprocessed dups of 129 at 02.08) | 101 | 129 | 0 | 160 |
| 2019 | 296 | 144 | 138 | 0 | 214 |
| 2020 | 260 | 128 | 127 | 0 | 159 |
| 2021 | 260 | 125 | 131 | 0 | 185 |
| 2022 | 123 (all 04.00) | **0** (gap) | 225 (125 unique tile-days; 04.00 and 05.10 dups) | 0 | 149 |
| 2023 | 126 | 125 | 214 (122 unique) | 0 | 153 |
| 2024 | 128 | 128 | 128 (124 unique) | 124 | 149 |
| 2025 | 206 | 206 | 206 (172 unique) | 205 | 219 |
| Per tile, 2025 | 53/50/53/50 (NL/NM/PL/PM) | same | 53/50/53/50 | 52/50/53/50 | 55/54/55/55 |
| Offset in pixels? | **No, already removed** for 04.00+ items, but metadata still says -0.1 (trap) | yes, in pixels, `offset -0.1` in STAC and file | yes, in pixels, **no offset in metadata** | yes, in pixels, `offset -0.1` in STAC | yes, in pixels, in `MTD_MSIL2A.xml` |
| Anonymous read | yes | yes | yes, with free SAS token | yes | yes |
| Years 2018-2025 complete | yes | no (2022 missing, single scenes of 2018, 2019 and 2023 too) | yes | no (2024-2025 only) | yes (JP2, slow) |

STAC query used for all counts (Earth Search and Planetary Computer; EOCube without the `query` clause, filtered client side, because its search returned HTTP 400 with it):
`POST /search {"collections":[C],"bbox":[27.15,45.30,28.30,46.25],"datetime":"YYYY-06-01T00:00:00Z/YYYY-08-31T23:59:59Z","limit":200,"query":{"eo:cloud_cover":{"lt":80}}}`, following `next` links.
Counts include several items per tile and day where a reprocessed copy exists; unique tile-days are lower where stated. The pilot filter is cloud below 60 (`MAX_SCENE_CLOUD`), which would give fewer scenes: not counted.

## 1. Element 84 Earth Search (https://earth-search.aws.element84.com/v1)

- Collections found: `sentinel-2-l2a`, `sentinel-2-c1-l2a`, `sentinel-2-l1c`, `sentinel-2-pre-c1-l2a` (0 items over the county in summers 2018-2025), plus Sentinel-1, Landsat, NAIP, DEM.
- **`sentinel-2-l2a` (legacy, bucket `sentinel-cogs`).** First item over the envelope: 2016-11-04. For 2018-2021 each acquisition has the original item (`_0`, baseline 02.08 to 03.01) and, from 2021 on, a reprocessed one (`_1`/`_2`, baseline 05.00); so counts are about double. 2022 to 2025 one item per acquisition (04.00, 05.09...). The registry page says: "NOTE: Backfill of historical data for this dataset is currently paused at the request of the original data provider."
- **`sentinel-2-c1-l2a` (Collection 1, bucket `e84-earth-search-sentinel-data`, no AWS account: `aws s3 ls --no-sign-request`).** First item over the envelope: 2016-03-09. One item per acquisition, all reprocessed baseline 05.00 or newer. **Gap: no items in summer 2022** (only 8 in March and 4 in October 2022 for the whole county; items resume 2022-12). Checked by month listing.
- Rate limits: none stated on the registry page or in the STAC root. Not confirmed.

## 2. Microsoft Planetary Computer (https://planetarycomputer.microsoft.com/api/stac/v1)

- Collection `sentinel-2-l2a`, 2015-06-27 to present. STAC search is anonymous. Blob URLs need a SAS token, which `GET /api/sas/v1/token/sentinel2l2a01/sentinel2-l2` returned with HTTP 200 on 2026-12-24 with no account or key (token valid about 45 minutes). So anonymous access is still open in December 2026.
- Years: all eight summers present. 2018-2020 baseline 02.12 (one item per acquisition), 2021 03.00, 2022 has both 04.00 and a 2024 reprocessing at 05.10, so duplicates; 2023 has 05.09 and 05.10.
- Concerns from the provider's own issue tracker (microsoft/PlanetaryComputer): #473 "Sentinel-1 and Sentinel-2 Ingest Stopped on April 17" (closed 2026-04-22); #526 (open, 2026-12-15) "Some Sentinel-2 L2A acquisitions from May to September 2026 are not in the sentinel-2-l2a collection" (does not touch 2018-2025); #511 and #506: HTTP 429 on the token endpoint and on asset requests from one IP, answer: "Reusing or caching is the solution".
- Terms (from `src/pages/Terms.js` of the PlanetaryComputerDataCatalog repo; the live /terms page is a JavaScript app and could not be read by curl): "You will not (and will instruct your personnel not to) use the Previews for anything mission critical to you or your business operations." and "Tokens may not be monetized or used for any other purpose that is not expressly permitted". Docs (`docs/concepts/sas.md`): "The data hosted by the Planetary Computer is free for anyone to use." and "Rate limiting is put into place in certain cases to limit the amount of egress against our datasets. These limits should be generous". The about page calls it "the Preview".

## 3. EOCube (https://stac.eocube.ro, card `eocube-collections`)

- `sentinel-2-l2a` first item over the county 2023-11-21: **no item in any summer 2018-2023**. Summers 2024 (124 items) and 2025 (205) are present.
- Anonymous read confirmed: `https://storage.svc.uvt-01.eocube.ro/sentinel-2-l2a/...` returned the pixels with no login (test below), as in GUIDE Step 8. The STAC scheme text still says "Uses eocube.ro credentials; see documentation on eocube.ro", so the anonymous access is not promised: not confirmed as permanent.
- Items are processed by ROCS (Sen2Cor 2.12.03, baseline written as `99.99`, `N9999`) and published 2026-10 for 2024 items, i.e. reprocessed; SCL at 20 m only (`SCL_20m`); B08 only at 10 m (`B08_10m`; no `B08_20m` asset).

## 4. Other login-free archives

- **Google Cloud public bucket `gcp-public-data-sentinel-2`, prefix `L2/tiles/35/T/{NL,NM,PL,PM}/`:** anonymous HTTPS listing and download, no account. L2A as ESA SAFE with JP2 (not COG). Summers 2018-2025 present (counts in table, no cloud filter available without reading each `MTD_MSIL2A.xml`; the 3 GB `L2/index.csv.gz` has a `CLOUD_COVER` column but was not downloaded, above the 20 MB limit). Mixed baselines (02.08 to 05.11), so mixed offsets. Slower (4 s per 100x100 window versus 1 s on COG). Usable as a fallback for 2022.
- **Copernicus Data Space STAC (stac.dataspace.copernicus.eu):** search anonymous, but assets are `s3://eodata/...` and HTTPS with `auth:refs: oidc`. Needs an account: out.
- Not checked: AWS `sentinel-s2-l2a` (Requester Pays, needs an AWS account), Sentinel Hub, Earth Engine (account).

## Radiometry: the -1000 offset (PRD defect D1)

All items are Sentinel-2 L2A with `BOA_QUANTIFICATION_VALUE` 10000. From baseline 04.00 (2022-01-25) ESA adds 1000 to the digital number, so reflectance = DN x 0.0001 - 0.1. Before, reflectance = DN x 0.0001. NDVI computed from DNs with the wrong rule is biased. How each archive says it:

| Archive | 2021 item | 2023 item |
|---|---|---|
| ES `sentinel-2-c1-l2a` | `S2A_T35TNL_20210714T090825_L2A`: `s2:processing_baseline` "05.00"; `assets.red.raster:bands[0]`: `scale 0.0001, offset -0.1`; file tag offset -0.1. Pixel DN median 1984 (offset inside) | `S2B_T35TNL_20230706T090146_L2A`: baseline "05.09", `offset -0.1`. DN median 2154 |
| ES `sentinel-2-l2a` | `S2A_35TNL_20210714_0_L2A`: baseline "03.01", `earthsearch:boa_offset_applied` false, `raster:bands offset 0`. DN median 984. Reprocessed twin `S2A_35TNL_20210714_1_L2A`: baseline "05.00", `boa_offset_applied` true, `raster:bands offset -0.1`, **but DN median 984** | `S2B_35TNL_20230706_0_L2A`: baseline "05.09", `boa_offset_applied` true, `offset -0.1`, **DN median 1154** |
| Planetary Computer | `S2A_MSIL2A_20210714T090601_R050_T35TNL_20210714T233857`: only `s2:processing_baseline` "03.00"; no `raster:bands`, no offset field. DN median 980 | `S2B_MSIL2A_20230706T085559_R007_T35TNL_20230706T133635`: only `s2:processing_baseline` "05.09", no offset field. DN median 2158 |
| EOCube | (none before 2023-11) | `S2B_MSIL2A_20240713T090559_N9999_R050_T35TNL.SAFE` (2024 item, no 2023 exists): `raster:bands offset -0.1`, `s2:processing_baseline` "99.99". DN median 2132 (offset inside). Offset is declared on `B04_10m` and `B08_10m` per band |
| Google bucket | `S2A_MSIL2A_20210714T090601_N0301_...SAFE/MTD_MSIL2A.xml`: baseline 03.01, no `BOA_ADD_OFFSET` | `S2B_MSIL2A_20230706T085559_N0509_...SAFE/MTD_MSIL2A.xml`: `PROCESSING_BASELINE` 05.09, `BOA_QUANTIFICATION_VALUE` 10000, `BOA_ADD_OFFSET band_id="0".."12"` = -1000. DN median 2154 (same as c1) |

Finding (measured): the same acquisition, 2023-07-06 tile 35TNL, gives red DN median 2154 in `sentinel-2-c1-l2a` and Google, 2158 on Planetary Computer, and **1154 in `sentinel-2-l2a`**. So `sentinel-2-l2a` has had the 1000 removed from the pixels while its metadata still declares `offset -0.1` (the same 2021-07-14 acquisition: 984 in the 03.01 item and 984 in the 05.00 twin, but 1984 in c1). Applying the declared offset to `sentinel-2-l2a` subtracts twice. This matches Element 84 issues #66 and #71 as found by search; not read at source. Rules for the pipeline:
1. Use `sentinel-2-c1-l2a`, Planetary Computer, EOCube or Google: offset inside the pixels from baseline 04.00. Apply -1000 for baseline >= 04.00, nothing before. Read the baseline from `s2:processing_baseline`, per item, not from an offset field (Planetary Computer has none).
2. For `sentinel-2-l2a` (needed for summer 2022 only): if `earthsearch:boa_offset_applied` is true, apply no offset. Never use the `raster:bands` offset of that collection.
3. Read the offset per band, never from the first asset (D1; in EOCube the aerosol asset has offset 0).
4. Tests with these real items (c1 2021 and 2023 pair, and the 2023 `sentinel-2-l2a` item) should go into LC-14.

## Access test: 1 km x 1 km at Galați city (28.03 E, 45.44 N), tile 35TNL

rasterio windows of 100x100 px (B04, B08, 10 m) and 50x50 px (SCL, 20 m), anonymous, one band per call, from this machine on 2026-12-24 (seconds include opening the file; the first call is slower):

| Archive and item | B04 min/median/max | B08 min/median/max | SCL min/max (median) | Time B04 / B08 / SCL |
|---|---|---|---|---|
| ES l2a `S2B_35TNL_20230706_0_L2A` (2023) | 306 / 1154 / 4816 | 690 / 2576 / 5444 | 4 / 5 (5) | 3.1 / 1.2 / 0.8 s |
| ES l2a `S2A_35TNL_20210714_0_L2A` (2021) | 223 / 984 / 4372 | 574 / 2304 / 5080 | 2 / 9 (5) | 2.3 / 1.2 / 0.7 s |
| ES c1 `S2A_T35TNL_20210714T090825_L2A` (2021) | 1227 / 1984 / 5352 | 1586 / 3314 / 6140 | 2 / 5 (5) | 2.0 / 1.1 / 0.8 s |
| ES c1 `S2B_T35TNL_20230706T090146_L2A` (2023) | 1306 / 2154 / n.r. | 1690 / 3576 / n.r. | n.r. | 2.9 / 2.0 / n.r. |
| Planetary Computer `S2B_MSIL2A_20230706T085559_R007_T35TNL_20230706T133635` (2023, SAS token, no account) | 1302 / 2158 / 5860 | 1683 / 3590 / 6456 | 4 / 5 (5) | 0.4 / 0.2 / 0.1 s |
| EOCube `S2B_MSIL2A_20240713T090559_N9999_R050_T35TNL.SAFE` (2024, https storage) | 1321 / 2132 / 14616 | 1570 / 3286 / 13064 | 2 / 5 (5) | 1.1 / 0.4 / 0.6 s |
| Google bucket `S2B_MSIL2A_20230706T085559_N0509_R007_T35TNL_20230706T103553.SAFE` (JP2) | 1306 / 2154 / 5816 | 1690 / 3576 / 6444 | 4 / 5 (5) | 4.0 / 4.3 / 0.9 s |

(DN, not reflectance. n.r. = not recorded.) With the offset rule, the 2023-07-06 median is red 0.115 and NIR 0.258, NDVI about 0.38, in all four archives that carry the same scene. Applying the declared -0.1 on top of the legacy item would give NDVI about 0.82: that is the D1 error.

## Terms

- Sentinel data: settled, PRD 7.1.
- Earth Search / AWS registry (https://registry.opendata.aws/sentinel-2-l2a-cogs/): "Access to Sentinel data is free, full and open for the broad Regional, National, European and International user community." No separate rate limit or commercial clause found. Contact on the page: opendata@element84.com.
- Planetary Computer: quotes in section 2. The "Preview" wording bars use "for anything mission critical to you or your business operations", and the service has had ingest outages in 2026. Fine as a one-off batch source for the history, risky as a live dependency.
- EOCube: platform terms 1.1 were not re-read (PRD D-04); see `eocube-collections`.
- Google bucket: terms page not read. Not confirmed.

## Cost estimate

Measured on tile 35TNL, scene `S2B_35TNL_20230706_0_L2A`, whole tile at 20 m, from the 10 m COG overviews (rasterio, `out_shape` 5490x5490), network counter on the machine: B04 35.1 MB, B08 63.5 MB, SCL 5.6 MB in the first run. The machine was not idle and a re-run was not done, so B08 is probably inflated. File sizes from HEAD: B04 151.3 MB, B08 153.5 MB, SCL 2.4 MB, so a quarter-size overview read is about 38 MB each for B04 and B08. Per scene: low 35 + 38 + 3 = about 76 MB, high (measured) 35 + 64 + 6 = about 105 MB.

Scenes (cloud < 80, all four tiles, one item per acquisition): 2018 101, 2019 144, 2020 128, 2021 125 (ES c1); 2022 123 (ES l2a, 04.00); 2023 125, 2024 128, 2025 206 (ES c1). One summer is 101 to 206 scenes (4 tiles x 25 to 52 dates), median about 126.
Total = 101 + 144 + 128 + 125 + 123 + 125 + 128 + 206 = **1080 scenes**.
Download = 1080 x 76 MB = **82 GB** (low) to 1080 x 105 MB = **113 GB** (high). Reading the 10 m full files instead would be about 1080 x 305 MB = 330 GB. Time: the full-tile read took 26 to 33 s per 10 m band, so about 1080 x 65 s = about 20 hours with one thread. A cloud filter of 60 as in the pilot would reduce all numbers: not measured.

## What it would add to Land Check

- County-wide summer NDVI per year 2018-2025 for the vegetation context layer, same method as `docs/landuse/export_ndvi_cdse.py` (median of clear pixels, SCL classes 0, 1, 3, 8, 9, 10, 11 removed, CLEAR count, 20 m, EPSG:32635) and `landcheck/ingest/ndvi_cells.py` on `galati-utm35n-200m-v1`. Measurement, unit NDVI.
- Must NOT be read as a crop type, land use or risk. Cells with too few clear pixels stay `no_coverage`. The openEO export clips to a bounding box; here the four tiles must be mosaicked by Land Check itself, and the openEO median is over its own resampling (nearest), which this method should copy.

## Unknowns

- Whether Earth Search or Planetary Computer apply rate limits to a 1080-scene job. None was hit in this test; no limit is documented for Earth Search.
- Cloud-cover count for the Google bucket and the pilot's cloud < 60 count.
- Planetary Computer live /terms page (JavaScript) not read in the browser; text taken from the source repo.
- Why `sentinel-2-c1-l2a` has no summer 2022 items (ask opendata@element84.com).
- Whether Land Check's openEO output (CDSE, N0500 reprocessing) and the ESA 04.00 originals of 2022 give the same NDVI. Not compared.
- Download bytes per scene: single noisy run.

## Recommendation

**Gaps found while building (2026-12-25).** Compared pass by pass and tile by tile at up to 60% cloud, Collection 1 also lacks 23 scenes of summer 2018 (all or most tiles of June 10 and 15, July 15, 22 and 25, two tiles of August 1 and 14), 3 of 2019 (June 25) and 1 of 2023 (August 23). None in 2020, 2021, 2024 and 2025. `sentinel-2-l2a` has them: baseline 02.08 and 02.12 with no offset, and 05.09 with the offset already removed. The build takes those scenes from there (`gap_items` in `landcheck/processing/s2_ndvi.py`). Before the fix, the 2018 layer differed from the pilot in 6.5% of the classes, twice as much as any other year from 2020 on.

Use Element 84 Earth Search with no account: `sentinel-2-c1-l2a` for 2018-2021 and 2023-2025 (consistent reprocessed baseline 05.00 and newer, offset inside the pixels, declared as -0.1 in both item and file), and `sentinel-2-l2a` only for summer 2022 where Collection 1 has a gap. Treat 2022 carefully: those items are baseline 04.00 with the offset already removed from the pixels, so the declared -0.1 must be ignored (`boa_offset_applied` true). As a cross-check or fallback for 2022, Planetary Computer (anonymous SAS token, 04.00 and 05.10 items, offset inside, no offset metadata) and the Google bucket both supply it. EOCube covers only 2024 and 2025 and cannot serve the history. All eight summers can therefore be done without an account, in about 1080 scenes and roughly 80-110 GB of reads, but the radiometry rule above must be implemented and tested first (LC-14), since the wrong rule gives NDVI 0.8 instead of 0.4.

## Evidence

- `https://earth-search.aws.element84.com/v1/collections` and `/search`: collections, counts, items and metadata (read 2026-12-24).
- `https://planetarycomputer.microsoft.com/api/stac/v1/search` and `/api/sas/v1/token/sentinel2l2a01/sentinel2-l2` (HTTP 200 anonymous): counts, token (read 2026-12-24).
- `https://stac.eocube.ro/search`: counts and items; `https://storage.svc.uvt-01.eocube.ro/...` anonymous reads (read 2026-12-24).
- `https://storage.googleapis.com/storage/v1/b/gcp-public-data-sentinel-2/o?prefix=L2/tiles/35/T/NL/`: listing, counts, `MTD_MSIL2A.xml` (read 2026-12-24).
- `https://registry.opendata.aws/sentinel-2-l2a-cogs/`: licence line, backfill note, bucket (read 2026-12-24).
- `https://raw.githubusercontent.com/microsoft/PlanetaryComputerDataCatalog/main/src/pages/Terms.js` and `docs/concepts/sas.md`, `docs/overview/about.md`: terms, token and rate wording (read 2026-12-24).
- `https://api.github.com/repos/microsoft/PlanetaryComputer/issues/473, 506, 511, 513, 526`: outages, rate limits, gaps (read 2026-12-24).
- Web search result only, not read at source: Element84/earth-search issues #66 and #71 on `boa_offset_applied`.
- `https://stac.dataspace.copernicus.eu/v1/search`: assets are `s3://eodata` and `auth:refs oidc` (read 2026-12-24).
- Local scripts in `landcheck-data/scout-scripts/`; no downloaded raster kept.
