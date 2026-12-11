# Design reference

`land-check-web-app.html` is the December 2 design made with Claude Design (PRD Section 10.5, decision D-15). Open it in a browser. It shows ten desktop screens: a flood zone selected at 1440 and 1366 px wide, nothing selected, loading, inside coverage with nothing mapped, outside coverage, not assessed, no layer switched on, an error with retry, and sample data.

- **It is a reference, not the app.** The app in `web/` is the source of truth. Where they differ, PRD Section 10.5 lists the changes.
- **It needs a network connection.** It loads React from jsDelivr and the IBM Plex fonts from Google Fonts. The app itself bundles its fonts.
- **Values in it are illustrative.** Placeholders such as `[−x.x] mm/year` and `[date]` stand for values the API will provide. The account menu's address was changed to `analyst@example.com`, because sign-in does not exist yet (#73).

## Screenshots of the app

`screenshots/` shows the app from #74 with the real Pechea dataset (`pilot-pechea/v1`), taken with Playwright on December 3. Files 01, 03, 04 and the two `110-` files were retaken on December 8 (#141) on `dev` at `48b36bc` with `pilot-pechea/v4`, with sign-in on and a local placeholder account (`analyst@insurer.example`):

| File | State |
|---|---|
| `01-flood-zone-selected-1440.jpg` | A flood zone selected, 1440 × 900, with "Other layers at this place" below its evidence (#130) |
| `02-nothing-selected-1440.jpg` | Nothing selected |
| `03-inside-coverage-nothing-mapped-1440.jpg` | A click inside coverage where nothing was mapped, with the layers that are off listed under "Not on the map" (#130) |
| `04-outside-coverage-1440.jpg` | A click outside coverage, with "Not on the map" (#130) |
| `05-methodology-1440.jpg` | The methodology dialog |
| `06-flood-zone-selected-1366.jpg` | A flood zone selected, 1366 × 768 |
| `07-tablet-portrait.jpg` | Tablet in portrait, 800 × 1280, with the panels stacked |
| `08-sign-in-1440.jpg` | Sign-in screen, only with `LANDCHECK_AUTH=on` (#73): email and password, and Google when a client is set |
| `09-create-account-invalid-invite-1440.jpg` | Create account with a wrong invite code |
| `10-signed-in-1440.jpg` | Signed in: the account and Sign out in the header |
| `11-sign-in-tablet.jpg` | Sign-in screen on a tablet in portrait |
| `12-s1-cells-by-status-1440.jpg` | Sentinel-1 cells coloured by coverage status (#76): water mapped, and faint cells where no water was mapped. Taken with a scratch copy of `pechea-s1-flood/v1` whose manifest legend had the new entries |
| `13-s1-water-cell-selected-1440.jpg` | The same, with a cell with water selected |
| `14-google-invite-step-1440.jpg` | A new Google account enters its invite code |
| `76-grid-no-outlines.jpg` | Grid cells before and after #76: an outline round every 200 m cell, then fills without outlines. Summer vegetation 2018 with the CEMS delineation, from a 13-layer test merge |
| `76-grid-selected-cell.jpg` | A selected grid cell keeps its outline |
| `110-zone-selected-1440.jpg` | The layers sidebar with a layer's details open and two layers on, each with its legend in its row, and a flood zone selected with one title (first taken after #110 on `pilot-pechea/v2`) |
| `110-place-selected-1440.jpg` | A clicked place, with a layer's date, source and method opened under "Details" (first taken after #110) |

The `145-` files show the layout from Stefana's map overhaul mockups (#145, D-18), taken with Playwright on December 9 with `pilot-pechea/v5` and sign-in off:

| File | State |
|---|---|
| `145-nothing-selected-1440.jpg` | Nothing selected: the menu column, the evidence steps, the search and the layers card over the map |
| `145-place-selected-1440.jpg` | A place in a CEMS flood zone: the observed card filled, the other modules folded, Copy link and Export PDF at the bottom, the place under Recent places |
| `145-place-no-data-1280.jpg` | A place outside the layer's coverage at 1280 × 800: the No data card dashed |
| `145-compare-folded-1440.jpg` | A comparison: the layers card folded to the Layers button, the pickers under the search |
| `145-guide-share-step-1440.jpg` | The guide's "Share a place" step pointing at Copy link and Export PDF |
| `145-phone-390.jpg` | A phone, 390 × 844: nothing selected, a flood zone, the menu popover, and the layers in the sheet |

The `146-` files show the Overview and section pages from Stefana's mockup C (#146, D-19), taken with Playwright on December 9 with `pilot-pechea/v5` and sign-in off. Every figure on them comes from `GET /api/v1/summary`:

| File | State |
|---|---|
| `146-overview-1440.jpg` | The Overview: a card per module, each flood layer as mapped areas and hectares or as cells, the ground movement median and histogram, and the median NDVI per summer |
| `146-flood-1440.jpg` | Flood: the CEMS mapped extent per observation, then the Land Check Sentinel-1 maps as cells, never hectares |
| `146-ground-1440.jpg` | Ground stability: median, cells and range, and the cells per band of mm/year, with no class |
| `146-vegetation-1440.jpg` | Summer vegetation: the share of cells per legend class each summer, then the median NDVI per summer |
| `146-sources-1440.jpg` | Sources and method as a page: the house rules, then the former dialog's content |
| `146-overview-phone-390.jpg` | The Overview on a phone, 390 × 844 |

The `40-` files show every state of the evidence panel for the design checks in #40, taken with Playwright on December 11 at 1440 × 900 with `pilot-pechea/v5` and sign-in off (the sample one with the API's sample fixture):

| File | State |
|---|---|
| `40-01-nothing-selected-1440.jpg` | Nothing selected: the evidence column closed and the hint over the map |
| `40-02-how-to-read-1440.jpg` | The evidence panel opened with nothing selected: the three steps and "How to read the evidence" with all four states |
| `40-03-observed-1440.jpg` | Observed: a place in the September 2024 flood, five layers on |
| `40-04-not-observed-1440.jpg` | Not observed: a place inside the flood layers' coverage where nothing was mapped |
| `40-05-no-data-1440.jpg` | No data: a place outside the flood layers' coverage |
| `40-06-not-assessed-1440.jpg` | Not assessed: the ground layer failed to load, so its card says it was not assessed here |
| `40-07-loading-1440.jpg` | Loading: the evidence request is still running |
| `40-08-error-1440.jpg` | Error: the evidence request failed, with "Try again" focused from the keyboard |
| `40-09-map-focus-1440.jpg` | The map focused from the keyboard: the focus ring sits just inside the map's edge |
| `40-10-sample-data-1440.jpg` | Sample fixture: the banner, the dashed purple frame, the SAMPLE DATA tag and the Sample tag on the layer |
