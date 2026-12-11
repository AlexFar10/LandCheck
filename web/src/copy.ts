// Required product disclaimer, verbatim from PRD Section 8.3.
export const DISCLAIMER =
  'This is a hazard screening result. It is not an engineering survey, legal determination or underwriting decision.'

// Legend line for the dashed coverage boundary. Wording from PRD Section 10.3, "No coverage".
export const COVERAGE_LEGEND =
  'Coverage boundary. Outside it there is no data. This does not mean the area is safe.'

  
// Address search (issue #70). No message may suggest that a place is safe (PRD 8.3, 10.3).
export const SEARCH_MESSAGES = {
  searching: 'Searching...',
  found: (label: string) => `Showing the area around ${label}.`,
  outside: (label: string) =>
    `${label} is outside the areas where Land Check has data. This does not mean the area is safe.`,
  notFound:
    'No place was found for this address. Check the spelling or add the town. This says nothing about the area.',
  unavailable:
    'Address search is not available right now. You can still find the place on the map.',
  tooMany: 'Too many searches in a short time. Wait a moment and try again.',
  tooShort: 'Type at least 3 characters.',
  tooLong: 'Type at most 200 characters.',
  shortLink:
    'Short Google Maps links cannot be read here. Open the link, then copy the full link from the address bar, or the coordinates of the pin.',
  layersLoading: 'The map is still loading, so Land Check cannot yet say whether it has data here. Try again in a moment.',
  noPlace:
    'No coordinates were found in this link. Paste a Google Maps link to a pin, coordinates such as 45.61, 27.80, or an address.',
  // Privacy requirement (PRD Section 13) and the provider credit (D-14).
  privacy:
    'The address you type is sent to OpenCage (data © OpenStreetMap contributors) to find it on the map. Land Check does not log or store it. A pasted Google Maps link, or coordinates such as 45.61, 27.80 or 45°36′N 27°48′E, are read in your browser: only the point is used, as with a click on the map.',
}

// Under the layers listed for a place, whenever one of them has an empty status (#130 review). It
// names every empty status word, a modelled zone's "Outside modelled zone" included (#161).
export const EMPTY_STATUS_NOTE =
  'Not observed, Outside modelled zone, No data and Not assessed do not mean the area is safe.'

// Shown above the evidence of a clicked or searched point (PRD 21, issue #70).
export const AREA_NOTE =
  'This describes the area around the point. It is not a finding about one property.'
/** The copy-link button's confirmations (CopyLink.tsx). */
export const COPY_LINK = {
  done: 'Link copied',
  doneDetail:
    'It opens this place and these layers. Colleagues sign in with their own account; the link carries nothing about yours.',
  failed: 'Could not copy the link',
  failedDetail: 'Copy it from the address bar instead.',
}

/** The menu column (AppMenu.tsx, #145). */
export const MENU_COPY = {
  subtitle: 'Hazard screening',
  checkPlace: 'Check a place',
  map: 'Map',
  overview: 'Overview',
  sections: 'Sections',
  flood: 'Flood',
  ground: 'Ground stability',
  vegetation: 'Summer vegetation',
  sources: 'Sources and method',
  recent: 'Recent places',
  clearRecent: 'Clear',
  noRecent: 'Places you check appear here. They are kept in this browser only.',
  pilotLabel: 'Pilot area',
  pilotName: 'Pechea, Galați County',
  pilotNote: 'Screening only',
  menu: 'Menu',
} as const

/** Shown wherever the API serves the sample fixture (rule 6). */
export const SAMPLE_BANNER =
  'SAMPLE DATA: the API is serving an invented fixture. Nothing shown is a real result.'
