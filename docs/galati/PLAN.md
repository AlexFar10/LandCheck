# Galați County data plan

**Status:** December 25, 2026. Every layer is built and checked against its source. Nothing here is committed yet.
**Board:** [TASKS.md](TASKS.md). **Source cards:** [sources/](sources/). **Code audit:** [PLATFORM_AUDIT.md](PLATFORM_AUDIT.md).

## 1. Goal

Serve every hazard source that Land Check may use, for the whole of Galați County. Today the app covers the Pechea pilot (about 564 km²) and Galați city for ground motion. The county build keeps the same app, API and layer format ([LAYER_FORMAT.md](../LAYER_FORMAT.md)).

"All the data possible" means every source that passes the inclusion rule in Section 2. Sources that fail it stay listed, with the reason, so nobody has to research them again.

## 2. Inclusion rule

A source goes into the county dataset only when all of these hold:

1. **It covers the county**, or a known part of it. The rest reads as `no_coverage`, never as "not flooded" or "stable".
2. **Its terms allow our use:** shown in an app that insurers use, and derived data published in this public repository, with credit. If the terms allow showing it but not publishing derived data, it is a separate decision (Section 8).
3. **It says something we can state.** The layer shows the source's own category or measurement, never Low, Medium or High (AGENTS.md rule 3).
4. **It can be pinned:** a version, a date or period, and a checksum.

Everything else stays parked in its source card, with the reason.

## 3. What the app serves today

`pilot-pechea` v5 has 15 layers. Counts are from its manifest.

| Layers | Kind | Area covered | Zones |
|---|---|---|---:|
| CEMS EMSR758 AOI03: First Estimate, Delineation, Monitoring 1 | Source polygons | Pechea | 108 / 131 / 237 |
| Sentinel-1 flood extent, 2024-09-14 and 2016-10-14 | Grid, 200 m | Pechea | 15,119 each |
| Summer NDVI, 2018 to 2025 | Grid, 200 m | Pechea | 15,598 each |
| EGMS Ortho vertical, 2020 to 2025 | Grid, 200 m | Galați city | 2,289 |
| ANAR flood-hazard zones, 1%, cycle II | Source polygons | Pechea | 40 |

So the first gain is cheap: run the sources we already trust over the whole county.

## 4. Source inventory

Every source has a card in [sources/](sources/), with its coverage, access, licence quotes and open questions. This table is the short version.

### In the county dataset: 28 layers

| Source | Adds | Licence | Layers |
|---|---|---|---:|
| Copernicus GFM (`cems-gfm`) | The October 2016 and September 2024 floods, county-wide. The flood-dates count since 2015 was rejected as unreliable | Free, credit CEMS | 2 |
| ANAR flood-hazard maps, cycle II (`anar-flood-maps`) | Official 10%, 1% and 0.1% flood zones, and 1% with climate change | CC BY 4.0 by ANAR's letter | 4 |
| Copernicus EMS, EMSR758 (`cems-rapid-mapping-galati`) | The September 2024 flood near Pechea. The only activation with a product in the county | Free, credit CEMS | 3 |
| ANM daily grids (`anm-gridded-climate`) | Heaviest 1-day and 5-day rain, record heat and cold, 1961 to 2025 | CC BY 4.0 | 4 |
| ESHM20 (`efehr-eshm20`) | Earthquake shaking on rock, 475 and 2,475 years | CC BY 4.0 | 2 |
| EGMS Ortho (`egms-ortho-l3`) | Ground motion. Galați city now, the county after F01 | Free, credit CLMS | 1 |
| JRC Global Surface Water (`jrc-gsw`) | Where water was seen, 1984 to 2024 | Free, credit EC JRC/Google | 1 |
| Sentinel-2 (`sentinel2-l2a-open-archives`) | Summer vegetation (NDVI), 2018 to 2025 | Free, credit Copernicus | 8 |
| ESA WorldCover (`esa-worldcover`) | Land cover 2020 and 2021 | CC BY 4.0 | 2 |
| APIA farmland register (`apia-lpis`) | Main agricultural land use, 2026 | CC BY 4.0 | 1 |

The county outline and the 65 administrative units come from ANCPI, and their names and codes from INS SIRUTA, both CC BY 4.0. Eurostat's boundaries must not be used: their terms exclude commercial use. The pilot's Galați city box (PRD Section 5.1) was taken from them and has to be replaced.

### Next, when they can be read again or permission arrives

