# Global Flood Database (MODIS, 2000-2018)

| Field | Value |
|---|---|
| Card id | `global-flood-database` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `not-usable` |
| Provider | Cloud to Street (C2S) with the Dartmouth Flood Observatory (DFO). Paper: Tellman et al. 2021, Nature, doi:10.1038/s41586-021-03695-w |
| Product and version | Global Flood Database v1, Earth Engine collection `GLOBAL_FLOOD_DB/MODIS_EVENTS/V1`, 913 events |
| Covers Galați County | not confirmed. The collection can be filtered by country, date or DFO event ID, but listing the images needs an Earth Engine session (an account), which I did not use. The only DFO event polygon that contains Galați after 2014 is DFO ID 4408 (9-16 Oct 2016, see `dfo-flood-archive`). Whether it is one of the 913 mapped events: not confirmed |
| Access | Earth Engine catalogue page https://developers.google.com/earth-engine/datasets/catalog/GLOBAL_FLOOD_DB_MODIS_EVENTS_V1 (public). Data via Earth Engine (needs an Earth Engine account). Viewer https://global-flood-database.cloudtostreet.ai/ (JavaScript app, not readable by curl; its download terms were not read) |
| Format and CRS | Earth Engine ImageCollection, one image per event, bands `flooded`, `duration`, `clear_views`, `clear_perc`, `jrc_perm_water`. Catalogue lists 30 m pixel size |
| Resolution or scale | MODIS classification at 250 m ("Each pixel was classified as water or non-water at 250-meter resolution"), catalogued at 30 m |
| Time | 2000-02-17 to 2018-12-10. No updates after 2018. Only 2014-10 to 2018-12 overlaps the Land Check window |
| Size for the county | not measured |
| Licence | Creative Commons Attribution Non Commercial 4.0 International (CC BY-NC 4.0) |
| Commercial-facing use | not allowed (NC) |
| Derived data in a public repo | unclear for non-commercial publication, but the app faces commercial users, so not usable |
| Attribution text | "Tellman, B., J.A. Sullivan, C. Kuhn, A.J. Kettner, C.S. Doyle, G.R. Brakenridge, T. Erickson, D.A. Slayback. (Accepted.) Satellites observe increasing proportion of population exposed to floods. Nature. doi:10.1038/s41586-021-03695-w" (the catalogue's citation, verbatim) |

## What it would add to Land Check

- Nothing, unless the licence changes. It would be a 250 m MODIS flood-extent history for events up to 2018 (hazard: flood history), a grid layer on `galati-utm35n-200m-v1` if used, detection not measurement. At 250 m with 3-day composites it is coarser than the 200 m grid and than Sentinel-1.
- Must NOT be read as: a map of damage or of every flood. It only has events that passed quality control (913 of the DFO list).

## Licence quotes

> "This work is licensed under the Creative Commons Attribution Non Commercial 4.0 International license." (Earth Engine catalogue, Terms of Use, https://developers.google.com/earth-engine/datasets/catalog/GLOBAL_FLOOD_DB_MODIS_EVENTS_V1)

## Unknowns

- Which events cover Galați: needs an Earth Engine query (an account) or the viewer. The project already has an Earth Engine account used for Sentinel-1 (PRD C5, non-commercial), but the NC licence makes this moot for publishing.
- Whether the project site gives different terms: not read (JavaScript app).
- If someone wants the data anyway, the contact is Cloud to Street / the paper authors. Not pursued.

## Evidence

- https://developers.google.com/earth-engine/datasets/catalog/GLOBAL_FLOOD_DB_MODIS_EVENTS_V1: availability 2000-02-17 to 2018-12-10, 913 events, 250 m classification, bands, CC BY-NC 4.0 terms, citation (read 2026-12-24).
- https://global-flood-database.cloudtostreet.ai/: page is a JavaScript shell with only the title (read 2026-12-24).
