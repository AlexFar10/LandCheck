/** The guided manual's steps (#137). Each step points at the element with
 * `data-tour="<target>"`, or at nothing. Labels in quotes are the UI's own. No step may suggest
 * that an area is safe (PRD 8.3, 10.3). */
export interface TourStep {
  /** The `data-tour` value of the element the step points at. Null for a centred card. */
  target: string | null
  /** The panel that holds the target: below 900 px the sheet shows it, and on a wide screen the
   * layers card unfolds for it. */
  panel?: 'layers' | 'evidence'
  title: string
  body: string
}

export const TOUR_STEPS: TourStep[] = [
  {
    target: null,
    title: 'What Land Check is',
    body:
      'Land Check shows what documented sources recorded about hazards in the Pechea pilot area, Galați County. It is a screening tool, not a survey or an underwriting decision.',
  },
  {
    target: 'layers',
    panel: 'layers',
    title: 'Switch on layers',
    body:
      'Each layer is one source, such as a flood map for one date. Tick a layer in Layers to draw it on the map.',
  },
  {
    target: 'map',
    title: 'Pick a place',
    body:
      'Click any place on the map, or type an address or paste a Google Maps link in the search box on the map. Press / to jump to the search.',
  },
  {
    // The evidence column starts closed on a wide screen (#153), so this step shows where it is.
    // Below 900 px the button is hidden and the card sits in the middle, so the text names the
    // phone's tab too.
    target: 'evidence-toggle',
    panel: 'evidence',
    title: 'Open and hide the evidence',
    body:
      'Evidence opens when you pick a place, and stays closed until then so the map has room. On a computer, the Evidence button next to Layers hides it and opens it again, and the place stays selected. On a phone, Evidence is a tab under the map.',
  },
  {
    target: 'evidence',
    panel: 'evidence',
    title: 'Read the evidence',
    body:
      'Evidence shows what each source recorded there: Observed, Not observed, No data or Not assessed. A modelled zone, such as the 1% flood-hazard zone, reads In modelled zone or Outside modelled zone instead. Not observed, Outside modelled zone and No data never mean the area is safe.',
  },
  {
    target: 'evidence-actions',
    panel: 'evidence',
    title: 'Share a place',
    body:
      'With a place selected, Copy link at the bottom of Evidence copies a link for a colleague, and Export PDF makes a report to save or print. Recent places in the menu takes you back to the places you checked.',
  },
  {
    target: 'compare',
    panel: 'layers',
    title: 'Compare two layers',
    body:
      'Compare, at the top of Layers, shows two layers side by side, with a divider you can drag. It starts with two layers of the same hazard, and the picker on each side can swap in any other layer.',
  },
  {
    target: 'limits',
    title: 'Know the limits',
    body:
      'The note under Evidence says what a result is not. Sources and method, in the menu, lists each dataset with its date, method and limitations.',
  },
  {
    target: 'settings',
    title: 'Open this guide again',
    body: 'Settings, the gear button, opens this guide again or stops it from opening every 2 weeks.',
  },
]

/** "Step 2 of 9". */
export const stepLabel = (index: number, total: number) => `Step ${index + 1} of ${total}`

/** The Settings popover (Settings.tsx). */
export const SETTINGS_COPY = {
  title: 'Settings',
  remind: 'Show the guide every 2 weeks',
  openNow: 'Open the guide now',
  kept: 'These settings are kept in this browser only.',
  notKept:
    'This browser does not let Land Check save settings, so the guide may open on every visit.',
}
