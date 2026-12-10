# Demo checklist and pitch deck guide

Issue [#124](https://github.com/AlexFar10/LandCheck/issues/124). Everything the app can show on December 11, how to show it, what may be said about it, and how to build the pitch deck from it.

It is written so that a teammate or a coding agent can work from it without other context. Read it together with:

- [`DEMO_WALKTHROUGH.md`](DEMO_WALKTHROUGH.md): the spoken script, in Romanian and English (#54). It predates most of the features below. See "What the walkthrough needs to change" at the end.
- [`PRD.md`](PRD.md): Section 21 (demo script), Section 8 (wording rules), Section 7.2 (source facts) and Section 16 (backlog).
- [`DESIGN.md`](DESIGN.md): what the screen looks like and why.

## The facts that frame the demo

| Fact | Value | Source |
|---|---|---|
| Demo | ROSPIN, Friday December 11, 2026, a slot of about 5 minutes | AGENTS.md, PRD 21 |
| Release freeze | Thursday December 10. No major merges after it | PRD 15 |
| Deployed branch | The app runs from `dev` until December 10, then from `main` | #55 |
| Pilot zone | Pechea, Galați County (Copernicus EMS EMSR758, AOI03), and Galați city for ground movement | PRD D-01 |
| Product | A screening tool for insurance analysts: documented hazards with source, date, meaning and limitations. No risk score | AGENTS.md rules 1 to 9 |
| Sign-in | On for the demo (D-16). Accounts need an invite code. Google sign-in is off on the deployed app | PRD 12.8, 21 |

The deployed address and any account passwords are never written in this repository. Ask Raul.

## Feature checklist

Status on December 8: **Live** means it is on `dev` and on the deployed app (commit `48b36bc`, `pilot-pechea` v4, as `/health` reported after the redeploy on December 8). **Pending** means it waits for a PR.

Tick a box only after seeing the feature work on the deployed app with the demo account.

### 1. Sign-in (LC-36, #73)

- [ ] **Live.** The app opens on "Sign in". "Create account" needs an invite code (format `0000-XXXXX-XXXXX`). A wrong or reused code, and a wrong password, are refused. The header shows "Signed in as …" and "Sign out".
- **Show it:** only if asked. Sign in before the session starts (PRD 21).
- **Say:** "Only invited analysts can open it. Passwords are stored as bcrypt hashes."
- Screenshots: `design/screenshots/08-sign-in-1440.jpg`, `09-create-account-invalid-invite-1440.jpg`, `10-signed-in-1440.jpg`.

### 2. The map screen (LC-35, #72, #110)

- [ ] **Live.** Header: "Land Check", "Pilot: Pechea, Galați County. Screening only.", the address search, the account.
- [ ] Three columns: the menu on the left, the evidence, then the map with the search and the layers card over its left side (#145).
- [ ] **Live (#130).** Below 900 px the map comes first, then an Evidence/Layers switch (two buttons) and the chosen panel. Selecting a place switches to Evidence.
- [ ] OpenStreetMap basemap with its credit on the map (D-12).
- [ ] The dashed line is the coverage boundary of the visible layers.
- [ ] The disclaimer sits under the evidence, and "Sources and method" is in the menu.
- Design rules and the motion table: [`DESIGN.md`](DESIGN.md). Screenshots: `design/screenshots/110-zone-selected-1440.jpg`, `110-place-selected-1440.jpg`.

### 3. Layers sidebar (LC-19, #34, #110)

- [ ] **Live.** Three module sections: Flood, Ground stability, Land use. Each has a chevron that folds it and a count such as "1 of 5 on".
- [ ] Folding hides only the layers that are off. A layer on the map keeps its row and its legend.
- [ ] Each row: checkbox, title, source tag ("CEMS reference", or orange "Land Check analysis"), and a chevron that opens the details. The details hold the date, sensor, source link, meaning, limitations, method and dataset version.
- [ ] A switched-on layer shows its legend in its row: a swatch and a text label for each colour, so no colour stands alone.
- [ ] The coverage-boundary line is explained once, under the sections.
- [ ] A module without any layer shows a dashed "Not assessed" badge.
- [ ] **Live (#130).** A product with one layer a year is one card with a year picker: "Summer vegetation (NDVI)" with 2018 to 2025. Only the picked year is on the map, because the years share their colours. While the card is off, the picked year is the one the evidence panel lists.

### 4. The layers in the data

The deployed app serves `pilot-pechea` **v4** (#128, on `48b36bc` as checked on `/health` on December 8): v3 (#101: v2 plus the land-use and October 2016 layers) with the October 2016 layer drawn from its 10 m pixels. Check the version on `/health`.

| Layer title (as in the app) | Module | Date | Sensor | Drawn as | In |
|---|---|---|---|---|---|
| Flood extent, first estimate (14 Sep 2024) | Flood | 2024-09-14 | Sentinel-1 | CEMS polygons | v2 to v4 |
| Flood extent, delineation (15 Sep 2024), **on by default** | Flood | 2024-09-15 | PAZ | CEMS polygons | v2 to v4 |
| Flood extent, monitoring 1 (17 Sep 2024) | Flood | 2024-09-17 | COSMO-SkyMed Second Generation | CEMS polygons | v2 to v4 |
| Flood extent, Land Check Sentinel-1 (14 Sep 2024) | Flood | 2024-09-14 | Sentinel-1 | 10 m raster from v3 (#98, #101), 200 m cells in v2 | v2 to v4 |
| Flood extent, Land Check Sentinel-1 (14 Oct 2016) | Flood | 2016-10-14 | Sentinel-1 | 10 m raster in v4 (#128), grey 200 m cells in v3 | v3, v4 |
| Ground movement, vertical (EGMS 2020-2025) | Ground stability | up to 2025-11-25 | Sentinel-1 (EGMS) | 200 m cells | v2 to v4 |
| Summer vegetation (NDVI), 2018 to 2025, one layer a year | Land use | 31 August of each year | Sentinel-2 MSI | 200 m cells | v3, v4 |

Facts from `datasets/pilot-pechea/v*/manifest.json`. Only the 15 September layer is on when the app opens.

### 5. Click a place: the evidence panel (LC-20, #35, #110)

- [ ] **Live.** Before a click: "Select a mapped area to see its evidence."
- [ ] Click a blue flood area: module label, layer title, a filled "Observed" badge, "Flooding observed on 2024-09-15.", then the details (classification, measurement, sensor, source, what it means, limitations).
- [ ] A missing value reads "Not available", never 0.
- [ ] "Citation and technical details" opens the citation with a copy button, the zone ID, and the method and dataset version.
- [ ] Click inside the coverage, away from any flood: "No flooding mapped in this acquisition. This does not mean the area is safe."
- [ ] Click outside the dashed line: "No data for this area. This does not mean the area is safe."
- [ ] A module with no layer: "This module has not been assessed here." (#121)
- [ ] Above a clicked or searched point: "This describes the area around the point. It is not a finding about one property."
- [ ] Error state: "Evidence could not be loaded. Try again." with a "Try again" button.
- [ ] **Live (#130).** Every module answers at the clicked place, including its layers that are off. Under the layers on the map, "Not on the map:" lists the others, each with its badge (Observed, Not observed, No data) and an eye button, "Show on map", that switches it on. A note follows: "Not observed, No data and Not assessed do not mean the area is safe."
- [ ] **Live (#130).** After a click on a mapped area, "Other layers at this place" lists what the other layers say about the same point, in the same form. If they cannot be loaded: "The other layers could not be loaded for this place."
- [ ] **Live (#130).** Esc clears the selection, unless a dialog is open or the search box is being edited.
- [ ] **Live (#130).** The address bar keeps the view after `#`: the selected place, the selected area and the layers on the map. A reload or a copied link opens the same view. The part after `#` is never sent to the server, and a searched address's text is never kept, only its point.
- These four coverage states are product rule 1. They are the core of the pitch: **no data is never low risk.**
- Screenshots: `design/screenshots/01-flood-zone-selected-1440.jpg`, `03-inside-coverage-nothing-mapped-1440.jpg`, `04-outside-coverage-1440.jpg`.

### 6. Ground movement in Galați (C3, #27, #65)

- [ ] **Live**, off by default. Switch on "Ground movement, vertical (EGMS 2020-2025)", move to central Galați and click a cell. The walkthrough uses cell `E580800_N5031800` near 45.4359 N, 28.0343 E.
- [ ] The panel shows a measured vertical velocity in mm/year, the median of the EGMS points in the 200 m cell. It is a measurement, not a class.
- **Say:** the value the app shows, nothing else. The walkthrough expects about −4.2 mm/year for that cell. Check it on the deployed app.

### 7. Our own Sentinel-1 flood map (C5, #25, #26, #98)

- [ ] **Live**, off by default. "Flood extent, Land Check Sentinel-1 (14 Sep 2024)", tagged "Land Check analysis" in orange.
- [ ] Since v3 (#101) the map draws it from the 10 m raster, not 200 m cells. The evidence still comes from the 200 m cell.
- [ ] "Flood extent, Land Check Sentinel-1 (14 Oct 2016)", off by default, is the same method on the October 2016 flood. It has no reference map. In v4 (#128) it is drawn from its 10 m pixels; in v3 its cells are grey. It is not in the walkthrough: mention it only if asked, with its limitations.
- **Say:** "We made this layer ourselves from Sentinel-1 radar. It is a comparison layer, not a validated result." Its agreement with the CEMS first estimate is **not independent validation**, because both come from the same image ([`S1_FLOOD_METHOD.md`](S1_FLOOD_METHOD.md) Section 3).

### 8. Land use: summer vegetation (C4, #28, #88)

- [ ] **Live since v3 (#101).** Eight layers, one a year from 2018 to 2025, off by default. Each 200 m cell has a vegetation class from the summer NDVI median. Since #130 they are one card with a year picker (Section 3).
- **Say:** "A vegetation class per cell and year from Sentinel-2." Do not call it a land-use map or a risk.

### 9. Address search (LC-33, #70, #112)

- [ ] **Live**, if the deployed app has its geocoder key (added December 6). Type at least 3 characters, for example "Pechea, Galați", and press Enter.
- [ ] Found: "Showing the area around …". The map flies to about 3 to 10 km across (zoom 13) and opens the evidence of the point.
- [ ] Outside the pilot: "… is outside the areas where Land Check has data. This does not mean the area is safe."
- [ ] Not found, unavailable and too many searches each have their own message, and none suggests safety.
- [ ] The privacy line: the address goes to OpenCage and Land Check does not log or store it.
- **Limits:** about 1 search a second for everyone (OpenCage free trial). Do not type fast in a row during the demo.

### 10. PDF export (LC-34, #71, #114, #118, #119)

- [ ] **Live.** With a place selected, click "Export PDF" in the evidence panel. A dialog shows that the report is being prepared, then the browser's print dialog opens. Choose "Save as PDF" and turn off the browser's headers and footers.
- [ ] The report: the disclaimer at the top, the place and export date, a map image at print resolution with the visible layers and their legend, the evidence of each visible layer, and "Data credits" at the end.
- [ ] Every module appears. A module without layers says "Not assessed". One whose layers are all switched off says "Not included: this module's layers were switched off for this report. This does not mean the area is safe."
- [ ] If OpenStreetMap does not answer in 15 s, the map is drawn without it and the PDF says so. Any other failure gives no PDF at all.
- **Timing:** up to 60 s by requirement. Local tests on December 6 took 6 to 22 s. Prepare one PDF before the demo and keep it open in a tab.
- **Browser:** use Chrome. Firefox and Safari are untested.
- The PDF does not print the zone ID, method or dataset version (Raul's decision, #118). They stay in the app.

### 11. Sources and method (LC-25, FR-22, #53)

- [ ] **Live.** "Sources and method" in the menu opens the page of that name: the house rules, how to read the map, how the Copernicus EMS layers are prepared, and each layer's source, date, method, limitations and citation, all from the API.
- [ ] **Live.** Overview, Flood, Ground stability and Summer vegetation in the menu open their pages (#146). Every figure comes from `GET /api/v1/summary`. The Sentinel-1 maps show cells, not hectares. "Map" returns to the map as it was.

### 12. Sample data guard (rule 6)

- [ ] Without a real dataset the API serves a labelled fixture, and the app shows a purple "SAMPLE DATA" banner and a dashed purple frame. **If the banner shows during the demo, stop and use the fallback.**

### 13. Behind the screen (for the deck, not for the live demo)

| Part | What it does | Where |
|---|---|---|
| API | FastAPI. `/health`, `/api/v1/layers`, `/api/v1/zones` by bbox or ID, vector tiles, raster tiles and images, address search, sign-in | PRD 12, `landcheck/api/` |
| Rate limits | Raster images, raster tiles and address search have per-client and overall limits, and answer 429 with Retry-After | PRD 12.12, `landcheck/api/limits.py` |
| Layer format | Every module writes the same dataset format: manifest with checksums, the four coverage states, a 200 m grid (`config/grid.yaml`), optional full-resolution rasters | [`LAYER_FORMAT.md`](LAYER_FORMAT.md) |
| CEMS ingest | Downloads pinned by checksum, invalid geometry repaired and recorded, identical output on every run | `landcheck/ingest/`, PRD 7 |
| Our Sentinel-1 processing | Flood extent from radar thresholds, versioned in `config/thresholds.yaml` | [`S1_FLOOD_METHOD.md`](S1_FLOOD_METHOD.md) |
| Validation | Counts, areas, IoU against the source, and API values against the dataset | [`validation/README.md`](validation/README.md) |
| Precomputed data | A click never processes satellite data (rule 8). The app only reads the datasets in `datasets/` | AGENTS.md |
| Delivery | GitHub CI on every PR. The Docker build runs lint and tests again, and a failed build leaves the previous version live | [`DEPLOYMENT.md`](DEPLOYMENT.md) |

## Before the demo

### The day before (December 10)

- [ ] `pilot-pechea` v4 (#128) is deployed: `/health` reports `"dataset_version":"v4"`. The walkthrough's layer steps depend on it.
- [ ] The full demo path is tested on the deployed app by someone other than the presenter (#52).
- [ ] The walkthrough is rehearsed twice by two people, with real times in its table (#54).
- [ ] `main` holds the release and the deployed app reports the expected commit and dataset version on `/health` (#55).
- [ ] The fallback is ready: a recording or a screenshot sequence of the whole script, and a local run tested with the network off. At least two people have the files (#56).
- [ ] A demo account exists, made from a fresh invite code, and its password is shared outside GitHub.

### One hour before

- [ ] Sign in with the demo account. Chrome, full screen, zoom 100 %.
- [ ] No purple "SAMPLE DATA" banner.
- [ ] Only "Flood extent, delineation (15 Sep 2024)" is on.
- [ ] Click a blue area, then "Clear selection". The panel reads "Select a mapped area to see its evidence."
- [ ] Run one address search, to see that the geocoder answers.
- [ ] Export one PDF, and keep it open in a second tab.
- [ ] The Copernicus EMSR758 page is open in a third tab, and the fallback in a fourth.
- [ ] One person speaks and one drives the mouse.

## What may and may not be said

These come from the product rules in AGENTS.md and PRD Section 8. They apply to the demo, the deck and the speaker notes.

- **Never** say or write "safe", "low risk", "risk score" or "probability" as a result. An empty area means "nothing mapped in this image" or "no data".
- **Every number** must come from the running app, or from a file named in this document. The cards no longer show feature counts, so the 131, 108 and 237 areas come from the manifests and PRD 7.2, not from the screen.
- **No combined hazard score.** Each layer is separate evidence.
- **Our Sentinel-1 layer is not validated.** Agreement with CEMS is not independent validation.
- **No engineering, legal, underwriting or premium conclusions.** The tool is screening.
- **Sample data** is never shown as a result.
- Do not compare flood areas between dates as "the flood grew or shrank": the sensors and resolutions differ.
- Do not quote 918.4 ha (PRD 7.2 says not to show it until it is explained).
- The deployed address, invite codes, passwords and server details never go on a slide or in the repository.

## Pitch deck guide

A deck of about 10 slides that frames the live demo. The live demo is the centre: the slides set up the problem before it and the method, limits and next steps after it.

| # | Slide | Content | Facts and where they come from |
|---|---|---|---|
| 1 | Title | Land Check: documented hazard evidence for insurance screening. Team names, ROSPIN, December 11, 2026 | PRD 1 |
| 2 | The problem | An analyst must know which documented hazards matter at a place before deciding what to inspect. Evidence is scattered across portals, formats and dates, and an empty map is easily read as "safe" | PRD 3 |
| 3 | What Land Check is | A map-first screening tool. Every result shows its source, date, meaning and limitations. It is not a risk score | AGENTS.md "Project", rules 1 to 9 |
| 4 | Four answers, never "safe" | Observed, not observed, no data, not assessed, each with the app's own sentence. This is the product's main rule | Section 5 above, PRD 8.2 and 10.3, `web/src/evidence.ts`. Screenshots 01, 03, 04 |
| 5 | Live demo | Switch to the app. Follow `DEMO_WALKTHROUGH.md`, with address search and the PDF export added | Sections 1 to 11 above |
| 6 | The data | CEMS EMSR758 flood maps (14, 15 and 17 September 2024), EGMS ground movement 2020 to 2025, Sentinel-2 summer vegetation 2018 to 2025, our own Sentinel-1 maps for 2024 and 2016 | The table in Section 4 above, `datasets/pilot-pechea/ATTRIBUTION.md`, PRD 7 |
| 7 | How we know it is right | The app serves the CEMS data unchanged: counts 108, 131 and 237 match the source, IoU 0.99 or more on random samples, and no mismatch between the API and the dataset. These checks do not show that CEMS itself is accurate | [`validation/README.md`](validation/README.md), December 2 |
| 8 | Our own processing | Sentinel-1 radar thresholds produce our flood map. Show both figures or neither: 95.6 % of the water we map is also mapped by CEMS, and we find 57.9 % of the water CEMS maps, so we miss about 42 %. CEMS used the same image, so this is not independent validation | [`S1_FLOOD_METHOD.md`](S1_FLOOD_METHOD.md) Section 3 |
| 9 | How it is built | FastAPI and precomputed datasets, React and MapLibre, one shared layer format with a 200 m grid, vector and raster tiles, invite-only sign-in, rate limits, CI and container deploys | Section 13 above |
| 10 | Limits and next steps | One pilot zone. Radar misses shallow water, water under vegetation and between buildings. Flood thresholds are not validated. Next: ANAR's official flood-hazard zones (C2; ANAR confirmed they are CC BY 4.0 and may be shown with credit, #37, but they are not in the app yet), more zones, paid geocoding (D-14), parcel summaries (FR-41) | Layer limitations in the manifests, PRD 4.4 and 19 |

**Building the deck**

- Take screenshots from the deployed app with the demo account, at 1440 px wide, or reuse `docs/design/screenshots/`. Crop out the browser's address bar, so the server address never shows.
- Use the app's own sentences on slide 4 verbatim, from `web/src/copy.ts` and `web/src/evidence.ts`.
- Credit every data source on the slide where it appears, with the text in `datasets/pilot-pechea/ATTRIBUTION.md`, and credit OpenStreetMap on every map image.
- Follow the app's look: IBM Plex Sans, slate neutrals, dark primary, purple only for sample data, orange only for Land Check analysis, never green ([`DESIGN.md`](DESIGN.md)).
- Every number on a slide needs a source in the table above. If a number is not there, leave it out or ask Raul.

**For an agent building the deck:** read this file, `DEMO_WALKTHROUGH.md`, `PRD.md` Sections 1, 3, 4, 7, 8 and 21, `validation/README.md`, `S1_FLOOD_METHOD.md` Section 3 and `datasets/pilot-pechea/ATTRIBUTION.md`. Use only the facts they contain. Do not invent figures, accuracy, customers, prices or market sizes. List anything you could not confirm on the last slide of your notes, not on the deck.

## What the walkthrough needs to change

`DEMO_WALKTHROUGH.md` was written on the earlier screens. PR #126 (Alex) updates it for the current app: the dataset label that is gone from the panel, the feature counts no longer on the cards, land use no longer "not assessed", the address search and PDF export steps, and sign-in. Step 3's "the credit on the map" stays right: the map shows each visible layer's own credit next to OpenStreetMap's (FR-20).

#130 is merged, so one more change is needed: each click now lists every layer under "Not on the map" or "Other layers at this place", including "Flood extent, Land Check Sentinel-1 (14 Oct 2016)" and the vegetation card, which the script says to leave off and not to discuss. The script should say what to answer if they are asked about (#54).
