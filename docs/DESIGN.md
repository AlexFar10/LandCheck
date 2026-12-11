# Land Check design rules

How the web app looks and moves, and what a change may and may not do. PRD Section 10.5 records the decisions. Section 10.4 holds the accessibility rules, and Section 10.3 the wording of each state. This file is the working guide for anyone changing `web/`.

## The main rule: keep the shadcn design

Raul designed the app on December 2 (D-15), on shadcn/ui components with Tailwind CSS and Radix UI. The prototype is in [`design/`](design/README.md). On December 9 the layout changed to Stefana's map overhaul mockups ([#145](https://github.com/AlexFar10/LandCheck/issues/145), D-18): a menu column, the evidence beside the map, and the search and the layers as cards over the map. The type, colours, badges and components below did not change.

- **Keep the shadcn components and their style.** Use the components in `web/src/components/ui/` (Button, Badge, Checkbox, Collapsible, Dialog, Alert, Separator, Input, Label, Tabs, Popover, ToggleGroup, Tooltip, Switch). Do not replace them with hand-made elements, and do not restyle them into another look.
- **The content of the panels may change.** What a panel shows, in what order, and what opens on click can change, as long as every state and rule below stays.
- **No new visual language.** Do not add other page backgrounds, card shadows, colour themes or fonts. New colours need a reason and a PRD 10.5 update. Only cards that float over the map (the search, the hint, the layers card, the compare pickers) have a shadow, like the map's own buttons, so they stand off the map.

## Layout

