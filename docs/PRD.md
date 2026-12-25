# Land Check: Product Requirements Document

| | |
|---|---|
| **Product** | Land Check, a map-first geographic hazard screening tool for insurance agencies |
| **Delivery target** | ROSPIN demonstration, December 11, 2026 |
| **Version** | 1.2 draft |
| **Date** | November 28, 2026 |
| **Requirements owner** | Raul |
| **Required reviewer** | Ceca |
| **Team** | Raul, Ceca, Bianca, Alexandra, Emilia, Stefana, Alexandru |
| **Status** | Draft for team review. Section 20 lists the decisions the team must confirm. |

This document was drafted with AI assistance from the team's addendum, the research dossier, the repository, and live checks of public data services. The team must review it before treating it as final.

**Evidence labels used in this document**

| Label | Meaning |
|---|---|
| **Verified** | Checked directly on November 23, 2026, or the date given in Appendix B, which records how. |
| **Proposed** | A recommendation the team can change. |
| **Needs confirmation** | Unknown or unverified. Do not build on it as fact. |

## Contents

1. [Summary](#1-summary)
2. [Source documents and reconciled conflicts](#2-source-documents-and-reconciled-conflicts)
3. [Problem, users and goals](#3-problem-users-and-goals)
4. [Scope](#4-scope)
5. [Pilot zone decision](#5-pilot-zone-decision)
6. [Current state and known defects](#6-current-state-and-known-defects)
7. [Data sources and provenance](#7-data-sources-and-provenance)
8. [Scientific rules and limitations](#8-scientific-rules-and-limitations)
9. [Functional requirements](#9-functional-requirements)
10. [User experience](#10-user-experience)
11. [Technical architecture](#11-technical-architecture)
12. [API contract](#12-api-contract)
13. [Non-functional requirements](#13-non-functional-requirements)
14. [Team and ownership](#14-team-and-ownership)
15. [Milestones and integration gates](#15-milestones-and-integration-gates)
16. [Backlog](#16-backlog)
17. [Git workflow](#17-git-workflow)
18. [Test and validation plan](#18-test-and-validation-plan)
19. [Risks](#19-risks)
20. [Decisions and confirmations](#20-decisions-and-confirmations)
21. [Demo script](#21-demo-script)
22. [Definition of done](#22-definition-of-done)
- [Appendix A: References](#appendix-a-references)
- [Appendix B: Verification log](#appendix-b-verification-log)
- [Appendix C: Glossary](#appendix-c-glossary)

---

## 1. Summary

An insurance analyst often needs a quick answer before inspecting a property or reviewing a portfolio: **which documented hazards may be relevant here, and what is the evidence?** That evidence is scattered across satellite products, emergency maps and government documents.

Land Check puts it on one map. For the December 11 demo, an analyst opens the Copernicus EMS flood extent for the September 2024 Pechea event and clicks a mapped area or a grid cell to see the source, observation date and limitations.

The MVP makes four product commitments:

1. **Evidence before scores.** The app shows source measurements and official categories. It does not invent a combined risk score.
2. **Unknown is not safe.** Missing data, no coverage and "nothing observed in this image" are displayed as different states. None of them is displayed as low risk.
3. **Every value is traceable.** Each displayed value links to a source, a date and a dataset version.
4. **The demo is deterministic.** Data is prepared offline, versioned and served from small REST responses. A click never starts satellite processing.

**Pilot region:** Galați County. Pechea (EMSR758 AOI03) is the primary area for flood mapping and conditional land use. Galați city is the area for the EGMS ground-motion layer, a must-have since December 2 (Section 5).

---

## 2. Source documents and reconciled conflicts

### 2.1 Source order

When sources disagree, use this order:

1. The addendum defines delivery constraints for scope, team, dates, workflow and stack. The [November 24 scope review](https://github.com/AlexFar10/LandCheck/issues/8) set the areas within the Galați County pilot. The [November 25 meeting](https://github.com/AlexFar10/LandCheck/issues/1) then made the Copernicus EMS polygons the required flood layer and Sentinel-1 optional. Where the two differ, November 25 applies.
2. This PRD turns the [addendum](Land_Check_PRD_Addendum_2_Week_MVP.md) and review decisions into buildable requirements.
3. [`deep-research-report.md`](deep-research-report.md): the reference for scientific method, data handling and validation, except where the addendum changes the product direction.
4. [`README.md`](../README.md) and the code: the current implementation and module contract.

The original concept document (`Idea(1).docx`) is cited by the dossier but is not in the repository. **Needs confirmation:** add it to `docs/` if the team wants it to remain a reference.

### 2.2 How conflicts were resolved

| Topic | Research dossier | Addendum | Decision in this PRD |
|---|---|---|---|
| Product | Lower Olt EO Monitor for reservoirs and vegetation | Land Check for insurance hazard screening | **Land Check** |
| Schedule | Five weeks | About two working weeks, demo December 11 | **Addendum dates** |
| Geography | Ipotești, Drăgănești, Frunzaru | One small pilot zone | **Galați County pilot**, with a Pechea core and a Galați city ground-motion area (Section 5) |
| Primary hazard | Surface-water extent anomaly | Flood history and/or official flood-hazard zones | **Pechea flood extent from Copernicus EMS EMSR758**. A team Sentinel-1 map is optional (P2) |
| Ground motion | Out of scope | Conditional | **Must-have (M14)**, decided December 2 |
| Insurance | Scoring excluded | Screening in scope, premiums and actuarial predictions excluded | **Screening only** |
| Processing | Async analysis jobs | Offline, precomputed data | **Precomputed** |
| Storage | PostGIS, Redis, S3, worker | GeoJSON first, PostGIS only if needed | **Versioned GeoJSON** |
| API | `/api/v1/analyses` and related routes | `/health`, `/api/v1/layers`, `/api/v1/zones` | **Addendum API** |
| Pages | Five pages | Minimum UI around one map | **One map workspace** |

**Carried forward from the dossier:** honest terminology, source-appropriate reflectance scaling, documented QA masks, projected-CRS area calculations, provenance on every result, frozen validation samples, spatial and temporal holdouts for any future ML, and reporting of negative results.

---

## 3. Problem, users and goals

### 3.1 Problem

Screening a location for geographic hazards currently means checking several unrelated sources. They differ in date, coverage, format and meaning. An empty map can easily be misread as "no risk," although it may only mean that nobody mapped that area.

### 3.2 Users

**Primary user: insurance analyst.** Works at an agency and screens a location or small portfolio before deciding what to inspect further. Understands insurance risk but is not a remote-sensing specialist. Needs a clear answer, a citation and the limits of that answer.

**Demo audience: ROSPIN mentors and evaluators.** They will judge whether the product is real, scientifically honest and technically coherent.

**Later user group.** Property buyers can use the evidence for early screening in a future release. The December 11 workflow is for insurance agencies.

**Not a target user for the MVP:** a property owner seeking a safety certificate, an underwriter expecting an automated decision, or an engineer expecting a site survey.

### 3.3 Core job

> When I am reviewing a location, I want to see which documented hazards affect that area and the evidence behind them, so that I can decide what needs further inspection without treating a screening result as a final decision.

### 3.4 Goals

| ID | Goal | How we will know |
|---|---|---|
| G1 | Show the Copernicus EMS flood extent for Pechea | It renders in the correct location and Copernicus EMS is cited as its source |
| G2 | Make evidence readable | A first-time viewer can state the hazard, date, source and limitation from the panel |
| G3 | Never present missing data as safety | All coverage states pass the tests in Section 18 |
| G4 | Keep values traceable | Every displayed value maps to a source feature and dataset version |
| G5 | Deliver a dependable demo | Clean startup, stable `main`, tested fallback by December 10 |

The project does **not** set a model-accuracy target. No model is required, and no accuracy figure may be claimed without a documented validation.

---

## 4. Scope

### 4.1 Must have for December 11

| ID | Capability |
|---|---|
| M1 | Interactive map opened on one pilot zone |
| M2 | Flood layer from the Copernicus EMS EMSR758 AOI03 polygons, with rain, slope and permanent-water context. The app cites Copernicus EMS as the source. Context never changes the flood result |
| M3 | Layer toggles and a simple hazard legend |
| M4 | Clickable mapped features |
| M5 | Evidence panel with hazard type, observation date, source, coverage status, meaning and limitations |
| M6 | Distinct handling of observed, not observed, no coverage and not assessed |
| M7 | FastAPI service returning valid GeoJSON and JSON |
| M8 | UI and API that agree on every displayed value |
| M9 | Versioned, reproducible pilot dataset with source metadata |
| M10 | Loading, empty and error states |
| M11 | Attribution and limitations visible in the product |
| M12 | Reproducible startup guide, stable `main` and a tested offline fallback |
| M13 | Pilot area split into a grid of cells with stable IDs, served as zones in the existing zone format (Section 7.6) |
| M14 | Ground movement from EGMS in Galați city, per grid cell. Was C3, made a must-have on December 2 ([#46](https://github.com/AlexFar10/LandCheck/pull/46)). Built in [#64](https://github.com/AlexFar10/LandCheck/pull/64), served through [#65](https://github.com/AlexFar10/LandCheck/issues/65) |

### 4.2 Conditional, only after the core path works

| ID | Capability | Condition |
|---|---|---|
| C1 | CEMS flood-depth categories | Depth unit confirmed as metres (D-07). The FABDEM licence is checked, because the depth maps list it as an elevation source |
| C2 | Official ANAR flood-hazard zones | Usable data and reuse terms obtained. **Approved for the cycle II 1% layer** (LC-24, D-09): ANAR's written answer states CC BY 4.0, with free use and public display if the source is credited. The layer is in `pilot-pechea` v5 ([#143](https://github.com/AlexFar10/LandCheck/pull/143)), off by default. **Licence note:** the terms on the dataset's own portal page are older and stricter (non-commercial reproduction only, written consent for commercial use, a second credit line). The letter is newer and signed, so the layer follows it and shows both credit lines. Look at this again before insurers use the app after the demo |
| C3 | Ground movement from EGMS in Galați city. **Now must-have M14** | The core flood path works, the Ortho export is pinned, and point coverage and quality are documented. **Met on December 2** ([#64](https://github.com/AlexFar10/LandCheck/pull/64)): the export is pinned (Section 5.1), the layer records point counts and quality per cell, and the check point matches the EGMS Explorer. Serving it in the app is [#65](https://github.com/AlexFar10/LandCheck/issues/65) |
| C4 | Land-use history for Pechea | **Go, decided December 4** ([#28](https://github.com/AlexFar10/LandCheck/issues/28)): [#81](https://github.com/AlexFar10/LandCheck/pull/81) meets the conditions below and Alexandru approved it. The layers reach the app through [#88](https://github.com/AlexFar10/LandCheck/issues/88). It goes into the demo only as a per-cell layer for Pechea with summer NDVI 2018–2025 in three vegetation classes (little or no vegetation, sparse or moderate, dense), checked against ESA WorldCover 2021, with its limits documented and passing the loader and contract tests. Otherwise the app shows "Not assessed" (decided December 2) |
| C5 | Team Sentinel-1 flood map, compared with CEMS (**P2**, confirmed December 2) | Built: the method is merged ([#43](https://github.com/AlexFar10/LandCheck/pull/43)) and the layer is merged as dataset `pechea-s1-flood` v1 ([#69](https://github.com/AlexFar10/LandCheck/pull/69)). It ships in `pilot-pechea` v2 ([#67](https://github.com/AlexFar10/LandCheck/pull/67)) as a comparison layer, off by default, with unvalidated thresholds. CEMS stays the default flood layer. It was processed on a non-commercial Earth Engine account (D-17) |

M14 and C4 are computed per grid cell. Every layer stays a separate evidence layer. None feeds a combined score.

### 4.3 Added on November 25, and optional work

The November 25 meeting added two capabilities. The December 2 meeting made both **P1**.

- **Address search** ([#70](https://github.com/AlexFar10/LandCheck/issues/70), Bianca). The user types an address, it is geocoded to a point, and the app opens the evidence panel of the cell that contains it. The panel describes "this area", not the exact property. The geocoder is OpenCage, on its free trial for the demo and a paid plan after it (D-14), with the limits in Section 12.12. Fully offline geocoding is out of scope, so the rest of the app must keep working when the geocoder is unreachable (Section 13). The search box also takes a place pasted from Google Maps ([#138](https://github.com/AlexFar10/LandCheck/issues/138)): a full Google Maps link (the pin `!3d…!4d…`, then `q`/`query`/`ll`, then the view centre `@lat,lng`) or coordinates such as `45.61, 27.80` or `45.61° N, 27.80° E`. These are read in the browser; the text is never sent to the API or the geocoder, and a point outside every layer's coverage gets the same "outside" message as an address. Short `maps.app.goo.gl` links are not followed, because the API must not fetch user-supplied URLs; the box asks for the full link instead.
- **PDF export** ([#71](https://github.com/AlexFar10/LandCheck/issues/71), Ceca). A simple, print-friendly export built on the new UI (Section 10.5). At the top is a map image of the selected place, with the visible layers, their legend and the coordinates or address. Under it is the evidence for each layer: status, date, source, measurement and limitations. The source credits are at the end. The export also carries the screening disclaimer and the export date. Decided December 3. On December 4 Raul added that the map image shows each layer at full resolution, not as 200 m cells (LC-34, LC-37). On December 5 he confirmed it as a demo requirement and allowed an export up to 60 s. The API draws the raster images (12.10).

Raul added two more on December 2 (D-15, D-16), both **P1**. D-16 was changed on December 3:

- **New frontend design on shadcn/ui** (LC-35, Raul). The web app is rebuilt with shadcn/ui React components on Tailwind CSS, following the December 2 design (Section 10.5). Every state, wording rule and test from Sections 8 and 10 stays.
- **Sign-in with accounts** (LC-36, Raul). The demo runs with sign-in on, so it looks like a product with a signed-in user. Analysts sign in with an email and password or with Google. Accounts are kept in an SQLite file on a server volume, and passwords only as salted bcrypt hashes. Creating a password account needs an invite code derived from a seed in `.env` that the team shares. A new Google account needs none, because Google has checked the address (#177). A setting turns sign-in off, so development, CI and the offline fallback need no accounts (Section 11.5).

Optional if time remains: draw a parcel, summarize overlapping hazards, and support additional zones.

### 4.4 Out of scope for December 11

- National coverage or automated nationwide ingestion
- Insurance premiums, pricing or underwriting decisions
- Actuarial loss predictions
- Legal buildability or zoning certification
- Real-time satellite ingestion or emergency alerting
- Complex ML without credible training data and validation, including the planned `flood_susceptibility` model
- Combined multi-hazard score
- Account management beyond Section 12.8: roles, password reset, email verification and an admin screen. Accounts are managed with the commands in Section 12.8
- LLM-generated hazard conclusions

**Not blockers for the demo:** missing ML model, team Sentinel-1 map, automated ingestion, full multi-hazard score, polished account management. The demo runs with sign-in on (D-16), and can fall back to sign-in off.

---

## 5. Pilot zone decision

### 5.1 Decision

**Selected pilot region: Galați County.** Pechea remains the primary area. The November 24 review added Galați city for ground-motion work, which became must-have M14 on December 2.

| Property | Value |
|---|---|
| Event | Floods in Galați and Vaslui counties, September 2024 |
| Activation | EMSR758, activated September 14, 2024 at 13:44 |
| Pilot boundary | AOI03 polygon from the source product |
| Bounding box (W, S, E, N) | `27.6159, 45.4607, 27.8670, 45.7384` |
| Area | About 564 km² |
| Metric CRS | UTM zone 35N, `EPSG:32635` |

The Pechea bounding box applies to flood and land use. The December 11 flood dataset ID is `pilot-pechea`. The flood layer is EMSR758 AOI03. The optional Sentinel-1 map (C5) would use the scenes from [#11](https://github.com/AlexFar10/LandCheck/issues/11).

| Property | Galați city ground-motion area |
|---|---|
| Bounding box (W, S, E, N) | `27.9433, 45.3905, 28.2108, 45.6104` |
| Bounding box source | ANCPI INSPIRE administrative units (CC BY 4.0), Galați municipality, SIRUTA 75098, in `config/aoi/galati-uats.geojson`, WGS84 extent rounded outward to 4 decimals. Use it for the search and map view. EGMS points define measurement coverage. Changed on December 24: the box was `27.9436, 45.3913, 28.2114, 45.6086` from Eurostat GISCO LAU 2024, whose terms exclude commercial use, so it was replaced. The new box is a little larger to the west, south and north, and a little smaller to the east. |
| Source dataset | EGMS Ortho (Level 3), vertical component (U), release 2020–2025, version 1. Tiles `EGMS_L3_E56N26_100km_U_2020_2025_1` and `EGMS_L3_E57N26_100km_U_2020_2025_1` |
| Land Check dataset | The ground layer goes in `pilot-pechea/v2`, next to the flood layers, because the API serves one dataset ([#65](https://github.com/AlexFar10/LandCheck/issues/65)). It covers Galați city only, using the bounding box above, so about 2,000 to 3,000 cells instead of the 17,419 of both whole tiles (decided December 2) |

The [November 24 EGMS Explorer review](https://github.com/AlexFar10/LandCheck/issues/1) reported mostly stable measured points in Pechea village and sparse or absent points in nearby fields. It found denser coverage in Galați city and reported Ortho point `40WKPSGf2W` at −17.4 mm/year, with an RMSE of 1.2 mm, over the December 2020 to September 2025 samples. The pinned export gives the same value, −17.4 mm/year (±0.1) ([#64](https://github.com/AlexFar10/LandCheck/pull/64)). Its 200 m cell `E580800_N5031800` shows the median of its 5 points, −4.2 mm/year, so the cell value can hide a faster point ([#66](https://github.com/AlexFar10/LandCheck/issues/66)). Areas without measurements show `no_coverage`.

### 5.2 Why Pechea

| Candidate | Evidence found | Decision |
|---|---|---|
| **Pechea (EMSR758 AOI03)** | Three delivered public products from three acquisition dates, with vector flood extent | **Selected** |
| Jorăști, Cudalbi, Liești (EMSR758 AOI01, 02, 04) | Same activation, but no delivered product for these areas | Rejected |
| Covasna (May 2025) | Named as a validation case in `flood.py`, not evaluated in depth | Fallback |
| Timișoara | Used as the code's demo parcel, no flood evidence evaluated | Rejected |
| Lower Olt | Dossier's previous focus, conflicts with the addendum | Rejected |

The CEMS vectors are already processed and compact, so the team can serve a versioned copy from the existing API.

### 5.3 What this pilot does not prove

- The layers record one flood event. They do not establish how often an area floods.
- An area without a polygon may still have flooded before, after or outside what the sensor could detect.
- The three dates use different sensors, so their area differences cannot be read as a precise recession curve.

### 5.4 County extension (proposed)

On December 24 the work to serve the whole of Galați County began. It keeps the app, the API and the layer format, and adds sources that cover the county. The plan, the inclusion rule for sources, the task board, the platform audit and one card per source are in [`docs/galati/PLAN.md`](galati/PLAN.md). The container still serves `pilot-pechea` v5 until Raul decides (D-22 to D-26).

| Property | Value |
|---|---|
| Area | Galați County, the 65 administrative units and the county outline from ANCPI INSPIRE administrative units (2025-11-13), names and codes from INS SIRUTA, both CC BY 4.0. Files in `config/aoi/` |
| Grid | The same `galati-utm35n-200m-v1` (Section 7.6). A cell belongs to the county when at least half of it is inside the outline: 111,513 cells |
| Storage | Grid layers as cell tables, 4 to 8 MB each instead of about 65 MB of GeoJSON (D-22, `docs/LAYER_FORMAT.md`) |
| Sources | Section 7.1: Copernicus GFM flood events, ANAR flood-hazard zones (cycle II), ANM rainfall and temperature extremes, ESHM20 earthquake shaking, JRC surface water, ESA WorldCover, the APIA farmland register, and the pilot's CEMS, Sentinel-2 and EGMS layers |
| Left out | The two Earth Engine flood maps (D-24), the GFM flood-dates layer (it marked wet fields as floods), ANAR cycle I (cycle II replaces it), and every source whose terms exclude our use |
| Ground motion | Galați city only, until someone downloads the four EGMS tiles that cover the county (D-26) |

The pilot rules in Section 4 and the science rules in Section 8 apply unchanged. Nothing here makes a combined score, a risk class or a claim that an area without data is safe.

---

## 6. Current state and known defects

### 6.1 Repository and delivery state

| Area | State on November 23 | Label |
|---|---|---|
| Repository | Public on GitHub, default branch `main` | Verified |
| Branches | `main` and `dev` exist at the same commit, neither protected | Verified |
| Project tracking | No issues, no milestones, no `.github/` templates | Verified |
| Python core | Parcel, Sentinel-2 helpers, shared result format and config exist | Verified |
| Tests | 8 of 8 pass from a clean export on Ubuntu 24.04 with Python 3.12 | Verified |
| CI | GitHub Actions passes on `dev`, including the container build. A Coolify run is pending | Verified |
| Risk modules | `flood`, `ground` and `landuse` are stubs that return `Unknown` through the pipeline | Verified |
| API | Not started | Verified |
| React frontend | Not started. The root `index.html` is the "under construction" page | Verified |
| Deployment | Auto-deploys from `main`. The latest build failed, and the deployed commit has no web server for the expected port 3000 | Reported by the team's server audit |

### 6.2 Known defects

| ID | Priority | Defect | Impact | Required action |
|---|---|---|---|---|
| D1 | **P0 for any optical layer** | `offset_for_item` in `landcheck/core/s2.py` uses the first asset that has offset metadata. On EOCube that is the aerosol band, with offset 0, while reflectance bands declare −1000 | All 16 sampled 2024 and 2025 Galați items returned 0 instead of −1000. A digital number of 1500 becomes reflectance 0.15 instead of 0.05 | Read the offset per requested band and test against real item metadata (LC-14) |
| D2 | **P0** | The committed code has no web server. An interim `Dockerfile` builds and serves the current page locally, but Coolify does not use it yet and FastAPI is not built | Deployment cannot serve the app until Coolify uses the container | LC-09 |
| D3 | P1 | Offset metadata is inconsistent across recent EOCube items. Some 2026 items have no offset fields | Fallback logic can treat items in one time series differently | Cover both cases in LC-14 and confirm with the EOCube team if needed |
| D4 | P1 | `SCL_INVALID` omits class 11 (snow/ice), which the dossier requires excluding | Snow can be treated as clear ground | Add class 11 with a test (LC-14) |
| D5 | P1 | `.gitignore` ignores `data/` and GeoTIFFs | A pilot dataset under `data/` would silently never reach Git | Store the versioned dataset under `datasets/` |
| D6 | P1 | `config/thresholds.yaml` holds unvalidated placeholders, and `ModuleResult.level` offers Low, Medium and High | Placeholder thresholds could appear as real risk classes | Do not expose `level` in the UI without a documented method |
| D7 | P1 | `landuse.start_year` is 2017, but EOCube `sentinel-2-l2a` starts on December 31, 2023 | A history back to 2017 is impossible from that collection | Resolve under C4 |
| D8 | P2 | `Unknown` currently covers no coverage, unbuilt modules and runtime errors | The UI cannot explain why a value is missing | Map these to `coverage_status` |
| D9 | P2 | Pipeline errors include raw exception text in `details` | Internal details could leak through the API | Log errors server-side and return safe messages |
| D10 | P2 | `s2.load` defaults to 10 m, including for 20 m bands | Resampling can imply detail that the band does not contain | Load SWIR-based products at 20 m |
| D11 | P2 | The README correctly says Sentinel-1 GRD is not on EOCube, but omits that the catalog has `sentinel-1-slc` and `sentinel-1-rtc`. Neither has items over Pechea for September 10 to 20, 2024 | The team may misjudge which radar data is available for the event | Update the README |
| D12 | P2 | Source flood polygons contain invalid geometries: 1 in FEP, 2 in DEL, 63 in Monitoring 1 | Spatial queries and rendering can fail | Repair during ingest and record the area change (LC-15) |

---

## 7. Data sources and provenance

### 7.1 Source inventory

| Source | MVP role | Availability in the pilot | Terms | Status |
|---|---|---|---|---|
| **Copernicus EMS EMSR758 AOI03** | **Required flood layer** | Three public packages downloaded and read | Free reuse with the CEMS citation and a "modified" notice (D-03) | Verified availability and terms |
| **CDSE Sentinel-1 GRD** | Optional input for the team flood map (C5) | Candidate source for the event and pre-event scenes | Sentinel data terms | Retrieval tracked in [#11](https://github.com/AlexFar10/LandCheck/issues/11) (closed) |
| ANAR flood hazard maps | Conditional official layer | Official WMS covers Pechea and Galați city, linked from ANAR's cycle II dataset on data.gov.ro | Dataset is CC BY 4.0. Reuse of the WMS maps needs ANAR's confirmation (D-09) | Source verified, **terms need confirmation** |
| EOCube `sentinel-2-l2a` | Optional visual context | 12 items in September 2024. Collection starts December 31, 2023 | Sentinel open data. EOCube terms allow commercial use with attribution (D-04) | Verified availability |
| EOCube `sentinel-1-rtc`, `sentinel-1-slc` | Not used for the event | No items for September 10 to 20, 2024 | n/a | Verified gap |
| EOCube `jrc-gsw-v1-5-occurrence` | Possible permanent-water context | Covers the zone | JRC terms: no restriction of use, credit EC JRC/Google and cite the paper (D-03) | Verified terms |
| EOCube `copernicus-dem-30` | Possible terrain context | Covers the zone | COP-DEM-GLO-30-F licence: reuse allowed with two mandatory notices (D-03) | Verified terms |
| EOCube `esa-worldcover-2021` | Possible land-cover context | No items returned for the zone | CC-BY-4.0 | Do not rely on it |
| EGMS Ortho (Level 3), 2020–2025 | Ground movement (M14) | Review found sparse points in fields near Pechea and denser coverage in Galați city | Copernicus policy | Export pinned and check point matched (Section 5.1, [#64](https://github.com/AlexFar10/LandCheck/pull/64)) |
| CORINE, CLMS Water and Wetness | Possible context | Not checked | CLMS attribution required | Needs confirmation |
| UVT land suitability and soil layers on EOCube | **Do not use** | Not checked | CC-BY-NC-ND-4.0 | Non-commercial, no derivatives |

County extension (proposed, Section 5.4). Each source has a card in `docs/galati/sources/` with its coverage, access, licence quotes and open questions.

| Source (card) | County role | Availability in the county | Terms | Status |
|---|---|---|---|---|
| Copernicus GFM flood extent ([`cems-gfm`](galati/sources/cems-gfm.md)) | The October 2016 and September 2024 floods, county-wide, as two event layers | Public STAC catalogue, no login, 10,348 tile scenes since 2015 | CEMS terms: reuse with "Contains modified Copernicus Emergency Management Service information" | Built. The flood-dates layer since 2015 is rejected (see the card) |
| ANAR flood-hazard maps, cycle II ([`anar-flood-maps`](galati/sources/anar-flood-maps.md)) | Official 10%, 1% and 0.1% zones, and 1% with climate change | Eight files, all with zones in the county | CC BY 4.0 by ANAR's letter (D-09) | Built (cycle I is built and not served) |
| ANM daily gridded climate ([`anm-gridded-climate`](galati/sources/anm-gridded-climate.md)) | Highest one-day and five-day rainfall, and highest and lowest temperature, 1961 to 2025 | Whole country, about 1 km | CC BY 4.0 | Built. The day and the grid change at 2023 (see the card) |
| ESHM20 ([`efehr-eshm20`](galati/sources/efehr-eshm20.md)) | Modelled earthquake shaking on rock, two return periods | 0.1 degree model points | CC BY 4.0 | Built. The model's soil definition is open with EFEHR |
| JRC Global Surface Water v1.5 ([`jrc-gsw`](galati/sources/jrc-gsw.md)) | Where water was seen, 1984 to 2024 | Whole county | Free, credit EC JRC/Google and the paper | Built |
| ESA WorldCover 2020 and 2021 ([`esa-worldcover`](galati/sources/esa-worldcover.md)) | Land cover | Whole county, 10 m | CC BY 4.0 | Built |
| APIA farmland register 2026 ([`apia-lpis`](galati/sources/apia-lpis.md)) | Main agricultural land use | Whole county | CC BY 4.0 | Built |
| Sentinel-2 L2A open archives ([`sentinel2-l2a-open-archives`](galati/sources/sentinel2-l2a-open-archives.md)) | Summer vegetation (NDVI) 2018 to 2025 for the county | Whole county, from an archive that needs no login | Copernicus Sentinel terms | Built |
| EGMS Ortho ([`egms-ortho-l3`](galati/sources/egms-ortho-l3.md)) | Ground motion for the county | Four tiles (E56N26, E57N26, E56N27, E57N27) | Free, credit CLMS | Waits for the tiles (D-26) |
| ANCPI INSPIRE administrative units ([`ancpi-inspire-au`](galati/sources/ancpi-inspire-au.md)) and INS SIRUTA ([`ins-siruta-galati`](galati/sources/ins-siruta-galati.md)) | The county outline and the names and codes of the 65 units | Whole county | CC BY 4.0 | In `config/aoi/`. Eurostat GISCO boundaries are not used (non-commercial) |

The UVT restriction matters because Land Check targets insurance agencies. Do not include those layers without written permission.

### 7.2 Pilot layers

The three CEMS products below are public and form the flood layer. If C5 is built, its acquisition times, scene IDs, processing version and coverage go in the manifest. Acquisition times are as published by CEMS.

| Layer ID | Product | Acquired | Sensor | Flood polygons | Area in EPSG:32635 | Source `area` total |
|---|---|---|---|---:|---:|---:|
| `flood_emsr758_aoi03_fep_v1` | First Estimate | 2024-09-14 04:22 | Sentinel-1 | 108 | 1,078.6 ha | 1,079.4 ha |
| `flood_emsr758_aoi03_del_v1` | Delineation | 2024-09-15 15:59 | PAZ | 131 | 866.7 ha | 867.3 ha |
| `flood_emsr758_aoi03_monit01_v1` | Delineation Monitoring 1 | 2024-09-17 16:13 | COSMO-SkyMed Second Generation | 237 | 427.4 ha | 427.7 ha |

**Default layer (D-02, decided):** `flood_emsr758_aoi03_del_v1`. It is a full delineation and is the first product after the First Estimate.

If C5 is built, compare it first with the September 14 First Estimate, because CEMS used Sentinel-1 for that product. Confirm the scene match before interpreting agreement.

The Delineation products also contain flood-depth categories (`Below 0.50`, `0.50 - 1.00`, `1.00 - 2.00`, `2.00 - 4.00`). The vector metadata does not state the unit. The product maps do: their legend reads "Estimated flood depth (m)", so the unit is metres (D-07). Depth stays conditional (C1) until the FABDEM licence is checked.

**Unresolved value:** the CEMS activation summary reports a maximum extent of 918.4 ha, which does not match any of the three package totals. Its event extent of 427.4 ha matches Monitoring 1. Do not display the 918.4 ha figure unless the team can explain it.

### 7.3 Source package pins

| Package | Bytes | SHA-256 |
|---|---:|---|
| `EMSR758_AOI03_FEP_PRODUCT_v1.zip` | 2,222,132 | `95e81d5839d3fd8b24ebb68651bc7f3b349168ac04847204a8e3dadc36df133b` |
| `EMSR758_AOI03_DEL_PRODUCT_v1.zip` | 5,301,056 | `8cb85940a59291147b11dbe9dfd5be75c37d37e1c061c1832a531cb543d7642e` |
| `EMSR758_AOI03_DEL_MONIT01_v1.zip` | 8,088,771 | `c5f662293b7cfb977504bf84335c25218e65b4786e78baed4bd1444a3b6e1eb5` |

Download pattern:

```text
https://rapidmapping.emergency.copernicus.eu/backend/EMSR758/AOI03/FEP_PRODUCT/EMSR758_AOI03_FEP_PRODUCT_v1.zip
https://rapidmapping.emergency.copernicus.eu/backend/EMSR758/AOI03/DEL_PRODUCT/EMSR758_AOI03_DEL_PRODUCT_v1.zip
https://rapidmapping.emergency.copernicus.eu/backend/EMSR758/AOI03/DEL_MONIT01/EMSR758_AOI03_DEL_MONIT01_v1.zip
```

### 7.4 Dataset package

Processed data lives in Git with the license notices required by D-03. Raw ZIP files stay out of Git and are pinned by checksum.

```text
datasets/
└── pilot-pechea/
    └── v1/
        ├── manifest.json
        ├── coverage.geojson
        ├── layers/
        │   ├── flood_emsr758_aoi03_fep_v1.geojson
        │   ├── flood_emsr758_aoi03_del_v1.geojson
        │   └── flood_emsr758_aoi03_monit01_v1.geojson
        └── rasters/          optional: full-resolution grid layers for the PDF (LC-37)
```

Published dataset versions are immutable. Any data change creates a new version directory.

The full field list, checksums, zone rules and the cell grid for module layers are in [LAYER_FORMAT.md](LAYER_FORMAT.md) (issue #23). The API loader enforces them.

**Manifest shape with a CEMS entry:**

```json
{
  "dataset_id": "pilot-pechea",
  "dataset_version": "v1",
  "created_at": "<UTC timestamp>",
  "code_commit": "<git sha>",
  "method_version": "cems-ingest-0.1",
  "pilot_crs_metric": "EPSG:32635",
  "layers": [
    {
      "layer_id": "flood_emsr758_aoi03_del_v1",
      "hazard_type": "flood_history",
      "observation_date": "2024-09-15",
      "acquired_at_as_published": "2024-09-15T15:59:00",
      "sensor": "PAZ",
      "source_name": "Copernicus EMS Rapid Mapping EMSR758",
      "source_url": "https://mapping.emergency.copernicus.eu/activations/EMSR758",
      "source_package": "EMSR758_AOI03_DEL_PRODUCT_v1.zip",
      "source_package_sha256": "8cb85940a59291147b11dbe9dfd5be75c37d37e1c061c1832a531cb543d7642e",
      "source_layer": "observedEventA",
      "feature_count": 131,
      "invalid_geometries_repaired": 2,
      "area_ha_before_repair": 866.7,
      "area_ha_after_repair": "<computed>",
      "output_sha256": "<computed>"
    }
  ]
}
```

### 7.5 Ingest rules

The ingest command must:

1. Download or read each pinned package and **fail if its checksum differs**.
2. Read `observedEventA`, `areaOfInterestA` and `imageFootprintA`.
3. Repair invalid geometries, and record the count and area change.
4. Calculate polygon area in `EPSG:32635`.
5. Build each layer's coverage from the intersection of the AOI and image footprint.
6. Assign deterministic feature IDs from the layer ID and canonical geometry.
7. Write RFC 7946 GeoJSON in WGS84 with `(longitude, latitude)` order.
8. Write `manifest.json` with checksums.

Running ingest twice on the same inputs must produce byte-identical layer files.

### 7.6 Grid of cells

- The pilot area is split into cells, each with a stable ID. The grid is built on the data side.
- Ground stability and land use are computed per cell.
- The flood layer keeps the real CEMS polygons. Each cell shows whether a flood polygon overlaps it. An overlap is an observation, not a risk class.
- A cell without enough valid data is `no_coverage`.
- The API serves cells as zones in the Section 12.2 format.
- **Cell size (D-13):** 200 m, as merged in [PR #39](https://github.com/AlexFar10/LandCheck/pull/39) and set in `config/grid.yaml`. See [LAYER_FORMAT.md](LAYER_FORMAT.md).

---

## 8. Scientific rules and limitations

### 8.1 Rules for all hazard data

1. **No data is `Unknown`, never `Low`.** An empty result is not evidence of safety.
2. **Risk classes need a documented method.** Show Low, Moderate or High only when a cited classification supports them. Otherwise show the measurement or official category.
3. **No artificial combined score.** Each hazard stands as separate evidence.
4. **No invented values.** Do not invent availability, precision, accuracy, legal suitability or EOCube capabilities.
5. **Illustrative numbers never appear as results.** Examples in documents and fixtures must be clearly labelled.
6. **Keep the source's language.** Display official categories verbatim.
7. **Report limitations and negative results.**

### 8.2 Coverage semantics

| `coverage_status` | Meaning | Allowed wording | Forbidden wording |
|---|---|---|---|
| `observed` | A source feature exists here | "Flooding observed on {date}" | "High risk" unless a documented method applies |
| `not_observed` | Inside the source's coverage, with no mapped feature | "No flooding mapped in this acquisition" | "Safe," "low risk," "never flooded" |
| `no_coverage` | Outside the source's coverage | "No data for this area" | "No hazard" |
| `not_assessed` | Layer unavailable, unbuilt or failed | "Not assessed" | Any implied result |

### 8.3 Interpreting CEMS flood polygons

- A polygon is the flood extent derived from **one image at one time**.
- Radar can miss water under dense vegetation and around buildings, and it can confuse other smooth surfaces with water.
- Peak flooding may have occurred between acquisitions.
- A one-event layer does not provide a return period or probability.
- CEMS Rapid Mapping supports emergency response. It is not a property-level survey.

**Required product disclaimer:**

> This is a hazard screening result. It is not an engineering survey, legal determination or underwriting decision.

### 8.4 Satellite processing rules

- **Coordinates:** store WGS84 as `(lon, lat)` and measure in the feature's UTM zone. Romania spans zones 34 and 35, so never hard-code one zone in shared code.
- **Reflectance:** apply source-specific scaling and offsets per band and per item.
- **Masking:** before computing indices, reject Sentinel-2 SCL classes 0, 1, 3, 8, 9, 10 and 11. Record whether class 7 is also excluded.
- **Resolution:** resampling does not add information. Calculate SWIR-based products at 20 m.
- **Index names:** never expose a generic `ndwi`. Use `ndwi_water_mcfeeters` or `ndwi_vegetation_gao`.
- **Reads:** fail loudly. No silent nodata fills and no forward-filling.
- **Thresholds:** keep them in `config/thresholds.yaml` and version them.
- **Any future ML:** hold out whole basins, regions or years. Never split pixels randomly.

If C5 is built, use pinned pre-event and event Sentinel-1 scenes with compatible geometry. Record the preprocessing, flood extraction method, any permanent-water mask and the valid observation footprint. Compare only within shared coverage. Record acquisition differences and agreement with the CEMS reference, including differences near buildings and vegetation. A comparison using the same acquisition measures agreement with the reference and cannot establish independent accuracy.

---

## 9. Functional requirements

Priorities: **P0** is required for the demo, **P1** is expected, **P2** is conditional or optional.

### 9.1 Map and layers

| ID | Requirement | Priority |
|---|---|---|
| FR-01 | The app opens centered on the pilot zone with its coverage boundary visible | P0 |
| FR-02 | The layer list comes from `GET /api/v1/layers`, not hard-coded UI data | P0 |
| FR-03 | The user can toggle each layer on and off | P0 |
| FR-04 | The legend reflects the visible layers and uses source categories | P0 |
| FR-05 | The default layer loads automatically | P1 |
| FR-06 | The flood layer is labelled with its date and cites Copernicus EMS as its source | P0 |

### 9.2 Selection and evidence

| ID | Requirement | Priority |
|---|---|---|
| FR-07 | Clicking a feature selects and highlights it | P0 |
| FR-08 | The evidence panel loads details from `GET /api/v1/zones/{id}` | P0 |
| FR-09 | The panel shows hazard type, observation date, source link, coverage status, method version, meaning and limitations | P0 |
| FR-10 | Clicking inside coverage with no feature shows `not_observed` wording | P0 |
| FR-11 | Clicking outside coverage shows `no_coverage` wording | P0 |
| FR-12 | Null classification or measurement displays "Not available" and never `0` | P0 |
| FR-13 | The user can clear the selection | P1 |
| FR-24 | Clicking a grid cell opens its evidence, including whether a CEMS flood polygon overlaps it | P0 |
| FR-25 | An address search opens the evidence of the containing cell and describes "this area" | P1 |
| FR-26 | A print-friendly export of a cell's evidence includes values, sources, dates and limitations | P1 |

### 9.3 Data and API

| ID | Requirement | Priority |
|---|---|---|
| FR-14 | The API serves the pinned dataset version | P0 |
| FR-15 | `GET /api/v1/zones?bbox=...` returns valid GeoJSON and coverage information | P0 |
| FR-16 | Invalid requests return the standard error object | P0 |
| FR-17 | `GET /health` reports service status and dataset version | P0 |
| FR-18 | Every feature contains all minimal API fields | P0 |

### 9.4 Reliability and trust

| ID | Requirement | Priority |
|---|---|---|
| FR-19 | Loading, empty and error states are implemented | P0 |
| FR-20 | Source attribution remains visible on the map (below 900 px "© OpenStreetMap" stays on screen and the other credits open from the "i" button beside it: D-21) | P0 |
| FR-21 | The screening disclaimer is visible without opening a menu | P0 |
| FR-22 | A short methodology view explains the source, dates and limits | P1 |
| FR-23 | A prerecorded or screenshot fallback is available | P0 |
| FR-27 | With sign-in on, the app and every `/api/v1` request need a signed-in Land Check account: a password account, created with an invite code, or a Google account, which needs no invite code (#177). `/health` stays public | P1 |
| FR-28 | The frontend uses shadcn/ui components and follows the December 2 design (Section 10.5) | P1 |

### 9.5 Conditional and optional

| ID | Requirement | Scope |
|---|---|---|
| FR-30 | CEMS flood-depth category layer | C1 |
| FR-31 | Official ANAR hazard-zone layer | C2 |
| FR-32 | EGMS ground-movement layer | M14 (was C3) |
| FR-33 | Land-use history layer | C4 |
| FR-34 | Team Sentinel-1 flood map, distinct from the CEMS layer and viewable with it | C5 |
| FR-40 | Draw a parcel | Optional |
| FR-41 | Summarize hazards overlapping a parcel | Optional |
| FR-42 | Download a screening report | Replaced by FR-26 |
| FR-43 | Add another zone | Optional |

---

## 10. User experience

### 10.1 Primary flow

```mermaid
flowchart LR
    A[Open app] --> B[See pilot zone]
    B --> C[Turn on flood layer]
    C --> D{Click map}
    D -->|Mapped feature| E[Evidence: observed]
    D -->|Inside coverage| F[No flooding mapped in this acquisition]
    D -->|Outside coverage| G[No data for this area]
    E --> H[Read source, date, meaning, limits]
    F --> H
    G --> H
```

### 10.2 Minimum screens

**Screen 1: Map workspace (desktop first)**, as laid out on December 9 (D-18, Section 10.5)

```text
┌────────────┬──────────────────────┬──────────────────────────────────────┐
│ Land Check │ EVIDENCE             │ ┌ Address, Google Maps link… ┐ [≡] [+]│
│ Hazard     │ Selected place       │ └────────────────────────────┘    [−]│
│ screening  │ 45.5561° N, 27.69° E │ ┌ LAYERS ────────────┐               │
│            │ FLOOD                │ │ Source: All · CEMS │               │
│ Check a    │ ┌ Flood extent ────┐ │ │ ☑ CEMS delineation │  INTERACTIVE  │
│ place      │ │ Observed · CEMS  │ │ │   ■ Mapped flooded │      MAP      │
│ Map        │ │ Flooding observed│ │ │ ☐ Land Check S-1   │               │
│ Sources    │ └──────────────────┘ │ │ GROUND STABILITY   │               │
│ and method │ ┌╌ No data ╌╌╌╌╌╌╌╌┐ │ │ LAND USE           │               │
│ RECENT     │ └╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌┘ │ └────────────────────┘               │
│ PLACES     │ [Copy link][Export]  │                                      │
│ Pilot area │ Screening result, not│                 Basemap and layer    │
│ Settings ⚙ │ a survey or decision │                 credits              │
└────────────┴──────────────────────┴──────────────────────────────────────┘
```

**Screen 2: Evidence panel states** are observed, not observed, no coverage, not assessed, loading and error.

**Screen 3: Sources and method** is a page ([#146](https://github.com/AlexFar10/LandCheck/issues/146)) with the house rules, how to read the map, how the CEMS layers are prepared, and each layer's source, date, method, limitations and citation. Until #146 it was a dialog.

**Screen 5: Overview and section pages** ([#146](https://github.com/AlexFar10/LandCheck/issues/146), D-19), opened from the menu. The Overview has one card per module (Flood, Ground stability, Summer vegetation, Sources and method), each opening its page. The Flood, Ground stability and Summer vegetation pages show each layer's figures from `GET /api/v1/summary` (12.14) with small charts, and what each layer means and cannot show. Section 10.5 lists what each page shows.

**Screen 4: Sign-in**, only with sign-in on. It shows the app name, "Sign in" and "Create account" tabs, "Continue with Google" when the server has a Google client, and the screening disclaimer. Create account asks for a name, email, password and invite code. With Google on, the invite code's hint says it is not needed with Continue with Google. A new Google account is created and signed in with no further step (#177). Errors show the API's message, and nothing from the dataset is shown before sign-in. Once signed in, the menu shows the account and a "Sign out" action.

### 10.3 Required states

| State | Trigger | Message |
|---|---|---|
| Initial | No selection | "Select a mapped area to see its evidence." |
| Loading | Request pending | "Loading evidence..." |
| Observed | Feature selected | "Flooding observed on {date}." |
| Not observed | Click in coverage | "No flooding mapped in this acquisition. This does not mean the area is safe." |
| No coverage | Click outside coverage | "No data for this area. This does not mean the area is safe." |
| Not assessed | Layer unavailable | "This layer has not been assessed here." |
| Not assessed | Module has no layer | "This module has not been assessed here." |
| API error | Request fails | "Evidence could not be loaded. Try again." |

### 10.4 Design and accessibility

- Follow the December 2 design (Section 10.5). A design change must not remove a state or break a rule in this section.
- Never rely on color alone. Pair color with labels, patterns or outlines.
- Do not use green for `not_observed` or `no_coverage`, because it implies safety.
- Controls must work with a keyboard and have visible focus.
- Text and legend colors must meet WCAG AA contrast.

### 10.5 Visual design

Decided on December 2 (D-15). The design was made with Claude Design from the current app and this PRD, and reviewed against Sections 8 and 10. The prototype is in [`docs/design/`](design/README.md) (added in [#74](https://github.com/AlexFar10/LandCheck/pull/74)). The working rules, including the motion, are in [`docs/DESIGN.md`](DESIGN.md). The panels were simplified on December 6 ([#110](https://github.com/AlexFar10/LandCheck/issues/110)), keeping the shadcn components and style. On December 9 the layout followed Stefana's map overhaul mockups ([#145](https://github.com/AlexFar10/LandCheck/issues/145), D-18): mockup A's menu column and evidence beside the map, mockup B's source filter and layer cards. The mockups' Inter font, green accents, orange highlights and typed-in figures were not taken: the type, colours and rules below stay.

- **Layout:** three columns: a menu (220 px), the evidence (400 px, 360 px below 1300 px wide) and the map. On a wide screen the evidence column is closed until a place is selected, so the map has its width; selecting a place opens it, clearing the selection or Esc closes it, and "Hide evidence" or the "Evidence panel" button beside "Layers" hides it and opens it again with the same place. It slides in and out, and the map keeps still on screen ([#153](https://github.com/AlexFar10/LandCheck/issues/153)). The menu holds the name, "Hazard screening", "Check a place" (which goes to the map and puts the cursor in the address search, LC-33), Overview and Map, the Sections (Flood, Ground stability, Summer vegetation, Sources and method; see "Pages" below), "Recent places", the pilot card ("Pilot area, Pechea, Galați County, Screening only"), and with sign-in on the account. Recent places are the last five points checked in this browser, kept in its local storage as coordinates only, never an address's text and never on the server. The address search and a card with the layers float over the left of the map; a Layers button folds the card away, leaving a small legend of the switched-on layers in its place, and opening a comparison folds it. The map's credits keep to the right of the card. The disclaimer sits under the evidence, or under the map while the evidence is closed, always on screen (FR-21). The menu shows no API or dataset version: each layer's and zone's details show its method and dataset version. Below 900 px a top bar holds the name, the Settings gear and a menu button, the search floats over the top of the map, and the evidence and the layers share a sheet under the map, with an Evidence/Layers switch and the disclaimer under it; selecting a place opens the evidence. Until a place is selected, a short hint under the search says to click a place or search an address. The address keeps the selected place and the switched-on layers after `#`, so a reload or a shared link opens the same view; the fragment never reaches the server and holds no address text. Esc clears the selection. A "Copy link" button at the bottom of the evidence panel copies that address for a colleague; the link carries no account details, the colleague signs in with their own account, and the view survives the Google sign-in round trip. "/" focuses the address search. With a place selected, each module shows its switched-on layers in full and folds the others into one line with a count per status (not a score), which opens to the list. The map flies to a place with a slow start and a soft landing, and panels fade in; every animation is off when the system asks for reduced motion. Below 900 px the map sits above a bottom sheet with the Evidence/Layers switch and three sizes (peek, half, full), changed by tapping or dragging its handle; selecting a place opens it to half, and the map's credits stay above it. Below 900 px the credits are folded behind the "i" button, with "© OpenStreetMap" beside it, and the button opens them (D-21, [#144](https://github.com/AlexFar10/LandCheck/issues/144)). "Compare" in the layers card shows two layers of the same hazard side by side with a divider that can be dragged or moved with the arrow keys. It opens with a layer on the map and a partner from another source with the nearest date, for example the CEMS delineation against the Land Check Sentinel-1 extent. Each side names its layer and source tag, both layers' credits stay on screen (below 900 px behind the "i" button, like the map's), and a click on either side opens the evidence. Below 900 px each picker is one row, with its source tag and legend behind a button, so the divider's grip stays in view (#144). The pair is kept in the link (`#compare=left,right`). The comparison only shows both layers: it does not merge, score or subtract them. A guided manual ([#137](https://github.com/AlexFar10/LandCheck/issues/137)) opens on the first visit and again once 14 days have passed since it was last shown: nine short steps ("Step 1 of 9"), each pointing at one part of the screen, including one on the Evidence button that opens and hides the evidence ([#153](https://github.com/AlexFar10/LandCheck/issues/153)), with Back, Next, Skip and Esc; on a phone it switches the sheet to the panel it explains, and a step about the layers unfolds the layers card. A gear in the menu (in the top bar below 900 px) opens Settings, with "Show the guide every 2 weeks" (on by default) and "Open the guide now"; the setting and the last-shown time are kept in the browser's local storage, one record per browser with nothing about the account, and if storage is blocked the guide may open on every visit.
- **Type:** IBM Plex Sans for text and IBM Plex Mono for dates, IDs and versions. The fonts ship with the app, so it makes no font requests at runtime.
- **Colour:** slate neutrals. Flood layers keep `#1D4ED8`, unclassified cells `#6B7280`, the coverage line `#334155`, sample data `#9333EA`, and a Land Check analysis layer such as C5 uses an orange hatch (`#C2410C`). Ground stability cells without a class use `#8B7355`, so they stay distinct from the grey of cells with no water mapped. The ground velocity classes, used only once a source for them is cited, run from orange (sinking: `#B35806`, `#F1A340`) through a light grey neutral (`#D1D5DB`) to purple (rising: `#998EC3`, `#542788`), as set in `config/thresholds.yaml` ([#78](https://github.com/AlexFar10/LandCheck/pull/78)). No green.
- **Status badges:** Observed is filled dark, Not observed and No data are outlined, and Not assessed is dashed. Each has a text label and an icon, so none relies on colour. A layer whose hazard type is `flood_hazard_zone` (ANAR's modelled 1% zone) is not an observation, so its two stored states are worded "In modelled zone" (stored `observed`, with a waves icon) and "Outside modelled zone" (stored `not_observed`, inside the coverage). No data and Not assessed keep their words. `statusLabel` in `web/src/evidence.ts` words every status, so the evidence card, the folded counts under "Other layers at this place", the guides on the Flood and Sources pages and the PDF report agree. A folded count never merges the modelled-zone label with Observed of other layers. The general texts that list the statuses (the guide's evidence step, the note under the evidence and the house rules) name the two words too. The stored `coverage_status` and the API do not change (#161).
- **Layer panel:** a card over the map with layers grouped by module, each module under a label that folds away its switched-off layers. A switched-on layer stays listed with its legend. A module without a layer shows "Not assessed". Each layer row shows its title and tag (CEMS reference, ANAR reference, Land Check analysis or Sample; the EGMS cell layer counts as Land Check analysis, because the cells are our aggregation). A Source filter (All and one button per source served) shows the layers of one source; like folding, it never hides a layer that is on the map. A switched-on layer shows its legend in its row, so the map has no separate legend box while the card is open; the coverage line is explained once under the layers. When the card is folded, a small legend on the map lists each switched-on layer's title and legend and the coverage line, so the map's colours stay explained (FR-04). A chevron opens the layer's date, sensor, source, meaning, limitations, method and dataset version. Layers that are one product in different years (the summer vegetation layers, 2018 to 2025) share one card with a year picker, and only one year is on the map at a time, because the years share their colours. Each year stays its own layer in the API.
- **Evidence panel:** each answer is a card by status (observed filled, not observed outlined, no data and not assessed dashed), always with its status badge in words. One title (the layer's, under its module), the status and source badges and the summary sentence, then a details list (classification, measurement, sensor, source, and the date when the sentence does not give it), what it means and limitations. "Citation and technical details" opens the citation with a copy button, the zone ID, and the method and dataset version. A clicked place without a zone shows each module: a card for each layer on the map, with its date, source and method behind "Details", and a short row with the status badge for each layer that is off, with a button that shows it on the map. A zone clicked on the map also lists, under its evidence, what the other layers say about the clicked place. So one click shows everything known there. Before a selection, the panel lists three steps: switch on layers, click a place or search, read the evidence and export it; on a wide screen it is closed then, so they show when the "Evidence panel" button opens it, in the phone's sheet and in the guide. With a place selected and a layer on, "Export PDF" at the bottom of the panel, next to "Copy link", prints the evidence of every visible layer (LC-34).
- **Pages** ([#146](https://github.com/AlexFar10/LandCheck/issues/146), D-19, from Stefana's mockup C): Overview, Flood, Ground stability, Summer vegetation and Sources and method. A page covers the map, which stays loaded underneath and comes back as it was; the link keeps the page (`#page=flood`). Every figure comes from `GET /api/v1/summary` (12.14) and every text about a layer from `GET /api/v1/layers`, so no page types in a number; figures the dataset does not hold, such as validation scores, are left out. Each page carries the pilot name, the dataset version, the sample banner when the data is sample, and the disclaimer. *Overview:* one card per module, with each flood layer's mapped areas or cells, the ground movement median, range and histogram, the median NDVI per summer, and the number of layers and sources. *Flood:* the CEMS mapped extent per observation in hectares, oldest first, each bar in the layer's map colour with its source tag; the Land Check Sentinel-1 maps as cells with water mapped out of the cells in the scene, never as hectares; the ANAR zones with their area and meaning; the status guide; and each layer's meaning and limitations. *Ground stability:* the median, the number of cells, the range and the cells per band of mm/year, as measured, with no stability class. *Summer vegetation:* the share of cells in each legend class for each summer, in the legend's colours (the map's own), and the median NDVI per summer. *Sources and method:* the house rules and the former dialog's content. A module without a layer shows "Not assessed", never zero. A summary that fails shows its error and "Try again", and the map keeps working. Every chart has its values in text, a tooltip on each mark that the keyboard can reach, and a "Show as a table" view; columns start at zero and hang below it for a negative value.
- **Changes from the prototype:** the C5 summary says "Water mapped on {date}." instead of "Flooding observed on {date}.", and the account menu appears only with sign-in on and shows the real signed-in account.
- **Components:** shadcn/ui (Button, Badge, Checkbox, Collapsible, Dialog, Separator, Alert, Popover, ToggleGroup, Tooltip, Switch, and Input, Label and Tabs for sign-in) on Radix UI, with the colours above as CSS variables.

---

## 11. Technical architecture

### 11.1 Overview

```mermaid
flowchart TB
    subgraph Offline["Offline data preparation"]
        S[Pinned CEMS packages and module inputs] --> I[Process, ingest and validate]
        I --> D[Versioned dataset: GeoJSON and manifest]
    end
    subgraph App["Single deployable service"]
        D --> A[FastAPI]
        W[React build] --> A
    end
    A -->|HTML, JS, JSON, GeoJSON| B[Browser: React and MapLibre]
```

### 11.2 Stack

| Layer | Technology | Status |
|---|---|---|
| Backend | Python, FastAPI | Agreed |
| Frontend | TypeScript, React, shadcn/ui components on Tailwind CSS and Radix UI | Agreed; shadcn/ui decided December 2 (D-15) |
| Build tool | Vite | Proposed |
| Map | MapLibre GL JS | Proposed by addendum |
| Design | Figma wireframe, then the December 2 Claude Design design (Section 10.5) | Decided December 2 (D-15) |
| Sign-in | Accounts in SQLite with bcrypt password hashes, plus optional Google OAuth 2.0 and OpenID Connect, handled by FastAPI on the server | Decided December 2, changed December 3 (D-16). Built in #73 |
| Satellite platform | EOCube | Agreed, capabilities being verified |
| Storage | Versioned GeoJSON, PostGIS only if needed | Agreed |
| Deployment | Coolify with a root Dockerfile | Proposed |

### 11.3 Proposed repository layout

```text
LandCheck/
├── AGENTS.md
├── CLAUDE.md
├── CODEX.md
├── Dockerfile                 # interim: runs CI, serves current page
├── config/thresholds.yaml
├── datasets/pilot-pechea/v1/  # proposed
├── docs/
├── landcheck/
│   ├── api/                   # proposed FastAPI app
│   ├── core/
│   ├── ingest/                # proposed offline data commands
│   ├── modules/
│   └── pipeline.py
├── tests/
└── web/                       # proposed React app
```

### 11.4 Deployment

**Current flow:** a push to `main` triggers a Coolify build, and Coolify routes traffic to a container on port 3000. **Every merge to `main` is therefore a production release.**

**Proposed target:**

- A multi-stage root `Dockerfile` builds `web/`, installs the Python app and copies the pinned dataset.
- FastAPI serves the API and the built frontend from one origin, which avoids CORS in production.
- The server binds `0.0.0.0:${PORT:-3000}`.
- Coolify uses `GET /health` as its health check.
- The current page stays live until the replacement passes a local container test.

The step-by-step plan is in [DEPLOYMENT.md](DEPLOYMENT.md). Setup for contributors is in [GETTING_STARTED.md](GETTING_STARTED.md).

### 11.5 Configuration

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | HTTP port | `3000` |
| `LANDCHECK_DATASET_DIR` | Dataset path | `datasets/pilot-pechea/v5` |
| `LANDCHECK_CORS_ORIGINS` | Allowed dev origins | Empty in production |
| `LANDCHECK_GEOCODER_KEY` | OpenCage API key for address search (D-14). Secret, only in `.env`, never with a `VITE_` prefix. Unset means address search answers `GEOCODER_UNAVAILABLE` and the rest of the app works as before | Unset |
| `EOCUBE_*`, `CDSE_*`, `EGMS_*` | Offline data access only | Unset |
| `LANDCHECK_AUTH` | `off` or `on` (LC-36) | `off` |
| `LANDCHECK_ACCOUNTS_DB` | The accounts file (SQLite), with sign-in on. In the container `/data/accounts.sqlite3`, on a volume mounted at `/data` | Unset |
| `LANDCHECK_INVITE_SEED` | Invite codes are derived from it. At least 32 characters. Secret, only in `.env`. Changing it makes every unused code invalid | Unset |
| `LANDCHECK_SESSION_SECRET` | Signs the session cookie. At least 32 characters, different from the invite seed. Secret, only in `.env` | Unset |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional Google OAuth client. Both set turns on "Continue with Google". The secret lives only in `.env` | Unset |
| `LANDCHECK_PUBLIC_URL` | The address people open, https except for localhost. Google returns to `{LANDCHECK_PUBLIC_URL}/auth/google/callback`, which must match the OAuth client's redirect URI. Search engines get the canonical link, the sitemap and the preview image from it (Section 12.15). A set value that is not a site address stops the app | Unset |

Runtime demo paths must not require upstream credentials. Email and password sign-in works offline. Only "Continue with Google" needs Google. The offline fallback can also run with `LANDCHECK_AUTH=off`.

---

## 12. API contract

All responses are JSON or GeoJSON. Coordinates are WGS84 in `(longitude, latitude)` order. Responses of 1 KB or more are gzip-compressed when the client sends `Accept-Encoding: gzip`, as browsers do.

### 12.1 Endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/health` | Service and dataset status |
| `GET` | `/api/v1/layers` | Available layers and metadata |
| `GET` | `/api/v1/zones?bbox=W,S,E,N[&layer=ID]` | Features in a bounding box |
| `GET` | `/api/v1/zones/{id}` | One feature with full evidence |
| `GET` | `/api/v1/tiles/{layer_id}/{z}/{x}/{y}.mvt` | One layer's zones as a Mapbox Vector Tile, for drawing the map (12.9) |
| `POST` | `/api/v1/geocode` | Where an address is, and whether it is inside the pilot (12.13) |
| `GET` | `/api/v1/layers/{layer_id}/raster.png?bbox=W,S,E,N&width=&height=[&opacity=]` | A grid layer's full-resolution raster as an image, for the PDF map (12.10) |
| `GET` | `/api/v1/tiles/{layer_id}/{z}/{x}/{y}.png` | A grid layer's full-resolution raster as map tiles, for the live map (12.11) |
| `GET` | `/api/v1/summary` | Counts, areas and measurement summaries per layer, for the Overview and section pages (12.14) |
| `GET` | `/robots.txt` | Which paths crawlers may read, and the sitemap. Public (12.15) |
| `GET` | `/sitemap.xml` | The public pages, with `LANDCHECK_PUBLIC_URL` set. Public (12.15) |

Only with sign-in on (LC-36, Section 12.8). Built in #73, not yet in `dev`:

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/auth/signup` | Creates an account from `{email, name, password, invite_code}` and signs it in (201) |
| `POST` | `/auth/login` | Signs in with `{email, password}` |
| `POST` | `/auth/logout` | Ends the session |
| `GET` | `/auth/config` | What the sign-in screen offers: `{"google": true}` or `false` |
| `GET` | `/api/v1/me` | The signed-in account's `email` and `name`, or 401. 404 with sign-in off |
| `GET` | `/auth/google/login` | With a Google client: redirects to Google |
| `GET` | `/auth/google/callback` | Google returns here. Signs in a known Google account, or creates a new one without an invite code and signs it in (#177) |

### 12.2 Minimal zone object

| Field | Type | Nullable | Notes |
|---|---|---|---|
| `id` | string | No | Stable feature ID, at GeoJSON Feature level |
| `geometry` | GeoJSON geometry | No | At GeoJSON Feature level |
| `hazard_type` | string | No | `flood_history`, `flood_hazard_zone`, `ground_stability`, `land_use`, and for the county extension (D-23) `surface_water`, `seismic_hazard`, `extreme_rainfall`, `extreme_temperature` |
| `classification` | string | **Yes** | Source category only |
| `measurement` | number | **Yes** | Source or derived value |
| `unit` | string | **Yes** | Required when `measurement` exists. `%`, `ha`, `m`, `mm/year`, `NDVI`, and for the county extension (D-23) `dates`, `mm`, `°C` and `g`. `docs/LAYER_FORMAT.md` Section 3 lists them |
| `observation_date` | ISO date | No | Date of the observation or map |
| `source_name` | string | No | Human-readable source |
| `source_url` | URL | No | Source page |
| `coverage_status` | enum | No | Section 8.2 |
| `method_version` | string | No | Processing version |

Additional properties: `layer_id` and `dataset_version`.

New hazard types and units (D-23), as `docs/LAYER_FORMAT.md` and `landcheck/api/models.py` define them:

| `hazard_type` | Shows | `unit` | Kind |
|---|---|---|---|
| `surface_water` | Where water was seen over the years (JRC), share of the cell's pixels | `%` | Detection |
| `seismic_hazard` | Modelled earthquake shaking on rock (ESHM20), peak ground acceleration as a share of gravity | `g` | Measurement |
| `extreme_rainfall` | The highest one-day and five-day rainfall of the record (ANM) | `mm` | Measurement |
| `extreme_temperature` | The highest and the lowest temperature of the record (ANM) | `°C` | Measurement |

The unit `dates` (a count of dates) is in the format for a flood-dates layer, which the county build does not serve. The Land module's `land_use` also holds land cover and the farmland register, in `%`. A new type or unit changes the contract, so PRD, backend and `web/src/types.ts` change in one PR (AGENTS.md).

### 12.3 `GET /health`

```json
{
  "status": "ok",
  "version": "0.1.0",
  "git_commit": "<sha>",
  "dataset_id": "pilot-pechea",
  "dataset_version": "v1"
}
```

### 12.4 `GET /api/v1/layers`

```json
{
  "layers": [
    {
      "id": "flood_emsr758_aoi03_del_v1",
      "title": "Flood extent, Sep 15, 2024",
      "hazard_type": "flood_history",
      "default_visible": true,
      "observation_date": "2024-09-15",
      "sensor": "PAZ",
      "source_name": "Copernicus EMS Rapid Mapping EMSR758",
      "source_url": "https://mapping.emergency.copernicus.eu/activations/EMSR758",
      "attribution": "Copernicus Emergency Management Service (© 2024 European Union), [EMSR758] Pechea (AOI03): Delineation. Contains modified Copernicus Service information [2024].",
      "meaning": "Area mapped as flooded in this satellite acquisition.",
      "limitations": [
        "Shows one acquisition time, not the full flood peak.",
        "Absence of a polygon does not mean the area is safe."
      ],
      "legend": [
        { "label": "Observed flood extent", "color": "#2563EB" }
      ],
      "feature_count": 131,
      "coverage": { "type": "MultiPolygon", "coordinates": [] },
      "method_version": "cems-ingest-0.1",
      "dataset_version": "v1",
      "tiles": {
        "url": "/api/v1/tiles/flood_emsr758_aoi03_del_v1/{z}/{x}/{y}.mvt",
        "source_layer": "flood_emsr758_aoi03_del_v1",
        "minzoom": 8,
        "maxzoom": 14
      },
      "grid_id": null,
      "raster": null
    }
  ]
}
```

A legend entry names a source class, matched against the zone's `classification`. An entry can also carry `coverage_status` (`observed` or `not_observed`) to colour zones that have no class, as the cells of a detection grid layer such as the Sentinel-1 flood map do. The field is served only on the entries that have it. `docs/LAYER_FORMAT.md` ("Legend") has the rules. Built in #76, not yet in `dev`.

`tiles` says where the map gets the layer's vector tiles (12.9).

`grid_id` names the analysis grid when the layer's zones are its cells (`docs/LAYER_FORMAT.md` Section 6), and is null for layers that keep the source polygons, such as CEMS. The map draws grid cells as a fill without an outline per cell, because at the start zoom 200 m cells would be covered in lines. Only the selected cell gets an outline. Polygon layers keep their outlines. Built in #76.

`raster` is `null` unless the layer carries a full-resolution raster (`docs/LAYER_FORMAT.md` Section 9). Then it is `{"url": "/api/v1/layers/<id>/raster.png", "resolution_m": 10, "tiles": "/api/v1/tiles/<id>/{z}/{x}/{y}.png", "classes": [{"label": "Water mapped", "legend_label": "Water mapped in the cell"}]}`: where the PDF export gets the image (12.10), the source pixel size stated under the map, the raster tiles the live map draws instead of the cells (12.11), and what each pixel class shows, for the PDF legend (12.10). CEMS layers are polygons at full resolution and always have `null`.

### 12.5 `GET /api/v1/zones`

The response is an RFC 7946 FeatureCollection with a `coverage` foreign member.

The geometry and measurement below are **illustrative only** and must not appear as demo results.

```json
{
  "type": "FeatureCollection",
  "coverage": [
    { "layer_id": "flood_emsr758_aoi03_del_v1", "status": "partial" }
  ],
  "features": [
    {
      "type": "Feature",
      "id": "flood_emsr758_aoi03_del_v1-3fa94c21b07d",
      "geometry": {
        "type": "Polygon",
        "coordinates": [[
          [27.7400, 45.6000],
          [27.7420, 45.6000],
          [27.7420, 45.6015],
          [27.7400, 45.6000]
        ]]
      },
      "properties": {
        "layer_id": "flood_emsr758_aoi03_del_v1",
        "hazard_type": "flood_history",
        "classification": null,
        "measurement": 1.23,
        "unit": "ha",
        "observation_date": "2024-09-15",
        "source_name": "Copernicus EMS Rapid Mapping EMSR758",
        "source_url": "https://mapping.emergency.copernicus.eu/activations/EMSR758",
        "coverage_status": "observed",
        "method_version": "cems-ingest-0.1",
        "dataset_version": "v1"
      }
    }
  ]
}
```

**Coverage status values for a query:** `full`, `partial` or `none`.

A bbox outside the pilot returns `200` with an empty feature list and `"status": "none"`. The UI must display this as no coverage, never as a safe area.

### 12.6 `GET /api/v1/zones/{id}`

Returns one GeoJSON Feature with the same properties, plus `meaning`, `limitations` and `attribution` from its layer.

### 12.7 Errors

```json
{
  "error": {
    "code": "INVALID_BBOX",
    "message": "bbox must be west,south,east,north in WGS84.",
    "details": { "bbox": "abc" }
  }
}
```

| HTTP | Code | When |
|---|---|---|
| 400 | `INVALID_BBOX` | Wrong format, order or range |
| 400 | `INVALID_SIZE` | Raster `width` or `height` is not a whole number from 1 to 4096 (12.10) |
| 400 | `INVALID_OPACITY` | Raster `opacity` is not a number above 0 and at most 1 (12.10) |
| 404 | `NO_RASTER` | The layer exists but has no full-resolution raster (12.10) |
| 400 | `INVALID_TILE` | `z`, `x` or `y` is not a whole number, `z` is outside the served zooms, or `x` or `y` is outside `0` to `2^z - 1` |
| 404 | `LAYER_NOT_FOUND` | Unknown layer ID |
| 404 | `ZONE_NOT_FOUND` | Unknown zone ID |
| 404 | `NOT_FOUND` | Unknown path |
| 405 | `METHOD_NOT_ALLOWED` | The path exists but not for this method |
| 500 | `INTERNAL_ERROR` | Unexpected error, with no internal details exposed |
| 503 | `DATASET_UNAVAILABLE` | Dataset missing or checksum failure |
| 400 | `INVALID_ADDRESS` | The geocode body is not `{"q": address}` with 3 to 200 characters. The error never repeats the input (LC-33) |
| 404 | `ADDRESS_NOT_FOUND` | The geocoder found no place for the address (LC-33) |
| 503 | `GEOCODER_UNAVAILABLE` | No geocoder key, or the geocoder is unreachable, times out, or refuses the request (key, quota or rate limit) (LC-33) |
| 503 | `RENDER_BUSY` | Two raster images are already being drawn and neither finished within 10 s. Retry after a few seconds (12.10) |
| 401 | `UNAUTHENTICATED` | Sign-in is on and the request has no valid session (LC-36) |
| 400 | `INVALID_REQUEST` | A sign-in body is not JSON, misses a field or has an unknown one (LC-36) |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | A sign-in body is not sent as `application/json` (LC-36) |
| 400 | `INVALID_EMAIL`, `INVALID_NAME`, `INVALID_PASSWORD` | A sign-up field breaks the rules in Section 12.8 (LC-36) |
| 400 | `INVALID_INVITE` | The invite code is wrong or already used (LC-36) |
| 401 | `INVALID_CREDENTIALS` | Wrong email or password, with the same answer for both (LC-36) |
| 409 | `ACCOUNT_EXISTS` | The email already has an account (LC-36) |
| 429 | `TOO_MANY_ATTEMPTS` | Too many failed logins or invite codes. `Retry-After` says when to try again (LC-36) |
| 429 | `TOO_MANY_REQUESTS` | A costly route's limit is full, per client or overall. `details.limit` names the limit, and `Retry-After` says when to try again (12.12) |

### 12.8 Sign-in

Built in #73 (`landcheck/api/auth.py`, `landcheck/api/accounts.py`), not yet in `dev`. Decided December 2 and changed December 3 (D-16). Only with `LANDCHECK_AUTH=on`:

- **Accounts** live in one SQLite file (`LANDCHECK_ACCOUNTS_DB`) on a server volume, so they survive redeploys. Each email has one account, which signs in with a password or with Google, not both. Each account's ID is a random UUID (version 4, decided by Raul on December 5), not a running number, so IDs never repeat and reveal neither how many accounts exist nor when one was made.
- **The accounts file** is created once with `python -m landcheck.api.accounts init` (schema version 2). A schema 1 file, where every account needed an invite, is upgraded the first time the app opens it: the file is copied next to itself as `accounts.sqlite3.schema1-<time>.bak`, the table is rebuilt in one transaction, and the upgrade is logged (#177). The app never creates it: with sign-in on, it refuses to start if the file is missing or has another schema, so an unmounted volume fails loudly instead of starting an empty store where used invite codes work again.
- **Passwords** are stored only as bcrypt hashes with a random salt, at cost 12. They need at least 10 characters and at most 72 bytes; a longer one is refused, not cut short. An unknown email takes as long to answer as a wrong password, and both get `INVALID_CREDENTIALS`.
- **Invite codes** are `HMAC-SHA256(LANDCHECK_INVITE_SEED, n)` for n from 1 to 9999, written like `0007-K3F9Q-ZT8WM`. The team shares the seed, each code works once, and password accounts need one. A Google account needs none, and the table refuses a password account without an invite (#177). `python -m landcheck.api.accounts invites --count N` prints codes and which are used, `list` lists accounts, `remove EMAIL` removes one, and `init` creates the accounts file.
- **Google** is optional and on when both `GOOGLE_*` variables are set. FastAPI runs the OAuth 2.0 authorization code flow with PKCE. `/auth/google/login` keeps the state, nonce and PKCE verifier in a separate signed cookie limited to `/auth` and 10 minutes, and the callback deletes it, so each login can be completed once. The callback verifies Google's ID token: signature against Google's published keys, audience, issuer, expiry, nonce and `email_verified`.
- A known Google account is signed in. A new one is created at once, without an invite code, and signed in (#177). A Google sign-in for an email that already has a password account is refused (`?signin=email_taken`), because password accounts are not email-verified.
- The callback sends the browser back to the app, with `?signin=failed`, `cancelled` or `email_taken` when it did not create a session. The app shows the matching message once (Screen 4).
- The **session** is a signed cookie that is `HttpOnly`, `Secure` and `SameSite=Lax`, lasts 12 hours, and holds only the account ID and expiry. The account is looked up on every request, so removing it ends its sessions. A cookie whose ID is not a version 4 UUID, such as one from before the change, is refused. Google tokens are not stored.
- The sign-in POST routes take JSON only. Five failed logins per email, or twenty failed invite codes overall, within 15 minutes get 429. An attempt counts from the moment it starts and is given back only when it succeeds, so parallel guesses cannot all pass the check before any is recorded.
- The limits are kept in memory, so they reset on a restart and only hold in one process. The API runs with one worker (`landcheck/api/__main__.py` sets it, whatever `WEB_CONCURRENCY` says).
- There is no password reset. The recovery path is `python -m landcheck.api.accounts remove EMAIL`, then a new invite code, so the person creates the account again.
- Signing out clears the cookie in that browser only. A copied session cookie stays valid until it expires (12 hours) or the account is removed. Changing `LANDCHECK_SESSION_SECRET` ends every session.
- `/health`, `/auth/config` and the sign-in routes stay public. Every other `/api/v1` route returns 401 without a session.
- The app refuses to start if a sign-in variable from Section 11.5 is missing or invalid, and names the variable, never its value.
- Sign-in needs the app and the API on one origin, as in production or through the Vite dev proxy.
- With `LANDCHECK_AUTH=off`, nothing changes from Sections 12.1 to 12.7, and `/auth/*` and `/api/v1/me` return 404.

### 12.9 `GET /api/v1/tiles/{layer_id}/{z}/{x}/{y}.mvt`

The map draws each layer from vector tiles (issue #83). A browser fetches only the tiles on screen at the current zoom, instead of every zone of the layer.

- **Format:** Mapbox Vector Tile 2.1, `Content-Type: application/vnd.mapbox-vector-tile`, Web Mercator tiles of 4096 units with a 64-unit buffer. Gzip as in 12.1.
- **Zooms:** 8 to 14, the `minzoom` and `maxzoom` in 12.4. Below 8, a 200 m cell is smaller than a few tile units. Above 14, the map enlarges the zoom 14 tiles.
- **Content:** one tile layer, named after `layer_id`. Each zone that shares an area with the tile or its buffer is one feature, clipped to the buffer, with these properties:
  - `zone_id`: the zone ID for `GET /api/v1/zones/{id}`;
  - `coverage_status`: as in 12.2;
  - `classification` and `measurement`: as in 12.2, left out when null, because a tile cannot hold null. A missing value is shown as "Not available", never as `0`.
- **Evidence:** the tile is for drawing and picking. The source, date, method, meaning and limitations of a zone come from `GET /api/v1/zones/{id}`.
- **Empty tile:** a tile with no zone is `200` with an empty body. Whether a place is covered comes from the layer `coverage` and the `coverage` status in 12.5, not from an empty tile.
- **Built from:** the zones loaded at startup. A request never starts satellite processing. Built tiles are kept in memory, and the response has `Cache-Control: private, max-age=300`.
- **Errors:** `LAYER_NOT_FOUND` and `INVALID_TILE` (12.7). With sign-in on, a tile needs a session like every `/api/v1` route, and gets `UNAUTHENTICATED` (401) without one (12.8). The app then goes back to the sign-in screen.

### 12.10 `GET /api/v1/layers/{layer_id}/raster.png`

The PDF map draws a grid layer from its full-resolution raster instead of its 200 m cells (LC-34, LC-37, issue #96).

- **Parameters:** `bbox=west,south,east,north` in WGS84, as in 12.5, with latitudes within ±85.0511. `width` and `height` in pixels, whole numbers from 1 to 4096. Optional `opacity` above 0 and at most 1, default 1.
- **Image:** an 8-bit RGBA PNG of `width` x `height` pixels in Web Mercator (EPSG:3857), covering the bbox. It lines up with a basemap image drawn for the same bbox and size. Pixels are resampled from the raster with nearest neighbour, so classes are never mixed or smoothed.
- **Colours:** each pixel class takes the colour of the legend entry it names, with alpha `round(255 * opacity)`. Classes for `not_observed` places keep that alpha too: the PDF legend explains them. Only the map tiles (12.11) draw them faintly. Nodata and the area outside the raster are transparent, never drawn as a class (AGENTS.md rule 1). The PDF legend uses the class `label`s from LAYER_FORMAT Section 9, served as `raster.classes` in `/api/v1/layers` (12.4). Each has a `label`, what a pixel shows, and a `legend_label`, the `legend` entry whose colour it takes.
- **Evidence:** the image is for drawing. It adds no value, date or class: the evidence keeps quoting the selected cell from 12.6.
- **Built from:** the raster file loaded and checked at startup. A request only resamples it and never processes a scene (AGENTS.md rule 8). On one deployment, the same request returns the same bytes, with `Cache-Control: private, max-age=300`. Another zlib build may compress the same pixels to other bytes.
- **Load:** at most two images are drawn at once. A third request waits up to 10 s for one to finish, then gets `RENDER_BUSY` (503). A 4096 px image takes about 90 MB while it is drawn: 17 MB of classes, 67 MB of PNG rows and 4 MB of colours at a time (218 MB before the review on #97).
- **Speed:** measured on a development machine on December 5 with the Sentinel-1 flood raster (`pechea-s1-flood/v2`, 6.2 million 10 m pixels): 0.1 s at 1024 px, 0.25 s at 2048 px and 0.9 s at 4096 px.
- **Errors:** `LAYER_NOT_FOUND`, `NO_RASTER`, `INVALID_BBOX`, `INVALID_SIZE`, `INVALID_OPACITY`, `RENDER_BUSY` and `TOO_MANY_REQUESTS` (12.7, limits in 12.12). A broken legend colour cannot reach a request: the loader refuses the dataset at startup.

### 12.11 `GET /api/v1/tiles/{layer_id}/{z}/{x}/{y}.png`

The live map draws a grid layer that has a raster from its source pixels instead of its 200 m cells (issue #98). Decided by Raul on December 5: the cells looked like graph paper with outlines (#76 removed those) and like large squares without them.

- **Format:** 256 x 256 px RGBA PNG Web Mercator tiles, drawn by the same renderer as 12.10, with nearest-neighbour resampling. Each class takes its legend entry's colour. A class whose legend entry has `coverage_status: not_observed` gets a third of the alpha, as the map draws those cells faintly (`NOT_OBSERVED_OPACITY` 0.15 against `GRID_FILL_OPACITY` 0.45; a test checks the two stay in step). The PDF image (12.10) does not. Nodata and the area outside the raster are transparent.
- **Zooms:** 8 to 14, as the vector tiles (12.9). Above 14 the map enlarges the zoom 14 tiles without smoothing.
- **The map:**
  - The raster tiles are drawn at the opacity of grid cells.
  - The layer's cells stay on the map, invisible, so a click selects a cell. The evidence panel quotes the cell from 12.6 and the selected cell keeps its outline.
  - The legend says the layer is drawn from its source pixels and a click selects the grid cell.
  - Grid layers without a raster keep their cells.
- **Built from:** the precomputed raster. Built tiles are kept in memory, with `Cache-Control: private, max-age=300`. A request never processes a scene.
- **Errors:** `LAYER_NOT_FOUND`, `NO_RASTER`, `INVALID_TILE` and `TOO_MANY_REQUESTS` (12.7, limits in 12.12).

### 12.12 Rate limits

Routes that cost more than a normal request have limits, so one client cannot use up the CPU or the geocoder quota before the demo (issue #108). Cheap routes (`/health`, layers, zones, vector tiles) have none.

| Route | Per client | Overall |
|---|---|---|
| `GET /api/v1/layers/{id}/raster.png` (12.10) | 30 a minute | 120 a minute |
| `GET /api/v1/tiles/{id}/{z}/{x}/{y}.png` (12.11) | 1,200 a minute | 6,000 a minute |
| `POST /api/v1/geocode` (#106, D-14) | 10 a minute, 200 a day | 1 a second, 2,000 a day |

- **Rule:** sliding windows. A request takes a slot in every window of its route before any work starts, under one lock, so parallel requests cannot all pass. When any window is full it gets 429 `TOO_MANY_REQUESTS` with `Retry-After`, and takes nothing.
- **Client:** the last `X-Forwarded-For` entry, which the proxy in front of the app adds, or the socket address without the header. A client can add entries before it but cannot choose it. The overall limits hold whoever the client is.
- **Sign-in first:** with `LANDCHECK_AUTH=on`, a request without a session gets 401 before the limit, so it takes no slot. A signed-in request that then fails validation (400 or 404) has already taken its slot, because the limit runs before the route checks its parameters (Alex's review of #109).
- **Proxy:** the per-client key assumes one proxy, Coolify's, in front of the app. If another proxy or CDN is added in front of it, the last `X-Forwarded-For` entry becomes that proxy's address and all clients share one per-client window. The overall limits still hold. Such a setup needs the key changed.
- **Geocoder:** the overall limits stay below the OpenCage free trial, 2,500 requests a day and 1 a second ([pricing](https://opencagedata.com/pricing), checked December 6). A paid plan needs new numbers (D-14).
- **Memory:** counts are kept in memory by the one API worker (`landcheck/api/limits.py`) and reset on restart. Windows whose requests have all expired are dropped.
- **Map:** a 429 on a raster tile shows the layer as failed, like any tile error. At these limits one analyst never reaches it.

### 12.13 `POST /api/v1/geocode`

Address search (LC-33, [#70](https://github.com/AlexFar10/LandCheck/issues/70)), with the provider from D-14.

- **Request:** `{"q": "Strada Principală 12, Pechea"}` as JSON. It is a POST so that the address travels in the body: an access log records the URL, never the body. `GET` answers `405`.
- **Response:** `{"lng": 27.77, "lat": 45.62, "label": "...", "in_pilot": true}`. `label` is the address as the geocoder understood it. `in_pilot` is true when the point is inside the coverage of at least one layer.
- **Provider:** OpenCage, called by the API with `no_record=1`, `countrycode=ro` and `limit=5`, a 5 s timeout, and the key from `LANDCHECK_GEOCODER_KEY`. The browser never sees the key. Of up to 5 matches, the API returns the first one inside the data, else the best match with in_pilot false.
- **Privacy:** Land Check does not log or store the address. The API logs only the HTTP status or error type of a failed geocoder call, never the query or the request URL, which holds the query and the key. The API also drops query strings from its access log, because the `bbox` of a point request is the location of the clicked or searched place.
- **The app:** a point inside the pilot is selected like a click on the map, and the evidence panel says it describes the area around the point, not one property. Outside the pilot, not found, geocoder failure and too many searches (12.12) each have their own message, and none implies safety.
- **Errors:** `INVALID_ADDRESS`, `ADDRESS_NOT_FOUND`, `GEOCODER_UNAVAILABLE`, `DATASET_UNAVAILABLE` and `TOO_MANY_REQUESTS` (12.7, limits in 12.12).

### 12.14 `GET /api/v1/summary`

The figures behind the Overview and section pages ([#146](https://github.com/AlexFar10/LandCheck/issues/146)), so that no page types in a number (rule 5). `landcheck/api/summary.py` counts and measures them from the served dataset's zones once, when the API starts. A dataset that cannot be summarised still serves the map, and this route answers `503 SUMMARY_UNAVAILABLE`.

```json
{
  "dataset_id": "pilot-pechea",
  "dataset_version": "v5",
  "sample": false,
  "layers": [
    {
      "layer_id": "ground_egms_ortho_vertical_2020_2025",
      "title": "...", "hazard_type": "ground_stability", "observation_date": "2025-11-25",
      "source_name": "...", "method_version": "...", "dataset_version": "v5", "sample": false,
      "zones": 2289, "observed_zones": 2289, "not_observed_zones": 0,
      "observed_area_ha": 9156.0, "coverage_area_ha": 9156.0, "area_crs": "EPSG:32635",
      "classes": [],
      "measurement": {
        "unit": "mm/year", "zones": 2289, "median": -0.85, "min": -10.65, "max": 10.3,
        "histogram": [{"lower": -12.0, "upper": -10.0, "zones": 1}]
      }
    }
  ]
}
```

- **Counts:** `zones`, and how many are `observed` and `not_observed` (the only stored statuses, Section 8.2).
- **Areas:** `observed_area_ha` is the area of the observed zones, and `coverage_area_ha` the area of the layer's coverage, both in hectares to 0.1 ha, measured in `area_crs`: the UTM zone of the coverage's centroid (`landcheck/core/parcel.py`), never in degrees. Source polygons are merged first, so ground they share is counted once; grid cells never overlap and are added up. For the CEMS layers these match the areas recorded at ingest to 0.1 ha. For a grid layer, `observed_area_ha` is the area of the whole cells that hold a value, not the area of what was mapped inside them: the Sentinel-1 layers' own limitations say no total area from them is a flood size. The pages therefore show grid layers as cell counts and never print their hectare totals.
- **Classes:** for each `classification` the zones carry, the number of zones and their share of the layer's zones, in the legend's order. Empty when no zone has a classification.
- **Measurement:** for layers with measured values: the unit, the number of zones with a value, the median, the range and a histogram whose bin edges are round numbers (1, 2, 2.5 or 5 times a power of ten, about 12 bins). The values are summarised as the layer stores them (for the EGMS layer, Land Check's median per 200 m cell of the source points, method `ground-egms-cells-0.1`): no class, threshold or score is applied (rules 3 and 4). A layer that mixes units fails loudly.
- **Not here:** figures the dataset does not hold, such as validation scores or comparisons with other products. A page shows them only from a file in the repository with its source, or not at all.
- **Errors:** `DATASET_UNAVAILABLE` and `SUMMARY_UNAVAILABLE` (both 503). With sign-in on, `401` without a session.

### 12.15 Search engines and link previews

What search results and shared links show (#180). None of it needs a session, and none of it says anything about the data. The repository never names the site's address: the server adds every part that needs it from `LANDCHECK_PUBLIC_URL` (`landcheck/api/seo.py`).

- **The page** (`web/index.html`) has a title, a description, Open Graph and Twitter preview tags, a 1200 × 630 preview image (`/og-image.png`), and a `<noscript>` summary with the screening disclaimer (Section 8.3).
- **With an address,** `/` and `/index.html` also carry a canonical link to `{LANDCHECK_PUBLIC_URL}/`, `og:url`, `og:image`, and `WebSite` structured data with the name "Land Check". The page is sent with `Cache-Control: no-cache`.
- **`GET /robots.txt`** keeps crawlers out of `/api/`, `/auth/`, `/docs`, `/redoc`, `/openapi.json` and `/health`, and with an address names `{LANDCHECK_PUBLIC_URL}/sitemap.xml`.
- **`GET /sitemap.xml`**, only with an address, lists `/`, `/privacy.html` and `/terms.html`, each when the build has it. Without an address it answers 404.
- **The copy** describes the tool and the pilot area only. It claims no result, accuracy or safety (rules 1–3, 7).

---

## 13. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | Proposed target: `/api/v1/layers` and pilot `/api/v1/zones` respond in under 1 second on the demo server. Measure before December 8. Measured on a development machine with the eight land use years (124,784 cells, issue #82): load 5.8 s and about 300 MB, one whole layer 43 ms (10.7 MB of JSON, 0.49 MB gzipped), a map click across the eight layers under 1 ms |
| Determinism | The same dataset version always returns the same values |
| Availability | The demo runs without live EOCube, CDSE or CEMS access. Address search may need network access, and the rest of the app works without it. Email and password sign-in works offline. Only "Continue with Google" needs Google |
| Security | No secrets in Git or the frontend bundle. Public-repo content contains no server addresses or infrastructure details. The invite seed, session secret and Google client secret stay in `.env`. Passwords are stored only as salted bcrypt hashes, and the session cookie follows Section 12.8 |
| Input safety | Validate all parameters. Accept no user-supplied file paths or URLs |
| Privacy | The core app requires no personal data. Searched addresses are not logged or stored. The address is sent to OpenCage (D-14) with `no_record=1`, so OpenCage does not store it either, and the UI says so. With sign-in on, the accounts file keeps each account's email, name, password hash or Google ID, invite number (password accounts) and sign-in times, and nothing else. It is never committed. The public pages `/privacy.html` and `/terms.html` tell users this, with a contact address (#175) |
| Accessibility | Keyboard-usable controls, visible focus, and no meaning conveyed by color alone |
| Attribution | Required source credits remain visible |
| Observability | Structured logs with request path, status and duration, without secrets |
| Portability | Developers can run the project on Linux or WSL using the startup guide |
| Extensibility | New regions are added as new dataset packages, without API changes |

---

## 14. Team and ownership

### 14.1 Workstreams

| Workstream | Owner | Deliverable | Reviewer |
|---|---|---|---|
| Requirements and issues | **Raul** | MVP scope, stories, acceptance criteria, milestones, priorities, pilot decision | Ceca |
| Environment and skeleton | **Ceca** | `AGENTS.md`, `CLAUDE.md`, FastAPI, React, run guide, Docker if feasible, `/health`, sample response | Bianca |
| Repository workflow | **Bianca** | Branches, `main` and `dev` protection, PR template, issue conventions, merge support | Ceca or an available teammate |
| Clickable demo | **Alexandra + Emilia** | Figma wireframe, React map, selectable layer, clickable zone, evidence panel. Since December 2, Raul owns the legend ([#34](https://github.com/AlexFar10/LandCheck/issues/34)) and the evidence states ([#35](https://github.com/AlexFar10/LandCheck/issues/35)), and Emilia continues the design pass ([#40](https://github.com/AlexFar10/LandCheck/issues/40)) with help if needed | Each other |
| Frontend design and shadcn/ui rebuild | **Raul** (December 2) | Section 10.5 design in `web/` with shadcn/ui, every existing state and test kept (LC-35) | Emilia |
| Sign-in | **Raul** (December 2) | Accounts with password or Google sign-in and invite codes, off by default (LC-36) | Bianca |
| Deployment | **Raul** (from Ceca, December 2) | `docs/DEPLOYMENT.md` steps 2 to 7, first production release through a reviewed PR from `dev` ([#149](https://github.com/AlexFar10/LandCheck/pull/149)) | Bianca |
| Satellite data and integration | **Stefana + Alexandru** | EOCube project and access, one real dataset, backend exposure, source agreement | Each other |

### 14.2 Integration ownership

- **UI-to-API connection:** Alexandra and Emilia
- **Geospatial correctness:** Stefana and Alexandru
- **Backend contract and developer environment:** Ceca
- **CI:** Raul, reviewed by Bianca
- **Scope changes:** Raul, with team agreement

Nobody waits for one central person to approve every change.

Each issue has one accountable owner. Partners can contribute and review each other's work. Assignments in Section 16 follow the GitHub issues where they exist. Single-owner proposals for remaining stories are for team review.

### 14.3 Unassigned code ownership

Decision D-06 names the owners: Alexandru for flood, Stefana for land use, and Ceca for ground stability, the shared layer format (`docs/LAYER_FORMAT.md`) and `core/`. Changes to `core/` need Ceca's review.

---

## 15. Milestones and integration gates

November 23 and 25 are the agreed milestones. Later dates are proposed integration gates and may move without weakening the December 10 freeze.

| Date | Milestone | Acceptance gate |
|---|---|---|
| **Nov 23** | M0 Foundations | Requirements and prioritized issues ready, pilot selected, workflow and environment documented, `AGENTS.md` in place |
| **Nov 25** | M1 Skeleton | FastAPI and React run, EOCube access verified, clickable fixture demo, first dataset retrieved or blocker documented |
| **Nov 28** | M2 First real layer | One real georeferenced layer displays, zone click shows source and date |
| **Dec 2** | M3 Real API | Frontend uses real API, legend, states and `unknown/no coverage` behavior complete |
| **Dec 4** | Land-use go/no-go | Apply the C4 criteria and record the decision. Done: go (C4) |
| **Dec 5** | M4 End-to-end | Full demo path works and the flood layer has been checked against the CEMS source |
| **Dec 8** | M5 Demo-ready | Testing, attribution, limitations and walkthrough complete |
| **Dec 10** | M6 Release freeze | `main` stable, dataset cached, deployment and fallback tested |
| **Dec 11** | Demo | ROSPIN demonstration, no major feature merges |

```mermaid
gantt
    title Land Check delivery plan
    dateFormat YYYY-MM-DD
    axisFormat %b %d
    section Foundations
    Requirements, workflow, pilot :2026-11-23, 1d
    Skeleton and access           :2026-11-23, 3d
    section Data
    Retrieve and pin source data  :2026-11-24, 2d
    Ingest first real layer       :2026-11-25, 4d
    Source validation             :2026-12-02, 4d
    section Product
    Fixture map demo              :2026-11-23, 3d
    Real layer and evidence       :2026-11-26, 3d
    API integration and states    :2026-11-29, 4d
    section Release
    Test, attribution, walkthrough:2026-12-05, 4d
    Freeze and fallback           :2026-12-08, 3d
    Demo                          :milestone, 2026-12-11, 0d
```

---

## 16. Backlog

Each story below is sized to become one GitHub issue and one branch. When a story has a pair of contributors, one owns the issue and the partner reviews.

The checkboxes were brought up to date on December 7 from the closed issues, the merged PRs, the repository settings and the deployed app ([#122](https://github.com/AlexFar10/LandCheck/issues/122)). An open box with a note in brackets says what is missing.

### M0: Foundations (Nov 23)

#### LC-01 Confirm the pilot zone
**Owner:** Raul · **Reviewer:** Ceca · **Priority:** P0

As the team, we want one confirmed pilot zone so that all work targets the same area.

- [x] The November 24 review confirmed the Galați County pilot with Pechea for flood and land use and Galați city for conditional ground movement
- [x] Decision D-01 is updated in this PRD
- [x] The decision is shared with the whole team

#### LC-02 Create milestones and issues
**Owner:** Raul · **Reviewer:** Ceca · **Priority:** P0 · **Depends on:** LC-01

As a contributor, I want prioritized issues so that I know what to work on next.

- [ ] GitHub milestones M0 to M6 exist with due dates (the milestones are "Skeleton" and M2 to M6, with no separate M0)
- [x] Each must-have story exists as an issue with acceptance criteria, owner and reviewer
- [x] Priority labels exist

#### LC-03 Protect `main` and `dev`
**Owner:** Bianca · **Reviewer:** Ceca · **Priority:** P0

As the team, we want protected branches so that production cannot change without review.

- [ ] Direct pushes to `main` and `dev` are blocked (December 7: `main` and `dev` are not protected, and the "Main Protect" ruleset is disabled)
- [ ] PRs need at least one approval, and self-approval cannot satisfy this
- [ ] A test PR confirms the rules work

#### LC-04 Add PR and issue templates
**Owner:** Bianca · **Reviewer:** Raul · **Priority:** P0

As a reviewer, I want consistent PRs so that I can review them quickly.

- [x] PR template includes issue reference, tests, UI screenshots and reviewer
- [ ] Issue templates cover user stories and bugs (only the PR template exists, in `docs/`)
- [x] Branch naming is documented

#### LC-05 Review agent instructions
**Owner:** Ceca · **Reviewer:** Bianca · **Priority:** P0

As a contributor using a coding agent, I want one shared instruction file so that agents follow team rules.

- [x] `AGENTS.md` is reviewed against this PRD
- [x] `CLAUDE.md` and `CODEX.md` point to `AGENTS.md`
- [x] Setup commands work for a second teammate

### M1: Skeleton (Nov 25)

#### LC-06 Create the FastAPI skeleton
**Owner:** Ceca · **Reviewer:** Bianca · **Priority:** P0

As a frontend developer, I want a running API so that I can integrate early.

- [x] `GET /health` returns the Section 12.3 shape
- [x] `GET /api/v1/layers` returns a labelled fixture
- [x] OpenAPI docs load locally
- [x] An automated test covers `/health`

#### LC-07 Create the React and MapLibre skeleton
**Owner:** Ceca · **Reviewer:** Alexandra · **Priority:** P0

As a map developer, I want a running frontend so that I can build the demo.

- [x] TypeScript React app runs locally
- [x] MapLibre displays a basemap centered on the pilot
- [x] Basemap attribution is visible

#### LC-08 Document local setup
**Owner:** Ceca · **Reviewer:** Bianca · **Priority:** P0 · **Depends on:** LC-06, LC-07

As a new contributor, I want one startup guide so that I can run the project quickly.

- [x] [`GETTING_STARTED.md`](GETTING_STARTED.md) covers backend, frontend and tests on Linux or WSL
- [ ] A teammate follows it from a clean clone without help

#### LC-09 Repair the deployment path
**Owner:** Raul · **Reviewer:** Ceca · **Priority:** P0 · **Depends on:** LC-06

As the team, we want a working deployment so that the demo does not depend on one laptop.

- [x] The container builds and serves `/health` locally on port 3000
- [ ] The previous DNS build failure is diagnosed (the cause was never found: [#6](https://github.com/AlexFar10/LandCheck/issues/6) was closed because the failure no longer happens)
- [x] Coolify deploys the container and its health check passes
- [x] The current site is not replaced until the local container test passes

#### LC-10 Set up EOCube and verify team access
**Owner:** Stefana · **Reviewer:** Alexandru · **Priority:** P0

As the data pair, we want confirmed access so that blockers surface early.

- [ ] One person creates the EOCube project and invites all seven members ([#9](https://github.com/AlexFar10/LandCheck/issues/9) was closed as not planned, and nothing records the project or the invitations)
- [ ] The other confirms each member's access (not recorded)
- [ ] Supported exports, APIs and processing permissions are documented (supported processing is still open in D-04)
- [x] Commercial-use terms are checked or recorded as open (D-04)

#### LC-11 Create the Figma wireframe
**Owner:** Alexandra · **Reviewer:** Emilia · **Priority:** P0

As the team, we want one agreed layout so that implementation does not drift.

- [x] One desktop layout covers map, layers, legend and evidence panel
- [x] All Section 10.3 states are represented

#### LC-12 Build the clickable fixture demo
**Owner:** Emilia · **Reviewer:** Raul, for Alexandra · **Priority:** P0 · **Depends on:** LC-07

As an analyst, I want to click a zone so that I can see how evidence is presented.

- [x] One fixture layer can be toggled
- [x] Clicking a zone opens the evidence panel
- [x] The fixture is visibly marked as sample data

#### LC-13 Retrieve and pin the pilot source data
**Owner:** Stefana · **Reviewer:** Alexandru · **Priority:** P0 · **Depends on:** LC-01

As the data pair, we want pinned inputs so that the dataset is reproducible.

- [x] Source packages are retrieved and match Section 7.3 checksums, or a blocker is documented
- [x] CEMS citation text and reuse terms are recorded
- [x] Raw files remain outside Git

#### LC-30 Retrieve and pin Sentinel-1 scenes for Pechea
**Owner:** Alexandru · **Reviewer:** Stefana · **Priority:** P2 (C5) · **Depends on:** LC-01 · **GitHub:** [#11](https://github.com/AlexFar10/LandCheck/issues/11)

- [x] Pin an event scene and a compatible pre-event scene over AOI03. Record scene IDs, acquisition times, orbit direction, checksums, source and access requirements.
- [x] Report a blocker the same day if suitable scenes are unavailable. Keep raw scenes outside Git.

#### LC-29 Activate continuous integration
**Owner:** Raul · **Reviewer:** Bianca · **Priority:** P0

As the team, we want automatic checks on every PR so that broken code cannot reach the live app.

- [x] `.github/workflows/ci.yml` runs on a PR into `dev`
- [x] Python lint and tests pass on the first real run, or failures are fixed
- [ ] A PR into `main` from a feature branch is rejected (the "Main only accepts dev" job fails such a PR, but no check is required, so it can still merge)
- [x] The frontend job activates when `web/` is added
- [x] Lint and test results appear in a Coolify deployment log
- [x] A failing test stops the Coolify deployment and leaves the current version live

### M2: First real layer (Nov 28)

#### LC-14 Fix Sentinel-2 radiometry defects
**Owner:** Stefana · **Reviewer:** Alexandru and the `core/` owner · **Priority:** P0 before any optical layer

As a data user, I want correct reflectance so that optical layers are not biased.

- [ ] The offset is read for each requested band (December 7: not done. `s2.py` is unchanged; the land-use layers were made on CDSE openEO, `docs/landuse/`, not with `landcheck/core/s2.py`)
- [ ] Tests use real metadata shapes, including a non-zero band offset with a zero-offset aerosol asset
- [ ] Items without offset metadata are handled explicitly
- [ ] SCL class 11 is excluded and tested

#### LC-15 Ingest the CEMS layers
**GitHub:** [#24](https://github.com/AlexFar10/LandCheck/issues/24) · **Owner:** Alexandru · **Reviewer:** Stefana (proposed) · **Priority:** P0 · **Depends on:** LC-13

As a developer, I want a versioned dataset so that the app serves traceable data.

- [x] One command creates `datasets/pilot-pechea/v1`
- [x] It follows every rule in Section 7.5
- [x] A second run produces identical layer checksums
- [x] Feature counts match Section 7.2
- [x] Geometry repair counts and area changes are recorded

#### LC-31 Process the Pechea flood extent
**Owner:** Alexandru · **Reviewer:** Stefana · **Priority:** P2 (C5) · **Depends on:** LC-15, LC-30 · **GitHub:** [#25](https://github.com/AlexFar10/LandCheck/issues/25), [#26](https://github.com/AlexFar10/LandCheck/issues/26)

- [x] Produce a reproducible Sentinel-1 flood extent with coverage, scene provenance and a versioned method.
- [x] Package the team flood layer alongside the CEMS layer in the pilot dataset.
- [x] Record overlap and differences in shared coverage as described in Section 18.3.

#### LC-16 Serve real layers and zones
**GitHub:** [#29](https://github.com/AlexFar10/LandCheck/issues/29) · **Owner:** Raul · **Reviewer:** Alexandru · **Priority:** P0 · **Depends on:** LC-06, LC-15, LC-32

As the frontend, I want real API data so that the map shows source values.

- [x] `/api/v1/layers` and both zone endpoints meet Section 12
- [x] A bbox outside the pilot returns an empty list with `none` coverage
- [x] Unknown IDs and invalid bboxes return the standard error

#### LC-17 Display the first real layer
**Owner:** Emilia · **Reviewer:** Bianca · **Priority:** P0 · **Depends on:** LC-12, LC-16

As an analyst, I want to see real flood polygons so that I can inspect the event.

- [x] Polygons render in the correct location
- [x] Clicking a polygon shows its real source and date

#### LC-32 Define the layer format and cell grid
**GitHub:** [#23](https://github.com/AlexFar10/LandCheck/issues/23) · **Owner:** Ceca · **Reviewer:** Alexandru · **Priority:** P0

- [x] The grid and stable cell IDs meet Section 7.6, and D-13 is decided
- [x] One zone format covers all modules

### M3: Real API and states (Dec 2)

#### LC-33 Add address search
**GitHub:** [#70](https://github.com/AlexFar10/LandCheck/issues/70) · **Owner:** Bianca · **Reviewer:** Emilia · **Priority:** P1 · **Depends on:** LC-16, LC-32, D-14

- [x] An address resolves to a point and opens the containing cell's evidence
- [x] The panel says "this area" and makes no claim about the exact property
- [x] Not found, outside the pilot and geocoder failure have distinct messages, and none implies safety

#### LC-34 Export a cell's evidence as PDF
**GitHub:** [#71](https://github.com/AlexFar10/LandCheck/issues/71) · **Owner:** Ceca · **Reviewer:** Raul · **Priority:** P1 · **Depends on:** LC-20, LC-35, LC-37

- [x] The print-friendly export includes values, sources, dates, limitations and the disclaimer, which is printed once, at the top
- [x] "Data credits" at the end holds each source's citation and the basemap credit. The zone ID, method version and dataset version are not printed: they stay in the app's evidence panel (Ceca, December 6)
- [x] Missing values print as "Not available"
- [x] Every module is listed. One without layers says "Not assessed". One whose layers are all switched off says "Not included: this module's layers were switched off for this report. This does not mean the area is safe.", without a coverage status ([#117](https://github.com/AlexFar10/LandCheck/issues/117))
- [x] The map image shows each visible layer at full resolution, with no 200 m cells or cell outlines: CEMS polygons as published, and a grid layer's raster (LC-37) where it has one, from `GET /api/v1/layers/{id}/raster.png` (12.10). It is rendered at print resolution
- [x] A grid layer without a raster is drawn as its cells without outlines, and the PDF says "Shown as 200 m cells" under the map. It is never left out
- [x] Under the map, each layer's resolution and source are stated. The evidence section keeps the selected cell's values from the API, so the raster adds no numbers
- [x] The export only draws precomputed files and never processes a scene (AGENTS.md rule 8). It may take up to 60 s, the app shows that it is being prepared, and a failure gives no partial PDF
- [x] Only the basemap may be missing. If OpenStreetMap fails or takes more than 15 s, the map is drawn without it and the PDF says "Basemap not available. Layers are drawn without it." (Ceca, December 6)
- [x] The report opens with the place, the export date and the number of layers, the disclaimer in a box, and a summary table: one row per visible layer (one per zone when there are several) with its status, the evidence panel's sentence and its source type, and one row for each module without a visible layer. It has no combined score. The sections after it are numbered (Map, Evidence by layer, Data credits), each layer's evidence is in its own block, and the pages are numbered ([#151](https://github.com/AlexFar10/LandCheck/issues/151))
- [x] The report pads itself 10 mm at the sides, inside a small page margin, so its text keeps off the edge of the paper even when the print dialog's margins are set to none. Its spacing uses margins, which every browser keeps across page breaks (#151)

The export uses the browser's print function with a print stylesheet, so it needs no PDF library. The analyst chooses "Save as PDF" in the print dialog, and turns off the browser's own headers and footers there for a clean page. The page title during printing, "Land Check evidence <lat>, <lng> <date>", becomes the suggested file name.

#### LC-18 Replace all fixture reads
**Owner:** Emilia · **Reviewer:** Bianca · **Priority:** P0 · **Depends on:** LC-16

As an analyst, I want the UI to show API values so that the screen matches the evidence.

- [x] Layers and zones come only from the API
- [x] A test or manual check confirms panel values equal API values

#### LC-19 Add layer controls and legend
**GitHub:** [#34](https://github.com/AlexFar10/LandCheck/issues/34) · **Owner:** Raul (from Bianca, December 2) · **Reviewer:** Emilia · **Priority:** P0 · **Depends on:** LC-18

As an analyst, I want to compare dates so that I do not confuse acquisitions.

- [x] All pilot layers can be toggled
- [x] Each control shows its date and product type
- [x] The legend updates with visible layers and does not rely on color alone
- [x] The CEMS source is visible on the flood control. If C5 is built, the team map is visually distinct from it

#### LC-20 Implement all evidence and coverage states
**GitHub:** [#35](https://github.com/AlexFar10/LandCheck/issues/35) · **Owner:** Raul (from Emilia, December 2) · **Reviewer:** Bianca · **Priority:** P0 · **Depends on:** LC-18

As an analyst, I want clear states so that missing data is never mistaken for safety.

- [x] All Section 10.3 states work
- [x] Clicking inside and outside coverage produces different messages
- [x] No state uses the words "safe" or "low risk" as a result

#### LC-21 Add API contract tests
**Owner:** Ceca · **Reviewer:** Stefana · **Priority:** P1 · **Depends on:** LC-16

As a developer, I want contract tests so that changes cannot silently break the UI.

- [x] Tests validate required fields, GeoJSON structure, errors and coverage behavior

### M4: End-to-end (Dec 5)

#### LC-22 Validate data against source samples
**Owner:** Stefana · **Reviewer:** Alexandru, with Raul on evidence wording · **Priority:** P0 · **Depends on:** LC-15

As an evaluator, I want evidence that displayed data matches the source.

- [x] Section 18.3 checks pass and results are saved in `docs/`
- [x] Mismatches are fixed or documented

#### LC-23 Test the full demo path
**Owner:** Raul, for Alexandra · **Reviewer:** Emilia, with Ceca on integration · **Priority:** P0 · **Depends on:** LC-19, LC-20

As the team, we want the core path proven before polish.

- [ ] A teammate completes the Section 21 path on the deployed or local app
- [ ] Bugs are filed as issues

#### LC-24 Decide on conditional layers
**Owner:** Raul · **Reviewer:** Stefana · **Priority:** P2

As the team, we want to add evidence only when it is reliable.

- [ ] The team approves or rejects C1 to C5 using documented evidence (ANAR has answered on #37: its flood hazard maps are CC BY 4.0 and may be shown with credit. What is left for C2 is the team's decision)
- [x] C2 is approved for the ANAR cycle II 1% layer on the strength of ANAR's written answer (D-09), with the licence note in C2
- [x] The December 4 land-use decision records whether the C4 conditions were met
- [x] Any approved layer has its own issue and meets Section 22

### M5: Demo-ready (Dec 8)

#### LC-25 Finish attribution, limitations and methodology
**Owner:** Raul · **Reviewer:** Stefana · **Priority:** P0

As an analyst, I want to understand the source and limits of the data.

- [x] Confirmed attribution appears in the product
- [x] Methodology covers source, dates, processing and limitations
- [x] Copy follows Section 8

#### LC-26 Prepare the demo walkthrough
**Owner:** Raul · **Reviewer:** Ceca · **Priority:** P0 · **Depends on:** LC-23

As a presenter, I want a rehearsed script so that the demo fits its time slot.

- [ ] The script is timed and rehearsed by two people
- [ ] Every number spoken comes from the running app or this PRD's verified data

#### LC-35 Rebuild the frontend on shadcn/ui with the December 2 design
**Owner:** Raul · **Reviewer:** Emilia · **Priority:** P1 · **Depends on:** LC-19, LC-20, D-15

As an analyst, I want a clear, consistent interface so that I can read the evidence quickly.

- [x] `web/` uses Tailwind CSS and shadcn/ui components, with the Section 10.5 colours as CSS variables
- [x] Every state in Section 10.3 and every wording rule in Section 8 still holds, and the existing frontend tests pass
- [x] Fonts ship with the app, and the app makes no extra runtime requests
- [x] Keyboard use, visible focus and WCAG AA contrast are checked on the main screens
- [x] Screenshots of the main states are in the pull request
- [x] Merged before the December 8 promotion pause, or the current UI stays for the demo

#### LC-36 Sign-in with accounts
**Owner:** Raul · **Reviewer:** Bianca · **Priority:** P1 · **Depends on:** D-16

As an agency, we want only our analysts to open the app, with their own accounts.

- [x] Section 12.8 is built behind `LANDCHECK_AUTH`, which is `off` by default
- [x] An invited person creates an account with a password and signs in. A wrong invite code, a reused one and a wrong password are refused, and sign-out ends the session
- [x] Passwords are stored only as salted bcrypt hashes
- [x] A new Google account is created without an invite code (#177), and a known one signs in directly
- [x] Without a session, `/api/v1` returns 401 and the app shows the sign-in screen, while `/health` stays public
- [x] Tests mock Google, so CI needs no network or real credentials
- [x] `.env.example` lists the new variables with safe example values
- [x] The Coolify app has a volume at `/data` and the sign-in variables, set outside the repository
- [ ] If Google is used, its OAuth client's redirect URI and consent screen are set up for the deployed domain, outside the repository (not applicable while Google sign-in is off on the deployed app, December 7)

#### LC-37 Store full-resolution rasters for the PDF map
**GitHub:** [#89](https://github.com/AlexFar10/LandCheck/issues/89) · **Owner:** Raul · **Reviewer:** Ceca · **Priority:** P1 · **Depends on:** LC-32

As the PDF export (LC-34), I need the full-resolution data of a grid layer, so the exported map shows the source pixels instead of 200 m cells.

- [x] `docs/LAYER_FORMAT.md` Section 9 defines `rasters/<layer_id>.tif`: one uint8 band, a class code per pixel, the grid's CRS, the source's resolution, and its SHA-256 in the manifest
- [x] Each pixel class names a legend entry, so the PDF takes its colour from the legend and computes nothing
- [x] `write_dataset` checks the header and pixels. `load_dataset` checks the file set, the checksum and the metadata
- [x] Zone queries keep serving cells, so the evidence never quotes a pixel. The API draws the raster for the PDF map as an image over a bbox (12.10, #96)
- [ ] Producing the rasters is part of the layers' own work: land use in #88, the Sentinel-1 flood map in #86 (done for the Sentinel-1 flood layer; the land-use layers have no raster yet)

### M6: Release freeze (Dec 10)

#### LC-27 Freeze and release `main`
**Owner:** Bianca · **Reviewer:** Ceca · **Priority:** P0 · **Depends on:** LC-22, LC-23, LC-25

As the team, we want a stable release so that the demo is predictable.

- [ ] The first release reaches `main` through a reviewed PR from `dev` ([#149](https://github.com/AlexFar10/LandCheck/pull/149), Section 17, rule 7)
- [ ] `main` holds the tested `dev` commit, and the deployed app tracks `main`
- [ ] The deployed version reports the expected commit and dataset version
- [ ] A release tag is created
- [ ] No major merges follow without team agreement

#### LC-28 Create and test the fallback demo
**Owner:** Emilia · **Reviewer:** Raul, for Alexandra · **Priority:** P0 · **Depends on:** LC-23

As a presenter, I want a fallback so that a network outage does not end the demo.

- [ ] A recording or screenshot sequence covers the full script
- [ ] A local run is tested with the network disabled, or its limits are documented
- [ ] At least two people have the fallback files

---

## 17. Git workflow

1. Write every feature and bug as a GitHub issue.
2. Create one branch per issue from the latest `dev`, for example `feature/24-risk-map` or `fix/31-empty-state`.
3. Keep PRs small enough to review within a day.
4. Open the PR into `dev` using the template: issue reference, tests, UI screenshots and reviewer.
5. **One person writes, another reviews.** No self-approval.
6. Rebase on the latest `dev` before merging.
7. `main` takes tested `dev` only through a reviewed release PR from `dev` into `main`, such as [#149](https://github.com/AlexFar10/LandCheck/pull/149). The `Main only accepts dev` check fails any PR into `main` from another branch, except `hotfix/*`. The release PR lists the PRs and dataset version it brings. By team rule, which the person merging checks, it needs one teammate's approval and a green `CI passed`, is never self-approved, and is merged with **Create a merge commit**, never squash or rebase, so `main` keeps the history of `dev` and the next release PR starts in step. After the merge, `/health` must report the merge commit and dataset version, and the release is tagged ([`DEPLOYMENT.md`](DEPLOYMENT.md) Step 7). Nobody pushes to `main` directly. PRs merged into `dev` after a release reach `main` in the next release PR. The automatic promotion job proposed in [#47](https://github.com/AlexFar10/LandCheck/pull/47) was dropped, and #47 was closed on December 10 (D-20).
8. Avoid merging untested data changes immediately before the demo.

```mermaid
flowchart LR
    I[Issue] --> F[feature/ID-name]
    F -->|Reviewed PR| D[dev]
    D -->|Reviewed release PR + CI| M[main]
    M -->|Auto-deploy| P[Live app]
```

**Review pairs:** Ceca reviews Raul's requirements. Raul covers Alexandra for now, and Bianca reviews Emilia. Stefana and Alexandru review each other. Bianca and available teammates cross-review infrastructure and workflow PRs.

---

## 18. Test and validation plan

### 18.1 Automated tests

| Level | Coverage |
|---|---|
| Core | UTM selection, parcel handling, offsets, masks, `no_coverage` |
| Ingest | Checksum failure, geometry repair, stable IDs, deterministic output |
| API | Required fields, bbox validation, errors, coverage states |
| Frontend | Null values, evidence states, layer toggles, sign-in and sign-out |
| End-to-end | Open map, enable layer, click feature, read evidence |

### 18.2 Mandatory safety cases

- [ ] `no_coverage` never appears as low risk or safe
- [ ] Null classification is not rendered as `0`
- [ ] An empty API result inside the pilot does not imply safety
- [ ] A bbox outside the pilot returns coverage `none`
- [ ] A failed layer is shown as not assessed

### 18.3 Spatial data validation

Run these before the December 5 gate:

1. CEMS package checksums match Section 7.3.
2. CEMS feature counts match Section 7.2.
3. Area totals are recomputed in `EPSG:32635`. A change above **0.1%** caused by geometry repair blocks release until explained. This is a proposed data-integrity check, not a scientific accuracy claim.
4. All output geometries are valid and inside WGS84 bounds.
5. A random sample of at least 10 features per layer, selected with a recorded seed, is compared with the original product.
6. At least 3 features per layer are visually compared with the CEMS map or viewer.
7. API values match the dataset and the UI for the same sample.
8. If C5 is built, check its inputs against the LC-30 scene record and compare the Pechea Sentinel-1 extent with EMSR758 inside shared observed coverage. Record the matched scenes or time difference, area of overlap, areas mapped by either source alone, and representative differences on the map.

Store the sample IDs and results in `docs/validation/`.

### 18.4 Manual release checks

- Fresh clone starts by following the guide
- Keyboard can operate layer controls and panel
- Attribution and disclaimer remain visible
- No secrets appear in Git or the frontend bundle
- Fallback demo opens on the presentation machine
- With sign-in on, sign-up needs a valid unused invite code and a wrong password is refused. With sign-in off, the app opens without an account

---

## 19. Risks

| Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|
| Empty area is read as safe | Medium | High | Coverage states, tests and copy review | Raul + Emilia |
| CEMS reuse terms restrict the use case | Medium | High | Confirm by Nov 25, keep demo non-commercial if needed | Raul |
| Optional Sentinel-1 work delays the must-haves | Medium | High | Keep C5 at P2 and start it only after the must-haves | Raul |
| An address result is read as a property-level finding | Medium | High | Show the containing cell and use "this area" wording | Raul |
| The OpenCage free-trial quota runs out on demo day | Low | Medium | Overall limits below the trial's (12.12). Without the geocoder, map clicks still work (Section 13) | Raul + Bianca |
| Sentinel-2 offset defect reaches an optical layer | High if unfixed | High | LC-14 blocks optical work | Stefana + Alexandru |
| Deployment remains broken | Medium | High | Fix by M1, keep a local and recorded fallback | Raul |
| Unreviewed merge deploys to production | Medium | High | Protect `main` on Nov 23 | Bianca |
| Conditional layers delay the core flood demo | High | High | Apply the LC-24 gates before adding conditional layers | Raul |
| Integration happens too late | Medium | High | Fixtures on Nov 25, real API by Dec 2 | Ceca |
| Network outage on demo day | Medium | High | Cached data and tested fallback | Raul + Emilia |
| Secret or infrastructure detail is published | Low | High | Public-repo rules, PR review | Everyone |
| Multiple dates are misread as a precise trend | Medium | Medium | Label dates and sensors, add limitations | Raul |
| The redesign lands late or drops a state | Medium | High | Keep every state and test in LC-35, merge before the December 8 pause, otherwise demo the current UI | Raul |
| Someone locks a teammate out by sending five wrong passwords for their email (Section 12.8) | Low | Low | Accepted for the demo. The lock lasts 15 minutes, or until a restart | Raul |
| A copied session cookie keeps working after sign-out, until it expires or the account is removed (Section 12.8) | Low | Medium | Accepted for the demo. Remove the account, or change `LANDCHECK_SESSION_SECRET` to end every session | Raul |
| Sign-in fails on demo day (accounts volume missing, Google unreachable, wrong redirect URI) | Medium | High | Create the demo account and test sign-in on the deployed domain before December 8. Use email and password for the demo, which needs no Google, and fall back to `LANDCHECK_AUTH=off` | Raul |

---

## 20. Decisions and confirmations

| ID | Decision or confirmation | Recommendation | Owner | Due | Status |
|---|---|---|---|---|---|
| D-01 | Pilot region | Galați County. Pechea (EMSR758 AOI03) for flood and land use, Galați city for conditional ground movement | Raul | Nov 24 | **Decided** |
| D-02 | Default layer | Delineation, Sep 15, 2024 (`flood_emsr758_aoi03_del_v1`) | Stefana | Nov 25 | **Decided** |
| D-03 | CEMS citation and reuse in a commercial-facing demo, and committing derived GeoJSON | Allowed for CEMS, EGMS, Copernicus DEM, JRC and ANM rainfall, as long as each source's notice ships with the data (`datasets/pilot-pechea/ATTRIBUTION.md`, requested in PR #21). No non-commercial clause found. The EGMS citation wording is still to be checked on the CLMS site | Raul | Nov 25 | **Decided** |
| D-04 | EOCube commercial-use terms and supported processing | Terms (version 1.1, in force since September 28, 2026): the default licence is CC BY-SA 4.0, which allows commercial use with attribution and needs adapted data to be shared under the same licence. A dataset's own licence prevails: the JRC water record points to the JRC terms, and the ANM rain record is CC BY 4.0. The `uvt-*` collections are CC BY-NC-ND 4.0 and are not used. The terms do not cover supported processing, so Stefana asks support@eocube.ro ([#16](https://github.com/AlexFar10/LandCheck/issues/16)) | Stefana | Nov 25 | **Decided** for the terms. Supported processing open |
| D-05 | Deployment approach | One multi-stage root Dockerfile on Coolify that runs the checks, builds the web app and serves it with the API, as built in [#45](https://github.com/AlexFar10/LandCheck/pull/45). Getting Coolify to deploy it stays in [#6](https://github.com/AlexFar10/LandCheck/issues/6) | Ceca | Nov 25 | **Decided** |
| D-06 | Owners for `core/`, `flood.py`, `ground.py`, `landuse.py` | Alexandru owns flood, Stefana land use, Ceca ground stability, the shared layer format and `core/` ([#46](https://github.com/AlexFar10/LandCheck/pull/46)) | Team | Nov 25 | **Decided** |
| D-07 | CEMS depth unit | Metres. The maps in the pinned `DEL_PRODUCT` and `DEL_MONIT01` packages have the legend "Estimated flood depth (m)". Before C1 shows depth, check the licence of FABDEM, which those maps list as an elevation source ([#38](https://github.com/AlexFar10/LandCheck/issues/38)) | Stefana | Dec 2 | **Decided** |
| D-08 | CEMS 918.4 ha summary discrepancy | Display only if reconciled with the source | Alexandru | Dec 5 | Open |
| D-09 | ANAR hazard map access | Official WMS and a CC BY 4.0 dataset found. Asked INHGA and ANAR on December 1 ([#37](https://github.com/AlexFar10/LandCheck/issues/37)): whether CC BY 4.0 covers the WMS maps, whether the app may show them with credit, including in demos to insurers, whether derived data may be published in this public repository, whether the F10, F100 and F1000 extents can be downloaded as vector or raster, and which credit wording to use. The answer is due within 30 days, plus up to 15 more, so after the demo; #37 is out of the milestones. Do not store derived data or block the MVP before that | Alex (from Raul, December 3) | Nov 28 | Answered by letter: the hazard maps are open data under CC BY 4.0 and may be shown in the app with credit. C2 is approved for the cycle II 1% layer ([#143](https://github.com/AlexFar10/LandCheck/pull/143)). The older, stricter terms on the dataset's portal page remain: recheck before insurers use the app after the demo |
| D-10 | EGMS pilot area | Use Galați city for C3 based on the November 24 Ortho review. Verify the export and coverage before release | Stefana | Nov 24 | **Decided** |
| D-13 | Grid cell size | 200 m, merged in PR #39 (500 m was the meeting example) | Ceca | Nov 27 | **Decided** |
| D-14 | Geocoder for address search | OpenCage ([#106](https://github.com/AlexFar10/LandCheck/pull/106), proposed by Bianca, who links its [terms](https://opencagedata.com/terms) and [privacy](https://opencagedata.com/gdpr) pages). The app sends `no_record=1`, which asks OpenCage not to log the query. **The public demo uses the free trial** (Raul, December 6), within the limits in 12.12. **Requirement for further development:** a paid OpenCage plan before the app is used beyond the demo, for example by an insurer's analysts, because the free trial is for testing only. Fully offline geocoding is out of scope; the app must keep working when the geocoder is unreachable ([#70](https://github.com/AlexFar10/LandCheck/issues/70)) | Bianca, Raul | Dec 6 | **Decided** for the demo. Paid plan open, after the demo |
| D-15 | Frontend components and design | shadcn/ui on Tailwind CSS and Radix UI, following the December 2 Claude Design design (Section 10.5) ([#46](https://github.com/AlexFar10/LandCheck/pull/46)) | Raul | Dec 2 | **Decided** |
| D-16 | Sign-in | The demo runs with sign-in on. Accounts in SQLite on a volume, with a password (salted bcrypt hash) or Google. Creating a password account needs a single-use invite code derived from a seed in `.env` that the team shares (Section 12.8). Changed December 3 from a Google allowlist with no user database. Changed December 12 (Raul, #177): a Google account needs no invite code, because Google has checked the address | Raul | Dec 3 | **Decided** |
| D-17 | Earth Engine for the team Sentinel-1 flood map | Alex processed `pechea-s1-flood` v1 ([#69](https://github.com/AlexFar10/LandCheck/pull/69)) in the Earth Engine code editor on a free, non-commercial account (Alex's answer, December 4). The Sentinel-1 data is Copernicus data, free and open for any use; only the processing platform has the non-commercial terms. Accepted for the demo, which sells nothing. The October 2016 attempt in [#86](https://github.com/AlexFar10/LandCheck/issues/86) may use the same account. The context DEM `datasets/pilot-pechea/context/pechea_dem_relief.tif` (Copernicus DEM GLO-30, used by `flood_context.py`) was also exported from Earth Engine, in Step 4 of `docs/GUIDE_DOWNLOAD_PECHEA_DATA.md`. Before any commercial use, such as a pilot with an insurer, reprocess the flood layer with the same scenes and thresholds on CDSE openEO, as #81 did for land use, and take the DEM from EOCube `copernicus-dem-30` (Section 7), or get a commercial Earth Engine licence | Alex | Dec 4 | **Decided** for the demo. Reprocessing open, after the demo |
| D-18 | Map layout | Stefana's map overhaul mockups ([#145](https://github.com/AlexFar10/LandCheck/issues/145)): a menu column with recent places, the evidence beside the map, the search and the layers as cards over the map, and a source filter. The December 2 type, colours, badges and shadcn components stay; the mockups' green, orange highlights, Inter font and typed-in figures were not taken (Section 10.5) | Raul | Dec 9 | **Decided** |
| D-19 | Overview and section pages | Stefana's mockup C ([#146](https://github.com/AlexFar10/LandCheck/issues/146)): an Overview and a page per module plus Sources and method, opened from the menu. Every figure comes from a new `GET /api/v1/summary` (12.14) counted from the served dataset; figures the dataset does not hold are left out, and grid layers are shown as cells, not hectares (Section 10.5) | Raul | Dec 9 | **Decided** |
| D-11 | Cadastre access for parcel input | Keep out of the MVP | Raul | After demo | Open |
| D-12 | Final basemap provider | OpenStreetMap standard raster tiles with visible attribution; revisit before heavier production traffic (OSM tile usage policy) | Bianca + Emilia | Nov 25 | **Decided** |
| D-20 | How `dev` reaches `main` | Through a reviewed release PR from `dev` into `main` ([#149](https://github.com/AlexFar10/LandCheck/pull/149) is the first), not the automatic promotion job proposed in [#47](https://github.com/AlexFar10/LandCheck/pull/47), which was closed. Open PRs go into `dev` once approved and reach `main` in the next release PR (Section 17, rule 7) | Raul | Dec 10 | **Decided** |
| D-21 | Map credits on a phone | Below 900 px the map's credits, and the credits of a comparison, start folded behind the "i" button, with "© OpenStreetMap", linked to its copyright page, always on screen beside it. The button opens the full credits, every layer's included, with the same text as on a wide screen; past 8 rem they scroll, and the user's drag, click or zoom of the map folds them again. Written out, with four layers on, they covered about two thirds of a phone's map ([#144](https://github.com/AlexFar10/LandCheck/issues/144)). OpenStreetMap's [attribution guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) want its credit seen without a tap (section 1.3) and accept "© OpenStreetMap" (section 1.4). They say nothing about other sources' credits. On a phone the Copernicus, EGMS, ANAR and Land Check credits sit behind the button, and they are written out in each place's "Citation and technical details", on the Sources and method page and in the PDF. Bianca checked those sources' terms in the [#155](https://github.com/AlexFar10/LandCheck/pull/155) review: the Copernicus legal notice (Sentinel and CEMS) and the EGMS data policy require the public to be told the source with a set notice, but say nothing about where it goes or whether it shows without interaction; ANAR's data is under CC BY 4.0 (D-09), which allows credit "in any reasonable manner". This is the team's reading of the terms, not an explicit permission from any source. On a wide screen the credits are always written out, as before | Raul | Dec 11 | **Decided**, on the team's reading of the terms ([#155](https://github.com/AlexFar10/LandCheck/pull/155)) |
| D-22 | Compact storage for grid layers | A grid layer may be stored as a cell table (`layers/<layer_id>.csv`) instead of GeoJSON: a county layer is 3.6 to 7.9 MB instead of about 65 MB, and 30 layers load in 6 s instead of minutes. It is a storage choice only: 994 API requests gave the same bytes, and `write_dataset` proves that nothing is lost before it writes. `merge_datasets --storage cells` converts a dataset. The layer-format owner reviews it (D-06). See `docs/LAYER_FORMAT.md` "Cell tables" and `docs/galati/PLATFORM_AUDIT.md` | Raul | Before the county PRs | Proposed |
| D-23 | New hazard types and units | `surface_water`, `seismic_hazard`, `extreme_rainfall` and `extreme_temperature`, with the units `mm`, `°C`, `g` (and `dates`, in the format but not served), so that water history, earthquake shaking, rainfall and temperature extremes are not forced into `ground_stability` or `land_use`. A contract change: Section 12.2 and `landcheck/api/models.py` change in the same PR. The web app keeps the type as plain text, and gets the names and pages for the new types before a dataset uses them | Raul | Before the county PRs | Proposed |
| D-24 | The two Earth Engine flood maps are not in the county dataset | `pechea-s1-flood` and `pechea-s1-flood-2016` were made on Earth Engine's non-commercial account and accepted for the demo only (D-17). The county dataset leaves them out (`merge_datasets --exclude`) and shows the Copernicus GFM archive for the same two floods instead. They stay in `pilot-pechea` v5. Reprocessing them on CDSE openEO, as D-17 requires before commercial use, stays open | Raul | Before the county is served | Proposed |
| D-25 | Default layer of the county dataset | The ANAR 1% flood-hazard zone, cycle II (`flood_anar_hazard_1pct_cycle2`), in place of the CEMS delineation of D-02, which covers only Pechea. It is an official, county-wide map under ANAR's letter (D-09). The older portal terms still need a look before insurers use it. Not a flood observation: the app words it "In modelled zone" | Raul | Before the county is served | Proposed |
| D-26 | EGMS tiles for the county | Ground motion for the whole county needs four EGMS Ortho tiles (vertical, release 2020-2025: E56N26, E57N26, E56N27, E57N27). Downloading them needs an EU Login, so a person has to do it (task F01). Until then ground motion covers Galați city only, and the rest of the county reads as no data | Raul | January | Proposed |

---

## 21. Demo script

**Target length:** about 5 minutes. Read all values from the running app.

| Time | Action | Talking point |
|---|---|---|
| 0:00 | Show the app on the pilot zone | "An insurance analyst needs to know which documented hazards may matter here before going further." |
| 0:30 | Point to Pechea and the coverage boundary | "Copernicus EMS mapped the September 2024 flood in Pechea, in Galați County." |
| 1:00 | Show the EMSR758 AOI03 flood layer and its citation | "This is the flood extent published by Copernicus EMS. We cite it as the source." |
| 1:40 | Click a flood polygon | "The analyst sees the hazard, date, source, method version and limitations." |
| 2:30 | Open the source link | "Every value can be traced to its source." |
| 3:00 | Click inside coverage, away from a polygon | "No flood was mapped in this image. That does **not** mean the location is safe." |
| 3:30 | Click outside coverage | "Here we have no data, so the product says exactly that." |
| 4:00 | Click a grid cell. If built, search an address and print the evidence | "This describes the area around the point. It is not a finding about one property." |
| 4:30 | Show the disclaimer and close | "Land Check speeds up screening and shows its evidence. It does not replace an inspection or an underwriting decision." |

The demo runs with sign-in on (D-16). Before recording, create the accounts needed from fresh invite codes, and sign in with the demo account before the session starts.

**Fallback order:** deployed app, then local app with cached data, then recording or screenshots.

---

## 22. Definition of done

### 22.1 Any issue

- [ ] Acceptance criteria are met
- [ ] Relevant tests pass
- [ ] A different team member approved the PR
- [ ] UI changes include screenshots
- [ ] Documentation is updated if behavior changed

### 22.2 Any data layer

- [ ] Source, date, version and license are recorded
- [ ] Checksums and method version exist
- [ ] Coverage is defined
- [ ] Values were checked against the source
- [ ] Meaning and limitations are written for an analyst
- [ ] Missing data displays as unknown or no coverage

### 22.3 December 11 MVP

The MVP is successful when an insurance analyst can open the deployed or local React app, view the Copernicus EMS flood extent for Pechea, and click a mapped feature or grid cell to see its source, date, meaning and limitations.

The following must also be true:

- FastAPI and the UI agree on returned values
- Empty or unsupported areas are never called safe
- A reproducible startup guide exists
- `main` is stable
- A prerecorded or screenshot fallback is ready for a network outage

---

## Appendix A: References

Time-sensitive access rules and quotas should be rechecked before use.

**Project documents**

- [PRD addendum](Land_Check_PRD_Addendum_2_Week_MVP.md)
- [Research dossier](deep-research-report.md)
- [Getting started](GETTING_STARTED.md)
- [Deployment and CI plan](DEPLOYMENT.md)

**Pilot data**

- [Copernicus EMS EMSR758 activation](https://mapping.emergency.copernicus.eu/activations/EMSR758)
- [EMSR758 event notice](https://mapping.emergency.copernicus.eu/news/flood-in-galati-and-vaslui-counties-romania/)
- [Copernicus EMS citation guidelines](https://mapping.emergency.copernicus.eu/about/citation-guidelines/)
- [Copernicus EMS terms and conditions](https://mapping.emergency.copernicus.eu/terms-and-conditions/)
- [Eurostat GISCO LAU 2024 municipality boundaries](https://gisco-services.ec.europa.eu/distribution/v2/lau/lau-2024-files.html)

**Satellite and geospatial platforms**

- [EOCube documentation](https://docs.eocube.ro/en/)
- [EOCube STAC API](https://stac.eocube.ro)
- [CDSE STAC documentation](https://documentation.dataspace.copernicus.eu/APIs/STAC.html)
- [CDSE Sentinel-1 GRD](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/S1GRD.html)
- [CDSE quotas](https://documentation.dataspace.copernicus.eu/Quotas.html)
- [Sentinel-2 L2A documentation](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/S2L2A.html)
- [Sentinel data terms](https://dataspace.copernicus.eu/terms-and-conditions)

**Conditional hazard data**

- [EGMS Ortho](https://land.copernicus.eu/en/products/european-ground-motion-service/egms-ortho)
- [EGMS Explorer](https://egms.land.copernicus.eu/)
- [EGMS 2020 to 2024 update](https://land.copernicus.eu/en/news/european-ground-motion-service-releases-latest-product-update)
- [CLMS data policy](https://land.copernicus.eu/en/data-policy)
- [ANAR Floods Directive cycle II dataset, CC BY 4.0](https://data.gov.ro/dataset/directiva-inundatii-2007-60-ce-ciclul-ii)
- [ANM daily precipitation grid, CC BY 4.0](https://data.gov.ro/dataset/date-meteorologice-zilnice-gridate)
- [Prut-Bârlad flood risk management plan, cycle II](https://mmediu.ro/app/webroot/uploads/files/PMRI_ciclul%20II_%20ABA%20Prut%20Barlad.pdf)
- [Siret flood risk management plan, cycle II](https://mmediu.ro/app/webroot/uploads/files/PMRI_ciclul%20II_%20ABA%20Siret_.pdf)

**Implementation**

- [FastAPI](https://fastapi.tiangolo.com/)
- [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/)
- [RFC 7946: GeoJSON](https://www.rfc-editor.org/rfc/rfc7946)
- [pystac-client](https://pystac-client.readthedocs.io/)

---

## Appendix B: Verification log

Checks ran on November 23, 2026, unless the row gives another date.

| Check | Method | Result |
|---|---|---|
| Repository settings | GitHub public API and `git ls-remote` | Public, `main` and `dev`, no protection, issues, milestones or `.github/` |
| Test suite | Clean export of `HEAD`, Ubuntu 24.04 in WSL, Python 3.12, `pip install -e ".[dev]"` | 8 passed |
| Pipeline | `python -m landcheck.pipeline` | All four risks return `Unknown` |
| Container | Real `docker build` and run on the WSL Docker engine | Lint and 8 tests passed in the build, container healthy, `/health` and current page served as non-root |
| CI failure handling | Added a failing test and a lint error in a disposable container | Both stopped the CI stage |
| EOCube catalog | Paginated `/collections` | 25 collections |
| Sentinel-2 start date | Collection temporal extent | `sentinel-2-l2a` starts 2023-12-31 |
| Offset defect | Ran `offset_for_item` on live Galați items and compared with B03 metadata | 2024 and 2025: 16 of 16 returned 0 where B03 declares −1000 |
| Offset metadata variation | Inspected 2026 items | Some lack offset fields, and the November 22, 2026 item includes them |
| EMSR758 products | CEMS public activation record | Only AOI03 has delivered products |
| Product contents | Downloaded and read all three AOI03 packages | Counts, dates, sensors, areas and checksums in Section 7 |
| Geometry validity | GeoPandas validity check on `observedEventA` | Invalid: FEP 1, DEL 2, Monitoring 1 63 |
| EOCube pilot coverage | STAC search with the AOI03 polygon | S2 L2A 12 items for Sep 2024, S1 none for Sep 10 to 20, 2024, JRC and DEM present, WorldCover 2021 none |
| Data terms for D-03 (December 1) | Read the published terms. Compared the rain and water files in PR #21 with the originals | Rain: 21,000 of 21,000 values equal ANM's file. Water: 687,240 of 687,240 cells equal JRC's file |
| ANAR source for D-09 (December 1) | WMS GetCapabilities and GetMap on the pilot and Galați city | Fees "no conditions apply", access constraints "None", river flood extents returned for both areas |
| EOCube terms for D-04 (December 1) | Read the published terms, version 1.1 | CC BY-SA 4.0 by default, commercial use allowed with attribution, dataset licences prevail, `uvt-*` is CC BY-NC-ND 4.0 |
| CEMS depth unit for D-07 (December 1) | Read the map legends in the pinned `DEL_PRODUCT` and `DEL_MONIT01` packages | "Estimated flood depth (m)" |
| EGMS export for C3 (December 2, by Ceca in [#64](https://github.com/AlexFar10/LandCheck/pull/64)) | Ran `landcheck.ingest.egms_cells` on the two pinned tiles over Galați city and compared the check point with the EGMS Explorer | 7,527 points, 2,046 cells in the layer, 508 cells below `min_points`. `40WKPSGf2W`: −17.4 mm/year in both |

**Not verified:**

- The CLMS citation wording for EGMS
- EOCube supported processing and its limits
- The FABDEM licence, needed before C1 shows depth
- The other EGMS points from the November 24 review in Section 5.1. Only `40WKPSGf2W` was checked against the export
- ANAR's permission to reuse its WMS hazard maps
- The current server state, which comes from the team's audit and was not rechecked for this document

---

## Appendix C: Glossary

| Term | Meaning |
|---|---|
| **AOI** | Area of interest, the boundary of a mapped or analyzed area |
| **ANAR** | Administrația Națională Apele Române, Romania's national water administration |
| **CEMS** | Copernicus Emergency Management Service |
| **CDSE** | Copernicus Data Space Ecosystem |
| **COG** | Cloud-Optimized GeoTIFF |
| **CRS** | Coordinate reference system |
| **DEL** | CEMS Delineation product, which maps the affected area |
| **DN** | Digital number, a raw stored pixel value before scaling |
| **EGMS** | European Ground Motion Service |
| **EOCube** | Romanian Earth-observation data platform used by the project |
| **FEP** | CEMS First Estimate Product, a rapid early estimate |
| **GeoJSON** | JSON format for geographic features |
| **L2A** | Sentinel-2 surface-reflectance product level |
| **MapLibre** | Open-source browser map renderer |
| **NDWI** | Normalized Difference Water Index. Two different formulas share this name, so always specify which |
| **SAR** | Synthetic aperture radar, which can image through cloud |
| **SCL** | Sentinel-2 Scene Classification Layer, used for cloud and quality masking |
| **STAC** | SpatioTemporal Asset Catalog, a standard for searching geospatial data |
| **UTM** | Universal Transverse Mercator, a metric map projection divided into zones |
