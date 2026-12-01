# Demo walkthrough

The script for the ROSPIN demo on December 11, 2026 (LC-26, issue #54). It follows the times in PRD Section 21. The text is about 240 words, or 2 minutes of speech, so the 5-minute slot leaves room for clicks, pauses and a question. The real time comes from the rehearsals. One person speaks and one drives the mouse.

**It needs #49, #57, #58 and #59.** Grid cells, address search, PDF export, ground stability and land use are not in the app yet, so the script does not show them. If they arrive before the freeze, add them at step 8.

## Before you start

- [ ] Open the demo address in a browser window, full screen, zoom 100 %. The address is shared privately, never in this repository.
- [ ] The left panel says `dataset pilot-pechea v1`, and there is **no purple SAMPLE DATA banner**.
- [ ] Only "Flood extent, delineation (15 Sep 2024)" is switched on.
- [ ] Click a blue area once, then **Clear selection**. The panel says "Select a mapped area to see its evidence."
- [ ] The Copernicus EMSR758 page is open in a second tab.
- [ ] The fallback is open in a third tab (issue #56).

Reload the page to return to this state.

## Script

| # | Time | Do | Everyone sees | Say |
|---|---|---|---|---|
| 1 | 0:00 | Nothing | The map of Pechea | "This is Land Check. An insurance analyst needs to know which documented hazards may matter at a place, before deciding what to inspect. Today we look at Pechea, in Galați County." |
| 2 | 0:30 | Trace the dashed line with the mouse | The coverage boundary | "In September 2024, Copernicus mapped a flood here. The dashed line shows where the satellite looked. Inside it we have information. Outside it we have none, and the app never mixes those two up." |
| 3 | 1:00 | Point to the layer card, then to the credit at the bottom of the map | Date, sensor, source, credit | "The blue areas are the flood extent of 15 September 2024, published by Copernicus Emergency Management Service. There are 131 mapped areas. The shapes are theirs, and we only repair invalid geometry. The credit stays on the map." |
| 4 | 1:40 | Click the large blue area at the bottom, next to Vameș | "Flooding observed on 2024-09-15." | "One click gives the evidence: what was seen, when, by which source, and with which method and dataset version. Where the source gives no value, it says Not available. We never fill in a zero." |
| 5 | 2:30 | Click the source link, then come back to the first tab | The EMSR758 page | "Every value can be traced. This is the original Copernicus page." |
| 6 | 3:00 | Click the field between Costache Negri and Pechea, away from the blue | "No flooding mapped in this acquisition. This does not mean the area is safe." | "Here the satellite looked and nothing was mapped. That is one image at one moment. It does not mean this place is safe, and the app says so." |
| 7 | 3:30 | Click east of the dashed line, right of Lupele | "No data for this area. This does not mean the area is safe." | "And this place is outside the source's coverage. No data is not the same as no flood. Ground stability and land use say Not assessed, because we do not show what we have not checked." |
| 8 | 4:00 | Click **Methodology and sources** | Sources, limits and citations | "The method, the limits and the citation of every layer are one click away." |
| 9 | 4:30 | Close it with Escape. Point to the line at the bottom | The disclaimer | "Land Check speeds up screening and shows its evidence. It does not replace an inspection or an underwriting decision. Thank you." |

## If something goes wrong

| Problem | Do |
|---|---|
| The background map is blank | Keep going. Zones, clicks and evidence still work |
| "Evidence could not be loaded. Try again." | Click **Try again** once. Then say "this is how the app shows an error" and go to the fallback |
| The wrong area is selected | Click **Clear selection** and continue |
| The source page does not open | Use the tab that is already open, or skip step 5 |
| The purple SAMPLE DATA banner appears | Stop and use the fallback. Never present sample data as a result |
| The site does not open | Local app, then the recording or screenshots (#56) |

## Numbers you may say

| Number | Where it comes from |
|---|---|
| 15 September 2024, sensor PAZ, 131 mapped areas | Layer card in the app |
| 14 September 2024, Sentinel-1, 108 areas | Layer card in the app |
| 17 September 2024, COSMO-SkyMed Second Generation, 237 areas | Layer card in the app |
| 866.7 ha for the 15 September layer | PRD Section 7.2. Not shown in the app, so say it only if asked |

Do not say that the flood grew or shrank between the dates. The three layers use different sensors and resolutions. Do not use any other number.

## Likely questions

| Question | Answer |
|---|---|
| Is this a risk score? | No. We show documented evidence and do not calculate a risk class, score or probability. |
| So an empty area is safe? | No. It means that one image did not show flooding there. |
| How accurate is it? | These are Copernicus rapid-mapping results. Radar can miss shallow water, water under vegetation and water between buildings. We list the limits next to every result. |
| Does it cover the whole county? | Not yet. The flood layer covers the Pechea area inside the dashed line. |
| Can it decide on a policy? | No. It is a screening tool, not an engineering survey, legal determination or underwriting decision. |
| Is the data free to use? | The sources allow reuse with credit, and we found no non-commercial clause in their terms (PRD D-03). |

## Rehearsals

Two people must rehearse it aloud with a timer. Fill in real times only.

| Date | Speaker | Driver | Time | Notes |
|---|---|---|---|---|
| | | | | |
| | | | | |
