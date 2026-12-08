# Land Check: brag plan

**Format:** landscape 1920×1080, 30 fps, **60 s** (asked for by Raul: a 1-minute demo for the ROSPIN presentation and as an offline fallback). **Tone:** `polished`, because the product is for insurance analysts and is not a joke.

## Rubric

| Question | Answer |
|---|---|
| What is it? | A map-first hazard screening tool: click a place, see the documented hazards with their source, date, meaning and limitations |
| Who is it for? | Insurance analysts deciding what to inspect |
| What sets it apart? | It never calls an empty map "safe". It keeps "observed", "not observed" and "no data" apart, and every value shows its source, date and method |
| Most impressive claim | One click gives the evidence: what was seen, when, by which source. And our own Sentinel-1 flood maps, drawn from 10 m pixels |
| Visual hook | The line "A blank map is not a safe map." on dark slate |
| Real UI shown | The deployed app (v4), captured at 2× and signed in, with the account swapped for `analyst@insurer.example` |
| Tone | Polished: long holds, soft fades, calm music |
| Share caption | See `share-copy.txt` |

**Data rules followed:**
- Every number on screen comes from the app: "Flooding observed on 2024-09-15", 11.75 %, 70.5 %, −5.7 mm/year, 0.221 NDVI.
- No "safe", no risk score.
- Our own layers carry their caveats: thresholds not validated, no reference map for 2016.
- The server address, the real account and personal data never appear.

## Visual identity

- **Fonts and colours:** the app's own. IBM Plex Sans and Plex Mono; slate `#0f172a` primary; white; muted `#475569`; orange `#c2410c` only for "Land Check analysis". Never green.
- **Captions:** a dark slate card at the bottom left, white Plex Sans 600, with a slate-300 line under it.

## Storyboard (96 BPM, bar = 2.5 s; cuts and clicks on beats)

| # | Time | Scene | On screen | Caption |
|---|---|---|---|---|
| 1 Hook | 0.0–5.0 | Dark slate | "A blank map is not a safe map." then "It might just be a place nobody looked." | — |
| 2 Reveal | 5.0–10.0 | White title, then the app | "Land Check", "Map-first hazard screening for insurance analysts", "Pilot · Pechea, Galați County". At 7.5 the real home screen settles in | "Copernicus EMS flood maps of the September 2024 floods" |
| 3 Evidence | 10.0–17.5 | Home → click a flood area (11.25) → push in on the evidence panel | "Flooding observed on 2024-09-15", source, limitations | "One click: what was seen, when, and by which source." |
| 4 The rule | 17.5–27.5 | Click inside coverage (18.75) → panel; click outside (23.75) → panel | "No flooding mapped in this acquisition. This does not mean the area is safe." / "No data for this area…" | "Nothing mapped is not the same as safe." / "No data is never low risk." |
| 5a Our Sentinel-1 map | 27.5–32.5 | Pechea village, raster layer, click a water patch (28.75) | Observed 11.75 % | "Our own Sentinel-1 flood map, drawn from 10 m pixels" / "Land Check analysis · thresholds not yet validated" |
| 5b 2016 | 32.5–37.5 | October 2016 layer, clicked (33.125) | Observed 70.5 % | "The October 2016 flood, from the Sentinel-1 archive" / "No reference map exists for this event" |
| 5c Vegetation | 37.5–42.5 | Summer vegetation 2024 over the pilot zone | 0.221 NDVI | "Summer vegetation from Sentinel-2, 2018 to 2025" / "One layer per summer" |
| 6a Search | 42.5–47.5 | Typing "Micro 14, Galați" (42.8–44.6), click Search (45.0) → Galați ground cells | "Area around 800245 Galați", ground "Observed" | "Search an address. Ground movement from EGMS, 2020–2025." |
| 6b PDF | 47.5–55.0 | Click Export PDF (48.125) → the report slides up and scrolls to the evidence | "−5.7 mm/year", limitations | "Export the evidence as a PDF report" |
| 7 Outro | 55.0–60.0 | Dark slate | "Land Check", "Every value traced to its source, date and method.", "Copernicus EMS · EGMS · Sentinel-1 · Sentinel-2", "Screening only. Not an underwriting decision." | — |

Scene durations: 5 + 5 + 7.5 + 10 + 5 + 5 + 5 + 5 + 7.5 + 5 = **60 s**.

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
