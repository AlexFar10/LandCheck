# European Landslide Susceptibility Map v2 (ELSUS v2)

| Field | Value |
|---|---|
| Card id | `elsus-v2` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `needs-permission` |
| Provider | JRC European Soil Data Centre (ESDAC); produced by BGR, CNR-IRPI, CNRS-EOST and JRC |
| Product and version | ELSUS v2 (Wilde et al. 2018, Journal of Maps 14(2), 97-104, doi 10.1080/17445647.2018.1432511) |
| Covers Galați County | partly confirmed: pan-European map, so Romania is expected to be covered, but not confirmed. ESDAC was down on 2026-12-24 and no tile list or extent could be read |
| Access | Dataset page `https://esdac.jrc.ec.europa.eu/content/european-landslide-susceptibility-map-elsus-v2` (also node 34380). Search excerpts say "Registration is requested: Yes" (a request form). Not opened: ESDAC redirected every page to a "temporarily unavailable until 4 January" notice |
| Format and CRS | Search excerpts mention an Esri ASCII Grid and a GeoTIFF export, in a bundle `ELSUS_v2_six_datasets.zip` of about 80 MB. Not confirmed on the live page. CRS not confirmed |
| Resolution or scale | 200 m grid (excerpt from the ESDAC node 67026 summary). Five classes: very low, low, moderate, high, very high (excerpt from node 34380). "to be viewed at scales up to 1:200,000" |
| Time | Published 2018. Update cycle not confirmed |
| Size for the county | not measured (no download without the form) |
| Licence | Not confirmed. No licence name found. Per-user ESDAC download agreements (seen only in search excerpts) say use is allowed "for any purpose, including commercial gain" but "under NO CIRCUMSTANCES are these data passed to third parties" |
| Commercial-facing use | unclear. The excerpt of the download agreement allows commercial gain; the ESDAC data page excerpt says the data "were produced for research and development purposes". Not read first-hand |
| Derived data in a public repo | unclear, probably not allowed: the agreement excerpt bars passing the data to third parties, and a public repo does that |
| Attribution text | Not confirmed. Excerpts say to cite Wilde et al. 2018 and to acknowledge ESDAC |

## What it would add to Land Check

- Hazard: regional landslide susceptibility for the Covurlui Plateau and the Danube cliff area.
- Layer kind: grid layer on `galati-utm35n-200m-v1` (the source is also 200 m, so a resample is needed, not an aggregation); a modelled measurement, not a detection.
- `classification` would be the 5 classes; `measurement` none; `unit` none.
- It must NOT be read as a local assessment. ESDAC itself says it should not be used to deduce local information. A low class is not "safe".

## Licence quotes

> Not quoted first-hand. Unverified excerpts (via a search tool, not the page): "under NO CIRCUMSTANCES are these data passed to third parties"; "for any purpose, including commercial gain"; "Registration is requested: Yes".

## Unknowns

- The actual ESDAC terms for ELSUS v2, and whether a public repository counts as passing data to third parties. Ask ESDAC after the site returns on 4 January (contact address not confirmed).
- Whether the registration form can be filled by a company, and what it asks.
- Exact file formats, CRS and extent.

## Evidence

- `https://esdac.jrc.ec.europa.eu/...` (all paths): HTTP 302 to a JRC page saying "This service is temporarily unavailable until 4 January" (read 2026-12-24).
- Search excerpts of ESDAC nodes 34380 and 67026 and of the IRPI copy of the paper: resolution, classes, registration, scale warning (not opened first-hand).