- **Three columns** (`App.tsx`): the menu (220 px), the evidence (400 px, 360 px below 1300 px wide) and the map, which fills the rest.
- **The evidence column opens with a place** (#153). While nothing is selected it is closed, and the map takes its width. A click on the map, an address search, a recent place or a shared link opens it, even after it was hidden. "Clear selection" (which then puts the focus on the map) or Esc clears the place and closes it. The panel's "Hide evidence" button (`PanelLeftClose`) and the "Evidence panel" button beside the Layers button over the map (`PanelLeft`, pressed while open) hide it and open it again without clearing the place; with nothing selected, that button opens the three steps and "How to read the evidence". Hidden from the keyboard, the focus goes to that button. The column slides in from the left (200 ms) and slides back out (180 ms, `EVIDENCE_LEAVE_MS`) before the map takes its place; with reduced motion it just appears and goes. The map keeps still on screen as the column opens or closes (`mapShift.ts`). A place clicked where the column opens is moved back into view, and a search lands in the middle of the narrower map. The guide opens the column for its steps about the evidence.
- **The menu** (`AppMenu.tsx`): the mark, "Land Check" and "Hazard screening"; "Check a place", which puts the cursor in the address search; the navigation, with Overview and Map, then a "Sections" label over Flood, Ground stability, Summer vegetation and Sources and method (see "Pages"), the item on screen marked with `aria-current="page"`; "Recent places"; and at the bottom the dark pilot card ("Pilot area", "Pechea, Galați County", "Screening only"), then, with sign-in on, the account and "Sign out", and the Settings gear.
- **Recent places** (`recentPlaces.ts`) lists the last five places checked in this browser, newest first, by their coordinates. A click selects the place again; "Clear" empties the list. Only the point is kept, never a searched address's text, and only in this browser's local storage, never on the server. If storage is blocked the list stays empty.
- **Over the map, on the left:** the address search (#70), up to 480 px wide, with a Layers button beside it, then the map hint, then the layers card (340 px, `LayerPanel.tsx`). The Layers button and the card's own fold button fold the card away and open it again. While it is folded, a small legend in its place keeps the colours of the layers that are on explained (FR-04, see Layers card). Opening a comparison folds it, so it does not cover the pickers. The map's credits keep to the right of the card, so no card ever covers them. The zoom buttons stay at the top right.
- **The disclaimer** sits under the evidence column, and under the whole map while the column is closed, always on screen (FR-21). The cards over the map take the map's grid area, so they never cover it.
- **Below 900 px** a top bar holds the mark, the Settings gear and a menu button that opens the menu's items in a popover. The search floats over the top of the map, short of the zoom buttons, and hides during a comparison so the pickers have the top of the small map. The map fills the screen and the panels sit in a bottom sheet (`sheet.ts`, `SheetHandle.tsx`), with the disclaimer under the sheet in every size. The sheet has three heights: peek (only its handle and the Evidence/Layers switch), half (42 % of the area under the top bar) and full (all but its top 10 rem). While two layers are compared, full is all but the top 26 rem instead, and never less than half, so the map stays about 320 px tall at 390 × 844 and the picker cards, the divider's grip and the credits stay on it (#159); the grip is on the map in all three sizes. Tap the handle to go peek → half → full → peek, or drag it up and down. The handle says what a tap does ("Open the panel", "Enlarge the panel", "Show the map") and has `aria-expanded`. The switch is two buttons with `aria-pressed`. Selecting a place switches to Evidence and opens a peeking sheet to half. The sheet never covers the map's credits. Written out, the credits covered up to about two thirds of a phone's map, so below 900 px they start folded behind MapLibre's "i" button, with "© OpenStreetMap" beside it (`credits.ts`, D-21, #144). OpenStreetMap's attribution guidelines want its credit seen without a tap and accept that short form (sections 1.3 and 1.4), so it never folds. The button opens the full credits with the same text as on a wide screen, and they scroll past 8 rem; the user's drag, click, zoom or turn of the map folds them again, but a zoom the app starts, such as a flight to a searched place, does not. They change over when the window crosses 900 px.
- **Each panel exists once.** The narrow layout moves the same elements with CSS (`contents` and grid rows), so the guide's ring always has one target and no state is kept twice.
<<<<<<< HEAD
- **Compare** (`CompareMap.tsx`, `compare.ts`), at the top of the layers card, appears when two layers share a hazard. It shows two layers on one view, split by a divider (drag it, or use the arrow keys, Shift for bigger steps, Home and End). Each side has a picker for any layer, with its source tag and its legend, and the other side's layer cannot be picked. The pickers sit under the search. The two maps move together. The credits of the basemap and both layers sit once under the map, and the zoom buttons sit once at the top right, so the divider never cuts them. The layers are only shown side by side: nothing is merged, scored or subtracted. While comparing, the evidence panel and the PDF use the two compared layers, and "Show on map" on a row leaves the comparison. The link keeps the pair (`compare=left,right`). Below 900 px (#144) each picker is one row, "Left" or "Right" at one width and the list, with its source tag and legend behind a chevron button ("Legend of the left layer", `aria-expanded`), so the two cards take about 100 px and the divider's grip, set at 40 % of the map's height there and never under the cards, stays in view. The comparison's credits follow the map's rule: folded to "© OpenStreetMap" beside their "i" button ("Map credits"), which opens them, and folded again when either map is touched or zoomed. At the sheet's full size the comparison keeps the map tall, about 320 px (the sheet's rows, `sheet.ts`), rather than moving the grip, which would have to sit under the cards, so the grip is on the visible map at peek, half and full (#159).
=======
- **Compare** (`CompareMap.tsx`, `compare.ts`), at the top of the layers card, appears when two layers share a hazard. It shows two layers on one view, split by a divider (drag it, or use the arrow keys, Shift for bigger steps, Home and End). Each side has a picker for any layer, with its source tag and its legend, and the other side's layer cannot be picked. The pickers sit under the search. The two maps move together. The credits of the basemap and both layers sit once under the map, and the zoom buttons sit once at the top right, so the divider never cuts them. The layers are only shown side by side: nothing is merged, scored or subtracted. While comparing, the evidence panel and the PDF use the two compared layers, and "Show on map" on a row leaves the comparison. The link keeps the pair (`compare=left,right`). Below 900 px (#144) each picker is one row, "Left" or "Right" at one width and the list, with its source tag and legend behind a chevron button ("Legend of the left layer", `aria-expanded`), so the two cards take about 100 px and the divider's grip, set at 40 % of the map's height there and never under the cards, stays in view. An open legend makes its card taller, so the grip moves down to stay 24 px under the cards' end (measured, not fixed), and a touch drag on it still moves the divider (#158). The comparison's credits follow the map's rule: folded to "© OpenStreetMap" beside their "i" button ("Map credits"), which opens them, and folded again when either map is touched or zoomed.
>>>>>>> origin/dev
- The address remembers the view after `#`: the selected place (and zone), and the layers when they differ from the defaults (`viewLink.ts`). A reload or a shared link opens the same view. The fragment never reaches the server, and a searched address's text is never stored, only its point (#70).
- Esc clears the selection, except in the search box or a dialog. "/" puts the cursor in the search. Over the map, the cursor is a pointer on a zone and a crosshair elsewhere, because any place can be clicked.
- Until a place is selected, a small white hint under the search says to click a place or search an address.
- The gear opens **Settings** (a popover, `Settings.tsx`): the switch "Show the guide every 2 weeks" and an "Open the guide now" button. The setting is kept in this browser only (`localStorage`), never on the server.
- **The guide** (`Tour.tsx`, `tourSteps.ts`) is nine steps, each labelled "Step N of 9", that point at the part of the screen they describe with a ring. Because the evidence column starts closed (#153), step 4, "Open and hide the evidence", points at the Evidence button beside Layers with the column open, and says that on a phone Evidence is a tab under the map; there the button is hidden, so the card sits in the middle. It opens by itself on the first visit and again 14 days after it was last shown, unless the setting is off. Back, Next, Skip and Done move through it. Esc closes it and keeps the selected place. A step about the layers unfolds the layers card.
- No API, version or dataset status line in the menu. Versions belong to the evidence they describe: each layer's details and each zone's technical details show its method and dataset version (traceability rule).

## Pages

The Overview and section pages (`pages/SectionPage.tsx`, #146, D-19) come from Stefana's mockup C, kept to the rules here.

- **Where:** a page takes the place of the evidence, the search and the map, in the same grid cell. The map stays mounted underneath, `invisible` and `inert`, so it comes back as it was and the keyboard never reaches it. The link keeps the page (`#page=…`). "Check a place", a recent place, "/" and "Open the guide now" go back to the map first; a guide that opens by itself opens on the map.
- **Figures:** every number comes from `GET /api/v1/summary` (PRD 12.14) and every text about a layer from `GET /api/v1/layers`. Never type a figure into a page. A grid layer is shown as cells ("598 of 15,119 cells"), never as hectares: its cell areas are not the area of what was mapped. A module without a layer shows the Not assessed badge, never 0.
- **Cards:** white cards with a border and no shadow on the subtle background, a 15 px title, and an "Open …" ghost button. Layer lines reuse the title and source tag of the layers card.
- **Charts** (`pages/charts.tsx`, `pages/chartMath.ts`), drawn with plain elements:
  - Bars and columns at most 24 px thick, 4 px rounded at the data end and square at the baseline, 2 px gaps between touching marks; hairline gridlines at round ticks (1, 2, 2.5 or 5 times a power of ten).
  - Columns start at zero, and a negative value hangs below the baseline.
  - A mark's colour is its layer's map colour, so a page and the map agree. Neutral measures (median NDVI) use the ink colour. No new colours.
  - The segmented bar for class shares is 28 px tall, prints a share inside a part only when it fits, and has a legend. Text in a fill is white or near-black by the fill's lightness.
  - Every mark has an accessible name with its value and a tooltip on hover and keyboard focus, and every chart has "Show as a table". Text never takes a data colour.
- **States:** loading ("Loading the figures…"), the summary's error with "Try again", the sample banner, and the disclaimer at the bottom of every page.

## Type

- **IBM Plex Sans** for text and **IBM Plex Mono** for dates, IDs and versions. Both ship with the app (`@fontsource`), so the app makes no font requests at runtime.
- Sizes stay small and quiet: 15 px for panel titles, 13 to 13.5 px for body text, 11 to 12.5 px for labels and details.
- Section labels are 11 to 11.5 px, semibold, uppercase, with wide letter spacing, in the muted colour (for example "FLOOD" or "LAND USE").

## Colour

The tokens are CSS variables in `web/src/index.css`. The map colours are in `web/src/legendStyle.ts`, because MapLibre needs them as values.

- Slate neutrals: white panels, `--subtle` (#f8fafc) for the menu, the layers card and the citation box, and `--muted` (#f1f5f9) for hover.
- Dark primary (#0f172a) for the filled "Observed" badge, checked checkboxes and focus rings.
- Purple (#9333ea) only for sample data, and orange (#c2410c) only for Land Check analysis layers.
- The ANAR flood-hazard zone is drawn in flood blue (#1d4ed8) with a diagonal hatch and an outline, so it reads as flood but differs from the solid fills of observed floods. Never purple (that reads as sample data) and never green.
- The map colours are listed in PRD 10.5.
- **Never green.** Green reads as "safe" (PRD 10.4). `designTokens.test.ts` fails on any green token.
- Text and legend colours meet WCAG AA contrast.

## Badges

- **Coverage status:** Observed is filled dark, Not observed and No data are outlined, and Not assessed is dashed. Each has an icon and a text label, so none relies on colour (`StatusBadge`). For a `flood_hazard_zone` layer (a modelled zone, not an observation) the badge reads "In modelled zone" (waves icon, filled like Observed) or "Outside modelled zone" (outlined), never "Observed" or "Not observed". Always word a status with `statusLabel(status, hazardType)` and pass `hazardType` to `StatusBadge`; a count of layers per status counts the modelled-zone labels apart. The Flood and Sources guides explain the two words when such a layer is served, and the guide's evidence step, the note under the evidence and the house rules name them too (#161).
- **Source tag:** "CEMS reference" and "ANAR reference" are outlined, "Land Check analysis" is orange, and "Sample" is purple (`SourceTag`). Official ANAR data is never tagged as our own analysis.
- Sample data is always labelled. A badge never says "safe" or "low risk".

## Layers card

A card over the map, styled like a quiet sidebar menu:

- **Source** (from mockup B): All, then one button per source served (CEMS reference, ANAR reference, Land Check analysis, Sample), in the order of the source tags. It shows the layers of one source. Like folding, it hides only layers that are off: a layer on the map keeps its row and legend (FR-04). A module with no layer from the chosen source says so. It appears only when the layers come from more than one source.
- **Sections.** Each module (Flood, Ground stability, Land use) has an uppercase label with a chevron, and a count on the right ("1 of 4 on" while layers are on).
  - Folding hides only the layers that are off. A layer on the map keeps its row and legend, so the map's colours stay explained (FR-04).
  - A module without a layer shows its label and a dashed "Not assessed" badge.
- **Rows.** Each layer row shows only its checkbox, title and source tag, plus a chevron button that opens its details.
  - A switched-on layer's row turns white with a thin ring and a small shadow.
  - A switched-off row is transparent and turns muted on hover.
- **Legend in the row.** A switched-on layer shows its legend (swatch and label for each colour, FR-04) in its row. The coverage-boundary line is explained once, under the sections, while any layer is on. While the card is open there is no separate legend box on the map.
- **Legend while folded.** Folding the whole card on a wide screen leaves a small "Map legend" card in its place (`MapLegend` in `Legend.tsx`): the title and legend of each layer that is on, in the card's order, then the coverage line once. A layer that failed says it could not be loaded. It shows nothing while no layer is on, and it is not shown during a comparison, where each picker shows its own legend. It stays left of the credits, like the card. Below 900 px the sheet holds the layers, so it is not shown there.
- **Details.** Date, sensor, source link, meaning, limitations, and method with the dataset version. They are closed by default.
- **Year series.** Layers that are one product in different years (titles ending in ", 2018" and so on, same hazard type) share one card: the title without the year, and a four-column year picker of small buttons. The picked year is filled dark while the series is on, and outlined with a dark border while it is off. One year is on the map at a time. The legend and details are the picked year's (`series.ts`).
- Loading and failure messages show in the row of the layer they concern.

## Evidence panel

- **One title.** The module label, then the layer title, then the status and source badges, then the summary sentence from PRD 10.3.
- **Each fact said once.** An observed zone's sentence already gives its date, so the details list does not repeat it. A not-observed zone lists the date.
- **Visible:** classification, measurement ("Not available" for null, never 0), sensor, source, what it means, and limitations.
- **One click away:** "Citation and technical details" holds the citation with its copy button, the zone ID, and the method and dataset version.
- **Before a selection:** the prompt, then three numbered steps (switch on layers, click a place or search, read and export), then "How to read the evidence". On a wide screen the panel is closed then (see Layout): this shows when the "Evidence panel" button opens it, in the phone's sheet and during the guide's evidence steps.
- **A clicked place without a zone:** one card per visible layer, with its status badge and sentence. Its date, source and method sit behind "Details". Under them, "Not on the map:" and one short row per switched-off layer (a series counts once, with its picked year): its title, its status badge and an eye button that shows it on the map. A module with no layer gets a dashed "Not assessed" card.
- **A clicked zone:** its evidence, then "Other layers at this place", the same module list for the clicked point without the zone's own layer.
- **Cards by status** (from mockup A): an observed answer is a filled muted card, not observed an outlined card, and no data or not assessed a dashed card. The badge still names the status in words, so the card style never carries the meaning alone.
- **Copy link and Export PDF** sit side by side at the bottom of the panel, full width. Copy link shows while a place's evidence is loaded; Export PDF also needs a layer on the map. Before that, the bar says to select a place. A dialog says the PDF is being prepared, or that it failed.

## PDF export

The printed report (`ExportReport.tsx`, "Print" in `web/src/index.css`) uses the panel's own components, so wording and badges stay the same. Nothing is behind a click, links print their address, and sample data is labelled. Every module is in it: one whose layers are all switched off gets a dashed card that says so, without a status badge. The disclaimer is printed once, at the top, and each source's citation once, in "Data credits" at the end. The panel's "Citation and technical details" (citation, zone ID, method and dataset version) is left out of the report, to keep it readable. A change to the evidence panel also changes the report, so check both.

The report opens with a header (the place, the export date, the number of layers, and the notice in a box with a dark left edge) and a summary table, one row per layer, before the numbered sections: Map (the legend in two columns), Evidence by layer (one bordered block per layer) and Data credits. Its vertical spacing uses margins (`space-y-*`), not flex gaps, and it pads itself at the sides in print, so it keeps its spacing in every browser and with no print margins. The page footer gives "Page n of m" (#151).

## Motion

Short and quiet. Nothing moves for long, and nothing moves at all for people who ask for reduced motion (`prefers-reduced-motion`).

| What | How |
|---|---|
| A section, a layer's details or a legend opens | Fades in and slides 4 px down, 180 ms (`.reveal`) |
| A chevron | Turns as its section opens or closes, 200 ms |
| New evidence in the panel | Fades in, 200 ms (`.fade-in`) |
| A layer row switched on or hovered | Background and shadow change, 200 ms |
| The sources dialog | Overlay fades and the dialog grows from 97 %, 180 ms |
| The map hint appears | Fades in and slides 4 px down, 180 ms |
| Other layers at a zone's place are loading | Grey placeholder rows shaped like the list, pulsing (`animate-pulse`); still under reduced motion |
| A button is pressed | Scales to 98.5 % while held, 90 ms, back in 150 ms (`scale`, not `transform`) |

The keyframes are in `web/src/index.css`. They animate the separate `translate` and `scale` properties, so they never fight a component's own `transform`.

## States that must never disappear

A design change keeps every one of these (PRD 8 and 10.3):

- The initial, loading, observed, not observed, no coverage, not assessed and error states of the evidence panel.
- The sample data banner and the dashed purple frame on the map.
- Layer loading and layer failure.
- No layers, and the API being unreachable.
- Sign-in, create account and the Google invite step, with sign-in on.
- The narrow layout below 900 px.
- On the pages: loading, the summary's error with "Try again", Not assessed for a module without a layer, and the sample banner.
- The disclaimer on screen at every size, and the map's credits never covered by a card. Below 900 px "© OpenStreetMap" is always on screen and the rest of the credits open from the "i" button (D-21).
- Keyboard use with a visible focus ring on every control. The map clips everything outside its canvas, so the map draws its ring just inside its edge (#40).