| Source | Waits for |
|---|---|
| JRC EFAS and GloFAS river-flood models. They would show rivers that ANAR did not map | JRC site, down until about January 4, 2027 |
| EFFIS burnt areas, EDO drought, ESDAC landslides and soils, GHSL, EEA industrial sites | The same sites |
| ANAR dams, dikes and flood-risk river stretches | A layer kind for lines and points |
| The landslide hazard map in the county plan (PATJ) | The County Council's GIS file and terms |
| Buildings and population | Raul's decision on context layers, and clear licences |

### Not used

E-OBS for all of Europe, ESWD hail reports, EM-DAT, the Global Flood Database and Earth Engine have terms that exclude our use. ANCPI's parcel and building maps may only be used for the works they were requested for. ANAR's risk file has classes 0 to 3 without a meaning. ANAR cycle I is built but not served, because cycle II replaces it.

## 5. Platform work

The audit ([PLATFORM_AUDIT.md](PLATFORM_AUDIT.md)) measured what the county needs:

- **Grid.** The existing 200 m grid contains the whole county: 111,513 cells with at least half of their area inside ANCPI's outline. No new grid is needed.
- **Size and load time.** As GeoJSON, one county layer is about 65 MB and takes 5 to 6 seconds to load, so 30 layers would take minutes to start. **Fixed:** grid layers are stored as cell tables (LAYER_FORMAT, "Cell tables"), 3.6 to 7.9 MB each, and 30 of them load in 6 seconds. The whole county dataset (28 layers, 173 MB) starts in about 25 seconds on the test machine, most of it spent checking the four ANAR layers, whose shapes have up to 256,000 points. The pilot starts in 9 seconds there. The API's answers did not change: 994 requests gave the same bytes.
- **Pilot-specific code.** Ingest commands now take an area of interest and a dataset id. The pilot commands keep their results.
- **Contract.** New hazard types `surface_water`, `seismic_hazard`, `extreme_rainfall` and `extreme_temperature`, and the units `dates`, `mm`, `°C` and `g`. PRD Section 12 and the API change in the same PR, and the web app gets their names and pages before a dataset uses them.
- **Web app.** The county as the default view, six groups of layers, true source labels, and map layers drawn only when switched on.
- **Large requests.** One request for every zone of the county returned 841 MB. The API now answers at most 25,000 zones, and otherwise asks for a smaller area (PRD 12.5). The PDF export keeps its map under that limit.
- **Outlines.** The app loads every layer's coverage when it opens. Grid layers send it without the points on straight edges, and the four ANAR layers, with up to 256,000 points each, send the grid cells that touch it (PRD 12.4).

## 6. How the subagents do the work

The work is split so that most of it can go to Haiku and Sonnet subagents. The main session only coordinates, takes the decisions to Raul and merges the results.

| Role (`.claude/agents/`) | Model | Does | Never does |
|---|---|---|---|
| `lc-source-scout` | Haiku, or Sonnet for hard licences | Checks one source and writes its card | Accounts, logins, code |
| `lc-fetcher` | Haiku | Downloads and pins an approved source outside Git | Processing, git |
| `lc-ingest-builder` | Sonnet | Writes one ingest command with tests, in its own worktree | Commit, push, download |
| `lc-data-checker` | Sonnet | Checks a built dataset against the raw source, with another tool | Fixes |
| `lc-reviewer` | Sonnet | Reviews the diff against AGENTS.md before Raul sees it | Edits |
| Main session | Opus | Runs the board, spawns the roles, resolves conflicts, asks Raul | Skip the check or review step |

**The loop for one wave:**

1. Take every task on the board whose dependencies are done.
2. Give each build task its own git worktree and branch, created from `origin/dev`.
3. Start all of them at once, each with its role file, the path to its task section and its worktree.
4. When a build finishes, run `lc-data-checker` (if it built data), then `lc-reviewer`.
5. Update the board. Take problems and decisions to Raul in one list.
6. After Raul's OK: one commit and one PR per task, into `dev`, with a team reviewer.

**Keeping parallel work apart:** tasks that change shared files (`landcheck/api/models.py`, `docs/LAYER_FORMAT.md`, `config/*.yaml`, `web/src/legendStyle.ts`) run first and one at a time. Source builds only add their own files, so they can run in parallel.

**What stays with a person:** accepting licences and terms, creating accounts and logging in (EGMS needs EU Login), decisions in Section 8, and every commit, push, PR, issue and merge.

