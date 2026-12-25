# EOCube STAC catalogue (eocube.ro)

| Field | Value |
|---|---|
| Card id | `eocube-collections` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable-with-conditions` (per collection, table below; the `uvt-*` collections are `not-usable`) |
| Provider | West University of Timisoara (UVT), ROCS project, EOCube.ro |
| Product and version | STAC API `https://stac.eocube.ro`, 26 collections on 2026-12-24 (`/collections?limit=100`, no next page) |
| Covers Galați County | yes for the collections marked "item found" below (STAC search with the envelope bbox 27.15,45.30,28.30,46.25). Others not confirmed |
| Access | Search and collection metadata need no login (anonymous requests worked). The collection document lists `auth:schemes` OIDC (`https://aai.eocube.ro/realms/rocs`). Assets are `s3://` hrefs; downloading them was not tested (no account) |
| Format and CRS | COG assets; S1 RTC items are EPSG:32635 at 20 m; DEM tiles are 1 x 1 degree and the JRC tile is 10 x 10 degrees (from item bboxes); CRS not read |
| Resolution or scale | per collection, below |
| Time | per collection, below |
| Size for the county | RTC: one VV or VH asset is about 470 MB per scene (`file:size`). DEM: 4 tiles. JRC: one tile, 41.8 MB. Others not measured |
| Licence | per collection, below |
| Commercial-facing use | per collection. The EOCube platform terms (PRD D-04: version 1.1, default CC BY-SA 4.0) were not re-read; cited from the PRD |
| Derived data in a public repo | per collection |
| Attribution text | per collection licence |

## Collections relevant to the county

The "licence field" is the STAC `license` value; the link is the collection's `license` link.

| Collection | Start | Item found for the envelope | Licence field | Licence link |
|---|---|---|---|---|
| `sentinel-2-l2a` (Sen2Cor by ROCS, COG, 10 m model) | **2023-11-21** (first item over the envelope: `S2A_MSIL2A_20231121T091301_N9999_R050_T35TPL`) | yes, tiles T35TPL, T35TPM and others; items through 2026-12-24 | `proprietary` | Sentinel Data Legal Notice |
| `sentinel-2-l2a-mosaic-monthly`, `-seasonal` | monthly from 2026-01, seasonal from 2025-12 (2026-DJF) | yes (T35TPM) | `proprietary` | Sentinel Data Legal Notice |
| `sentinel-2-l1c`, `sentinel-2-l1c-cog` | 2017-06-17 | not queried | `proprietary` | Sentinel Data Legal Notice |
| `sentinel-1-slc` | 2018-04-09 (first item over the envelope: S1B, relative orbit 58) | yes | `proprietary` | Sentinel Data Legal Notice |
| `sentinel-1-rtc` (gamma0 terrain-flattened, VV and VH, 20 m, EPSG:32635) | **2025-12-04** (first item over the envelope: S1C, orbit 58 ascending) | yes | `proprietary` | Sentinel Data Legal Notice |
| `copernicus-dem-30` | one date, 2021-04-22 | yes, 4 tiles: N45/N46 x E027/E028 | `proprietary` | ESA Copernicus DEM mission-specific annex (CSCDA PDF) |
| `jrc-gsw-v1-5-occurrence` (also `-extent`, `-change`, `-monthlyhistory`, `-recurrence`, `-seasonality`, `-transitions`) | 1984-03-16 to 2024-12-31 | yes, tile `occurrence_20E_50N_v1_5_2024` (20-30 E, 40-50 N) | `proprietary` | "Copernicus use terms and required attribution" (global-surface-water.appspot.com) |
| `anm-daily-grids` (tmax, tmin, precip, 0.01 degree, Zarr) | 1961-01-01, to the present | yes, collection bbox 20.13-29.85 E, 43.53-48.36 N; one item `anm-daily-grids-open-v1` matched | `CC-BY-4.0` | creativecommons.org/licenses/by/4.0/ |
| `era5-single-levels-hourly` | 2026-04-01 | bbox covers the envelope (16.1-34.4 E, 40.6-51.4 N); items not queried | `CC-BY-4.0` | creativecommons.org/licenses/by/4.0/ |
| `esa-worldcover-2020`, `esa-worldcover-2021` | 2020, 2021 | **no items** over the envelope | `CC-BY-4.0` | spdx CC-BY-4.0 |
| `sentinel-5p-l3-daily` | 2018-04-30 | bbox covers; not queried | `proprietary` | Sentinel Data Legal Notice |
| `rocs-forest-inference`, `rocs-landcover-inference` (Sentinel-2 L1C) | 2023-11-22 | not queried | `proprietary` | Sentinel Data Legal Notice. These are model outputs; the model's own terms were not found |
| `sentinel-2-burn-scars-terramind-fire` | 2026-07-29 | not queried | `CC-BY-4.0` | creativecommons.org/licenses/by/4.0/ |
| `uvt-land-suitability`, `uvt-land-suitability-change`, `uvt-soil-properties` | 1991-2100 / 2015-2018 | bbox 20.1-30.0 E, 43.5-48.3 N covers the county | **`CC-BY-NC-ND-4.0`** | creativecommons.org/licenses/by-nc-nd/4.0/ |

