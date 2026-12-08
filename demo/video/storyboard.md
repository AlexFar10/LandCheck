# Land Check: brag plan

**Format:** landscape 1920×1080, 30 fps, **60 s** (asked for by Raul: a 1-minute demo for the ROSPIN presentation and as an offline fallback). **Tone:** `polished`, because the product is for insurance analysts and is not a joke.

## Rubric

| Question | Answer |
|---|---|
| What is it? | A map-first hazard screening tool: click a place, see the documented hazards with their source, date, meaning and limitations |
| Who is it for? | Insurance analysts deciding what to inspect |
| What sets it apart? | It never calls an empty map "safe". It keeps "observed", "not observed" and "no data" apart, and every value shows its source, date and method |
| Most impressive claim | One click gives every layer's answer for a place: what was seen, when, by which source, and which layers saw nothing. Two sources can be compared side by side |
| Visual hook | The line "A blank map is not a safe map." on dark slate |
| Real UI shown | The app from `dev` with #130, #134, #136, #139 and #140 merged, on dataset v4, captured at 2× and signed in, with the account swapped for `analyst@insurer.example` |
| Tone | Polished: long holds, soft fades, calm music |
| Share caption | See `share-copy.txt` |

**Data rules followed:**
- Every number on screen comes from the app at capture time. The first cut showed "Flooding observed on 2024-09-15", −5.7 mm/year (the cell the "Micro 14, Galați" search found) and 0.221 NDVI. The second cut pastes coordinates, so its Galați cell and value can differ: use what the new screenshots show.
- No "safe", no risk score.
- Our own layers carry their caveats: thresholds not validated.
- The server address, the real account and personal data never appear.

## Visual identity

- **Fonts and colours:** the app's own. IBM Plex Sans and Plex Mono; slate `#0f172a` primary; white; muted `#475569`; orange `#c2410c` only for "Land Check analysis". Never green.
- **Captions:** a dark slate card at the bottom left, white Plex Sans 600, with a slate-300 line under it.

## Storyboard, second cut (96 BPM, bar = 2.5 s; cuts and clicks on beats)

The second cut follows the screens from #130 to #140:
- one click lists every layer's answer for the place;
- switched-off layers fold into a tally;
- the year picker;
- side-by-side compare;
- Google Maps links in the search box;
- the copy-link button.

The Sentinel-1 2016 scene and the separate "no data" click from the first cut are dropped to make room. Both are still in git history.

| # | Time | Scene | On screen | Caption |
|---|---|---|---|---|
| 1 Hook | 0.0–5.0 | Dark slate | "A blank map is not a safe map." then "It might just be a place nobody looked." | — |
| 2 Reveal | 5.0–10.0 | White title, then the app | "Land Check", "Map-first hazard screening for insurance analysts", "Pilot · Pechea, Galați County". At 7.5 the real home screen settles in, with the map's eased flight to the pilot | "Copernicus EMS flood maps of the September 2024 floods" |
| 3 One click, every layer | 10.0–17.5 | Click a flood area (11.25) → push in on the evidence panel, then scroll to "Other layers at this place" and open the "more flood layers" tally (15.0) | "Flooding observed on 2024-09-15", source, then the other layers with their badges | "One click: what every source says about this place." |
| 4 The rule | 17.5–25.0 | Click a field inside the coverage with every layer off (18.75) → the tally of "Not observed" badges and the line under it | "Not observed, No data and Not assessed do not mean the area is safe." | "Nothing mapped is not the same as safe." |
| 5 Compare | 25.0–32.5 | Click "Compare" (25.625): the Copernicus delineation (15 Sep 2024) on the left, our Sentinel-1 map (14 Sep 2024) on the right. Drag the divider across the village (27.5–30.0) | Both layer names in the pickers, the credits line under the map | "Compare two sources side by side." / "Land Check analysis · thresholds not yet validated" |
| 6 Years | 32.5–37.5 | Summer vegetation on, click year 2018 then 2024 in the year picker (33.125, 34.375); the evidence row follows the year | The year buttons and the vegetation value of the clicked cell | "Summer vegetation from Sentinel-2, 2018 to 2025, one year at a time." |
| 7 Search | 37.5–45.0 | Paste a Google Maps link with coordinates in central Galați into the search box (38.125), press Enter (39.375) → the map flies to the Galați ground cells | "Area around 45.4359° N, 28.0343° E", ground "Observed" | "Search an address, or paste a Google Maps link. Ground movement from EGMS, 2020–2025." |
| 8 Share | 45.0–55.0 | Click the link button, "Copy link to this view" (45.625), and hold on the "Link copied" toast. Then Export PDF (48.125) → the report slides up and scrolls to the evidence | "Link copied", then the report with the cell's ground movement value and its limitations | "Send a colleague the exact view, or export the evidence as a PDF." |
| 9 Outro | 55.0–60.0 | Dark slate | "Land Check", "Every value traced to its source, date and method.", "Copernicus EMS · EGMS · Sentinel-1 · Sentinel-2", "Screening only. Not an underwriting decision." | — |

Scene durations: 5 + 5 + 7.5 + 7.5 + 7.5 + 5 + 7.5 + 10 + 5 = **60 s**.

**Before capturing:**
- The Google Maps link must contain only coordinates: no place name of a person, and no share or short link.
- The copy-link toast shows no server address. Crop the browser's address bar out of every shot, as before.
- `capture.js`, `capture-pechea.js` and `compose.html` still make the first cut. They need new shots and caption times for this table.

## Music

- **Track:** written for this video, 96 BPM in D major. Each bar plays one chord of D, Bm, G, A, six times over.
- **Arrangement:**
  - Bars 1–2: pad and a soft plucked arpeggio.
  - From bar 3 (the reveal): kick and bass come in.
  - From bar 5: quiet hats and a soft snare on beats 2 and 4.
  - Bars 23–24: the drums drop out and the last chord rings to a fade.
- **Effects** are on the same beat grid and in key:
  - a soft blip at each click;
  - a filtered whoosh before each scene change;
  - quiet ticks while typing;
  - a paper slide for the report.
