# Galați County task board

Status on December 25, 2026. Plan: [PLAN.md](PLAN.md). Roles: [`.claude/agents/`](../../.claude/agents/).

**Status words:** `done`, `running`, `paused` (stopped partway, can be resumed), `ready` (nothing blocks it), `waiting` (blocked by the task or date named), `person` (only a person can do it), `parked` (built or checked, deliberately not used).

**How to pick up a task:** the main session takes every `ready` task, gives it to the role and model named here, and updates this table when the report comes in. Every build is then checked (`lc-data-checker`) and reviewed (`lc-reviewer`) before anyone is asked to commit it.

## Research

| ID | Task | Model | Status | Result |
|---|---|---|---|---|
| S01 | County outline and administrative units | Sonnet | done | ANCPI, CC BY 4.0. Eurostat's boundaries are non-commercial |
| S02 | Copernicus flood activations and flood models | Sonnet | done | Only EMSR758 covers the county. The GFM archive needs no login |
| S03 | Contents of the ANAR flood files | Haiku | done | All eight files have zones in the county |
| S04 | EGMS ground motion | Haiku | done | Four tiles, EU login needed |
| S05 | Earthquake sources | Sonnet | done | ESHM20 values readable, CC BY 4.0 |
| S06 | Landslides, geology, soils | Sonnet | done | Only SoilGrids is usable. The county plan has a landslide map without terms |
| S07 | Land cover, terrain, water rasters | Haiku | done | WorldCover, DEM and JRC water are open |
| S08 | Romanian public data | Sonnet | done | ANM daily grids since 1961, and APIA's farmland register, are CC BY 4.0 |
| S09 | Past floods | Sonnet | done | Since 2014: October 2016 and September 2024. List in [flood-events-galati.md](flood-events-galati.md) |
| S10 | Climate, fire, wind, hail | Haiku | done | ERA5-Land, NASA FIRMS and Global Wind Atlas usable with conditions |
| S11 | Buildings, population, industry | Haiku | done | Nothing ready. Licences unclear, or sites down |
| S12 | Satellite processing without Earth Engine | Sonnet | done | Copernicus openEO: free account, quota per month |
| S13 | Sentinel-2 archives without a login | Sonnet | done | All eight summers from Earth Search. Offset trap documented |
| S14 | Recheck EDO, EFFIS, JRC EFAS and GloFAS flood maps, ESDAC, GHSL, EEA industry data | Sonnet | waiting: sites down until January 4, 2027 | |
| A01 | County-scale code audit | Sonnet | done | [PLATFORM_AUDIT.md](PLATFORM_AUDIT.md) |

## Platform

| ID | Task | Model | Status | Notes |
|---|---|---|---|---|
| P01 | Pinned county outline, 65 UATs, cell rule | Opus | done | `landcheck/ingest/aoi.py`, 111,513 cells |
| P02 | New hazard types `surface_water`, `seismic_hazard`, `extreme_rainfall`, `extreme_temperature`, units `dates`, `mm`, `°C`, `g` | Opus | done | Contract change: PRD Section 12 and the API in one PR, the web labels (W01) before a dataset uses them |
| P03 | Compact storage for grid layers, fast loading, `--exclude` in the merge | Sonnet | done | 30 county layers load in 6 s, 4 to 8 MB each. The layer-format owner reviews it (PRD D-06) |
| P04 | Merge the county layers into dataset `galati-county` v1 | Opus | done as preview v7 | 28 layers, 173 MB. Same zones as v6, clearer texts. The version for the repository is built after the code is committed, so its `code_commit` is a real commit |
| W01 | Web app for the county: default view, layer groups, source labels, pages for new hazards, drawing layers only when on | Sonnet | done | Tested on a preview dataset |
| W02 | Limit whole-county `/zones` requests | Sonnet | done | At most 25,000 zones per request, `400 BBOX_TOO_LARGE` (PRD 12.5, 12.7) |
| W03 | Search with pasted coordinates, PDF export for a county-wide zone | Sonnet | done | |
| W04 | Fix the findings of C05 | Sonnet | done | Checked again by the reviewer: C07 |
| W05 | Final screenshots for Raul | Sonnet, retaken by a script | done | On preview v7 |
| W06 | Draw one county-wide layer at a time, shade rain, temperature and shaking by value, name the area after the served dataset | Sonnet | done | Checked in C08 |
| W07 | Flood-zone hatching missing in the first map tiles and in the PDF | Opus | done | Also in the current app: its own PR, before the county ones |
| W10 | Findings of C08, each official flood zone hatched in its own legend colour, and the more likely zone drawn on top | Opus | done | |
| W09 | Texts found by C09: cells with water counted as "No water detected", rain and temperature called "Observed" though ANM calculated them between stations, floods hidden behind modelled zones on the Overview, file names and Romanian terms in the layer texts | Opus | done | Seven sources rebuilt for the texts |
| W08 | Section pages and PDF map with county data: land-cover shares were drawn as "Median NDVI", a wrong rule for when a flood cell counts, figures of one town without saying so, chart labels on phones, land cover painted over floods in the PDF | Opus | done | The test data now has the county's real layer order |
| P05 | Legend colours: no purple (sample data), no orange (own analysis), 3:1 contrast | Opus | done | `tests/test_legend_colours.py`. The rebuilt sources have identical zones |
| P06 | Faster start with 28 layers | Opus | done | In the production image 38 to 48 s, depending on the number of processors. The validity checks run side by side, and the page figures no longer merge flood zones that do not overlap (19 s less) |