- **`uvt-*` confirmed.** All three `uvt-*` collections carry the licence field `CC-BY-NC-ND-4.0` and the link to the CC BY-NC-ND 4.0 deed (collections list and `/collections/uvt-land-suitability`). Do not use without permission (AGENTS.md; PRD 7.1).
- `proprietary` in the licence field is a STAC placeholder, not a licence. Each such collection points to a licence page in its link, so the real terms are the linked notice. The Sentinel Data Legal Notice allows reproduction, distribution and adaptation, with the notice "Copernicus Sentinel data [Year]" (see `cdse-openeo`). The DEM annex and the JRC terms are in PRD D-03 and were not re-read.
- **Corrections to repo notes:** `sentinel-2-l2a` starts 2023-11-21, not "December 31, 2023" as in PRD D7. `sentinel-1-rtc` starts 2025-12-04, so it has no scenes for the September 2024 event; `sentinel-1-slc` reaches back to 2018 but is complex data, not terrain-corrected backscatter. RTC is gamma0, not sigma0.


## What it would add to Land Check

- DEM, JRC occurrence, ANM rainfall and Sentinel-2 context for the whole county, with commercial-safe terms, as set out in PRD 7.1.
- Sentinel-1 RTC from 2025-12-04 only: no use for older flood events.
- Must NOT be read as complete: WorldCover has no items, and the S2 history before 2023-11-21 is not on EOCube.

## Licence quotes

> Collections list, `uvt-land-suitability`: `"license": "CC-BY-NC-ND-4.0"`, link https://creativecommons.org/licenses/by-nc-nd/4.0/ (https://stac.eocube.ro/collections/uvt-land-suitability)

> `anm-daily-grids`: `"license": "CC-BY-4.0"`, producer and licensor "Administratia Nationala de Meteorologie (ANM / MeteoRomania)". Attribution for CC BY 4.0 is required.

> `jrc-gsw-v1-5-occurrence`, description: "Data are free to use under Copernicus terms with acknowledgment of EC JRC/Google and the cited publication." Cite-as: https://doi.org/10.1038/nature20584

## Unknowns

- Whether assets can be read with a free EOCube account, and the platform terms version now in force (PRD D-04 says version 1.1 since 2026-09-28). A person with an account must check; the team's EOCube project is the route (LC-10).
- Item counts per collection for the county were not measured (the search response carried no `numberMatched`).
- Licence of the `rocs-*-inference` model outputs.
- DEM and JRC terms were taken from the PRD, not re-read.

## Evidence

- `https://stac.eocube.ro/collections?limit=100`: 26 collections, licence fields, links, temporal and spatial extents (read 2026-12-24). Local copy: `landcheck-data/scout/eocube-collections/c.json`.
- `https://stac.eocube.ro/search` with bbox 27.15,45.30,28.30,46.25 per collection: item ids, first items by `sortby=+datetime`, DEM tiles, JRC tile, WorldCover empty (read 2026-12-24).
- `https://stac.eocube.ro/collections/uvt-land-suitability`: licence CC-BY-NC-ND-4.0 (read 2026-12-24).
- PRD sections 6.2, 7.1, D-03, D-04, D-17 for the earlier findings.
