# Land Check design rules

How the web app looks and moves, and what a change may and may not do. PRD Section 10.5 records the decisions. Section 10.4 holds the accessibility rules, and Section 10.3 the wording of each state. This file is the working guide for anyone changing `web/`.

## The main rule: keep the shadcn design

Raul designed the app on December 2 (D-15), on shadcn/ui components with Tailwind CSS and Radix UI. The prototype is in [`design/`](design/README.md).

- **Keep the shadcn components and their style.** Use the components in `web/src/components/ui/` (Button, Badge, Checkbox, Collapsible, Dialog, Alert, Separator, Input, Label, Tabs). Do not replace them with hand-made elements, and do not restyle them into another look.
- **The content of the panels may change.** What a panel shows, in what order, and what opens on click can change, as long as every state and rule below stays.
- **No new visual language.** Do not add other page backgrounds, card shadows, colour themes or fonts. New colours need a reason and a PRD 10.5 update.

## Layout

- A 56 px header with the app name and pilot, the address-search slot (#70) and, with sign-in on, the account and "Sign out".
- Three columns: the layers sidebar (320 px), the map, and the evidence panel (360 px).
- **Below 900 px** the map fills the screen and the panels sit in a bottom sheet (`sheet.ts`, `SheetHandle.tsx`). The sheet has three heights: peek (only its handle and the Evidence/Layers switch), half (42 % of the screen) and full (all but the top 7 rem). Tap the handle to go peek → half → full → peek, or drag it up and down. The handle says what a tap does ("Open the panel", "Enlarge the panel", "Show the map") and has `aria-expanded`. The switch is two buttons with `aria-pressed`. Selecting a place switches to Evidence and opens a peeking sheet to half. The sheet never covers the map's credits.
- **Compare** (`CompareMap.tsx`, `compare.ts`), at the top of the layers sidebar, appears when two layers share a hazard. It shows two layers on one view, split by a divider (drag it, or use the arrow keys, Shift for bigger steps, Home and End). Each side has a picker for any layer, with its source tag and its legend, and the other side's layer cannot be picked. The two maps move together. The credits of the basemap and both layers sit once under the map, and the zoom buttons sit once at the top right, so the divider never cuts them. The layers are only shown side by side: nothing is merged, scored or subtracted. While comparing, the evidence panel and the PDF use the two compared layers, and "Show on map" on a row leaves the comparison. The link keeps the pair (`compare=left,right`).
- The address remembers the view after `#`: the selected place (and zone), and the layers when they differ from the defaults (`viewLink.ts`). A reload or a shared link opens the same view. The fragment never reaches the server, and a searched address's text is never stored, only its point (#70).
- Esc clears the selection, except in the search box or a dialog. Over the map, the cursor is a pointer on a zone and a crosshair elsewhere, because any place can be clicked.
- Until a place is selected, a small white hint on the map (top left, like the map controls) says to click a place or search an address.
- A gear button in the header opens **Settings** (a popover, `Settings.tsx`): the switch "Show the guide every 2 weeks" and an "Open the guide now" button. The setting is kept in this browser only (`localStorage`), never on the server.
- **The guide** (`Tour.tsx`, `tourSteps.ts`) is eight steps, each labelled "Step N of 8", that point at the part of the screen they describe with a ring. It opens by itself on the first visit and again 14 days after it was last shown, unless the setting is off. Back, Next, Skip and Done move through it. Esc closes it and keeps the selected place.
- A footer with the screening disclaimer and a small "Sources" button that opens the sources and method dialog (FR-22).
- No API, version or dataset status line in the header. Versions belong to the evidence they describe: each layer's details and each zone's technical details show its method and dataset version (traceability rule).

## Type

- **IBM Plex Sans** for text and **IBM Plex Mono** for dates, IDs and versions. Both ship with the app (`@fontsource`), so the app makes no font requests at runtime.
- Sizes stay small and quiet: 15 px for panel titles, 13 to 13.5 px for body text, 11 to 12.5 px for labels and details.
- Section labels are 11 to 11.5 px, semibold, uppercase, with wide letter spacing, in the muted colour (for example "FLOOD" or "LAND USE").

## Colour

The tokens are CSS variables in `web/src/index.css`. The map colours are in `web/src/legendStyle.ts`, because MapLibre needs them as values.

- Slate neutrals: white panels, `--subtle` (#f8fafc) for the layers sidebar and the citation box, and `--muted` (#f1f5f9) for hover.
- Dark primary (#0f172a) for the filled "Observed" badge, checked checkboxes and focus rings.
- Purple (#9333ea) only for sample data, and orange (#c2410c) only for Land Check analysis layers.
- The ANAR flood-hazard zone is drawn in flood blue (#1d4ed8) with a diagonal hatch and an outline, so it reads as flood but differs from the solid fills of observed floods. Never purple (that reads as sample data) and never green.
- The map colours are listed in PRD 10.5.
- **Never green.** Green reads as "safe" (PRD 10.4). `designTokens.test.ts` fails on any green token.
- Text and legend colours meet WCAG AA contrast.

## Badges

- **Coverage status:** Observed is filled dark, Not observed and No data are outlined, and Not assessed is dashed. Each has an icon and a text label, so none relies on colour (`StatusBadge`).
- **Source tag:** "CEMS reference" and "ANAR reference" are outlined, "Land Check analysis" is orange, and "Sample" is purple (`SourceTag`). Official ANAR data is never tagged as our own analysis.
- Sample data is always labelled. A badge never says "safe" or "low risk".

## Layers sidebar

It is styled like a quiet sidebar menu:

- **Sections.** Each module (Flood, Ground stability, Land use) has an uppercase label with a chevron, and a count on the right ("1 of 4 on" while layers are on).
  - Folding hides only the layers that are off. A layer on the map keeps its row and legend, so the map's colours stay explained (FR-04).
  - A module without a layer shows its label and a dashed "Not assessed" badge.
- **Rows.** Each layer row shows only its checkbox, title and source tag, plus a chevron button that opens its details.
  - A switched-on layer's row turns white with a thin ring and a small shadow.
  - A switched-off row is transparent and turns muted on hover.
- **Legend in the row.** A switched-on layer shows its legend (swatch and label for each colour, FR-04) in its row. The coverage-boundary line is explained once, under the sections, while any layer is on. There is no separate legend box on the map.
- **Details.** Date, sensor, source link, meaning, limitations, and method with the dataset version. They are closed by default.
- **Year series.** Layers that are one product in different years (titles ending in ", 2018" and so on, same hazard type) share one card: the title without the year, and a four-column year picker of small buttons. The picked year is filled dark while the series is on, and outlined with a dark border while it is off. One year is on the map at a time. The legend and details are the picked year's (`series.ts`).
- Loading and failure messages show in the row of the layer they concern.

## Evidence panel

- **One title.** The module label, then the layer title, then the status and source badges, then the summary sentence from PRD 10.3.
- **Each fact said once.** An observed zone's sentence already gives its date, so the details list does not repeat it. A not-observed zone lists the date.
- **Visible:** classification, measurement ("Not available" for null, never 0), sensor, source, what it means, and limitations.
- **One click away:** "Citation and technical details" holds the citation with its copy button, the zone ID, and the method and dataset version.
- **Before a selection:** the prompt, then three numbered steps (switch on layers, click a place or search, read and export), then "How to read the evidence".
- **A clicked place without a zone:** one card per visible layer, with its status badge and sentence. Its date, source and method sit behind "Details". Under them, "Not on the map:" and one short row per switched-off layer (a series counts once, with its picked year): its title, its status badge and an eye button that shows it on the map. A module with no layer gets a dashed "Not assessed" card.
- **A clicked zone:** its evidence, then "Other layers at this place", the same module list for the clicked point without the zone's own layer.
- **Export PDF.** An outline button in the panel's header, shown while a place's evidence is loaded and a layer is on. A dialog says the PDF is being prepared, or that it failed.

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
- Keyboard use with a visible focus ring on every control.