## Data builds

| ID | Task | Model | Status | Layers |
|---|---|---|---|---|
| B01 | CEMS GFM: the 2016 and 2024 floods | Sonnet | done | 2. A flood-dates layer since 2015 was built and rejected: mostly wet fields, not floods (card `cems-gfm`) |
| B02 | ANAR flood-hazard zones, cycle II and cycle I | Sonnet | done | 7 (3 of cycle I parked) |
| B03 | ESA WorldCover 2020 and 2021 | Sonnet | done | 2 |
| B04 | JRC surface water history | Sonnet | done | 1 |
| B05 | ANM heaviest 1-day and 5-day rain, 1961 to 2025 | Sonnet | done | 2 |
| B06 | ESHM20 earthquake shaking, 475 and 2,475 years | Sonnet | done | 2 |
| B07 | APIA farmland register 2026 | Sonnet | done | 1 |
| B08 | Summer NDVI 2018 to 2025 for the county | Sonnet, then a plain script | done | 8. Gaps of the archive in 2018, 2019 and 2023 filled from its older collection |
| B09 | EGMS vertical ground motion for the county | Opus | waiting: F01 | 1. The builder now cuts to the county outline and writes the credit Copernicus asks for, so the build is one command once the tiles are there |
| B10 | ANM record heat and cold | Sonnet | done | 2 |
| B11 | JRC EFAS and GloFAS flood models, as a comparison for rivers ANAR did not map | Sonnet | waiting: S14 | |
| B12 | EFFIS burnt areas, EDO drought | Sonnet | waiting: S14 | |

## Checks

| ID | Task | Model | Status | Result |
|---|---|---|---|---|
| C01 | Every layer against its original source, by an agent that built none of them | Sonnet | done | All new layers match. The pilot's EGMS layer has 114 cells outside the county |
| C02 | Review of the ingest code | Sonnet | done | 15 findings fixed. The rebuilds changed no zone value |
| C03 | Review of the storage and API code | Sonnet | done | 8 findings fixed |
| C04 | Changed and new layers of the final merge against their sources | Opus | done for v5 | All eight NDVI years match their rasters. Its zones are identical in v6 |
| C05 | Review of the web app | Sonnet | done | 1 serious, 3 medium, 6 small findings: W04 and P05 |
| C06 | Review of the server and data code changed after C03 | Sonnet | done | Ready with nits. All fixed, and the breaks it got past the tests are now caught |
| C07 | Second pass of the web review on the final dataset and on the pilot | Sonnet | done | Ready with nits, fixed in W06. It did not look at the section pages: see W08 |
| C08 | Third pass of the web review: W06, W07 and the PDF map | Sonnet | done | One bug (picking another year handed the map to another layer) and four small points, fixed in W10. 28 random steps and the real pixel colours matched the rules |
| C10 | Every cell of the rain, temperature, water, land-cover and farmland layers against the sources. C01 had checked samples of 71 to 130 cells | Sonnet | done | No difference in any of the 9 layers. 79 cells at the county's edge lie on farmland blocks of neighbouring counties, which the layer does not count: now in its limitations |
| C12 | The three CEMS flood layers against the published packages (they had been copied from the pilot unchecked) | Opus | done | A fresh build gives identical zones, and a separate program finds the same areas to within 0.6 ha |
| C13 | The fixes for C09 and the new layer texts, by the same agent | Sonnet | done | Every fix is right and all numbers still match. Three small wordings changed after it |
| C11 | Each planned PR alone, in the same image and with the same steps as the Dockerfile's test stage | script | done | All seven parts pass alone. It found three tests that need Git, which that image does not have: the image build would have failed after the merge. Fixed |
| C09 | Every sentence, number and chart on every screen against the data files, by an agent that saw none of it before | Sonnet | done | Every number is right (166 table cells, 329 evidence checks, all histograms). 13 texts were wrong or unclear: fixed in W09, apart from the two legal pages (plan, decision 6) |

## Only a person can do these

| ID | Task | For |
|---|---|---|
| F01 | Log in to egms.land.copernicus.eu and download Ortho, vertical, release 2020-2025, tiles E56N26, E57N26, E56N27, E57N27 | B09 |
| F02 | Ask ANCPI for the credit wording (`dmpsig@ancpi.ro`). Optional: the layer already credits ANCPI | P01 |
| F03 | Ask the County Council for the GIS version of the landslide hazard map in the county plan, and its terms | Landslides |
| F04 | Settle ANAR's older portal terms before insurers use the app (PRD D-09) | B02 |
| F05 | Confirm the new seismic code P100-1/2025 on the Monitorul Oficial, and its values for the county's towns | B06 |
| F06 | Decide on context layers (buildings, population) and share-alike data (ODbL) | Later waves |

## Parked

| Source | Why |
|---|---|
| ANAR cycle I | Older than cycle II, which replaces it |
| E-OBS (whole Europe), ESWD hail reports, EM-DAT, Global Flood Database, Earth Engine for a product sold to insurers | Non-commercial terms |
| Copernicus "s2cloudless" after 2017 | Non-commercial, share-alike |
| ANCPI parcels and buildings map service | Terms limit it to the works it was requested for |