## 7. Waves

| Wave | What | State |
|---|---|---|
| 0 | Source cards and the code audit | Done |
| 1 | County outline, area-of-interest arguments, new hazard types, cell-table storage | Done |
| 2 | County layers from the sources in Section 4 | Done ([TASKS.md](TASKS.md)) |
| 3 | Merge into `galati-county` v1, the web app, checks by separate agents, screenshots for Raul | Done as a checked preview. The final merge follows PRs 1 to 5 (Section 8) |
| 4 | One issue and one PR per part, into `dev`, with team review | Running: Raul agreed on December 25, 2026 |
| 5 | January: the sources whose sites are down, and the county EGMS tiles | Planned |

## 8. Decisions for Raul

1. **PRs.** Decided on December 25, 2026: the work goes to GitHub as one issue per part and one PR per part into `dev`, in the order below.
2. **What the app serves.** Switch from `pilot-pechea` v5 to `galati-county` v1 after review? The same change should raise the container's `--start-period` from 30 to 60 seconds: in the production image the county takes 38 to 48 seconds to start, depending on the number of processors, and the pilot 17. The county dataset leaves out the two Pechea flood maps made on Earth Engine's non-commercial account (PRD D-17). The Copernicus flood archive replaces them.
3. **Ground motion.** The four EGMS tiles (F01 on the board) need a person's EU login. Raul plans to download them. Until then the layer covers Galați city only, and its pages say so.
4. **Context layers.** Only hazards, or also buildings and population later?
5. **Share-alike data.** May data under the Open Database License go into the public repository, kept separate and with its notice?
6. **Legal texts.** The privacy and terms pages still say Pechea. The terms also say that values are shown "as the source measured or published them". That is not true for most layers, the pilot's ground layer included: Land Check calculates a median, a share or a maximum per cell, and the app says so. Suggested sentence: "Values come from the sources. Where Land Check calculated a value from them, such as the median of a 200 m cell, the app says so."

### Proposed PRs

First comes a small fix that does not depend on the county. In the current app, the hatching of the official flood zone is missing in the map tiles that load first, in the middle of Pechea for example, and in the PDF. Only the outline shows there. The fix changes one function and its tests, works with the pilot dataset, and goes into `dev` as a PR of its own.

The county PRs follow. Each one builds on the ones before it. Each part passes the full tests alone, in the same image and with the same steps as the Dockerfile's test stage. Sizes are added lines, code and tests. A PR is opened once the one before it is merged, so that each shows only its own changes.

| PR | Issue | Contents | Size | Team area |
|---|---|---|---|---|
| 0 | #182 | The hatch fix above | 10 + 40 | Web |
| 1 | #184 | This plan with the source cards and the subagent roles, the county outline and its cell rule, new hazard types and units | 360 + 240, and 4,500 lines of docs | Layer format |
| 2 | #185 | Cell-table storage, faster loading, request limit, lighter outlines, merge options | 1,750 + 1,450 | Layer format and core |
| 3 | #186 | Floods: ANAR for the county, Copernicus GFM | 1,600 + 650 | Flood |
| 4 | #187 | Weather and earthquakes: ANM rain and temperature, ESHM20 | 1,600 + 760 | |
| 5 | #188 | Water and land: JRC water, WorldCover, APIA register, Sentinel-2 NDVI without a login | 2,450 + 1,520 | Land use |
| 6 | #189 | Web app for the county | 2,100 + 2,150 | Web |
| 7 | #190 | Dataset `galati-county` v1 (28 layers, 173 MB, about 23 MB compressed), README and AGENTS.md | Data and docs | All |

The dataset is built again after PRs 1 to 5 are committed, so that its `code_commit` names a real commit, and its zones are compared with the checked preview. PR 7 does not change what the container serves: that is decision 2.

## 9. Rules that carry over

- AGENTS.md applies to every subagent. The most important ones here: no data is never low risk, no invented facts, thresholds need a source, areas in EPSG:32635.
- Each layer keeps its own coverage. A county layer built from two Sentinel-1 passes, for example, may miss a corner of the county: that corner reads `no_coverage`.
- No combined score, no premiums, no live processing on a click (AGENTS.md rules 4 and 8).
- The repository is public. No server addresses, tokens or personal data in cards, code or tasks.

## 10. Out of scope

National coverage, premium or pricing models, legal buildability, and any satellite processing triggered by a user.
