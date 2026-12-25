# NASA FIRMS active fire archive (MODIS, VIIRS)

| Field | Value |
|---|---|
| Card id | `nasa-firms` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `usable-with-conditions` |
| Provider | NASA, Fire Information for Resource Management System (FIRMS), run with LANCE and ESDIS |
| Product and version | Active fire detections. Archive: MODIS Collection 6.1 (from 1 Nov 2000), VIIRS S-NPP 375 m (20 Jan 2012 to 2 Nov 2026), VIIRS NOAA-20 375 m (1 Apr 2018 to present), VIIRS NOAA-21 375 m (1 Mar 2023 to present), Landsat 30 m (from 20 Jun 2022). Burned-area products are separate (from the UMD server) |
| Covers Galați County | yes in principle (global product, FIRMS covers all Earth), but no Galați or Romania extract was run. The fetched page gives no bbox. Coverage of the envelope: confirm with a county-window extract |
| Access | Download page: https://firms.modaps.eosdis.nasa.gov/download/ . Archive (older than 7 days) can be ordered as shapefile, CSV or JSON. Login: needs Earthdata Login, or an emailed code ("Enter CODE emailed to:"). Delivery is by email with download instructions. A "yearly summary by country" CSV exists at `/country/`. The area API and its MAP_KEY requirement were not verified |
| Format and CRS | CSV, shapefile, JSON (archive). Point detections, WGS84 implied (lat/lon columns) |
| Resolution or scale | MODIS about 1 km. VIIRS 375 m. Landsat 30 m |
| Time | Archive from 2000 (MODIS) and 2012 (VIIRS) to present, with about a 5-month lag for the standard science-quality products. Near-real-time data is replaced by the standard product |
| Size for the county | not measured (order-based) |
| Licence | NASA general data policy: "data provided from a NASA-led mission are licensed as Creative Commons Zero (CC0). While there are no restrictions on the use of these data, data users are very strongly urged to cite the data used in their work products." Non-NASA data on the same platform: "subject to the license arrangements of the sponsoring organization." Whether VIIRS NOAA-20 and NOAA-21 detections fall under the NOAA licence was not confirmed |
| Commercial-facing use | allowed (CC0 for NASA-mission data), with the citation strongly encouraged. Use for "tactical decision-making" is not advised by FIRMS |
| Derived data in a public repo | allowed for NASA-mission data (CC0). Add the FIRMS acknowledgement when passing data to a third party |
| Attribution text | "We acknowledge the use of data and/or imagery from NASA's Fire Information for Resource Management System (FIRMS)" (FIRMS suggested wording, via search snippet). FIRMS also asks to acknowledge LANCE and ESDIS when passing data on |

## What it would add to Land Check

- Hazard: wildfire and vegetation-fire activity (detections, not burn scars).
- Layer kind: a grid layer on `galati-utm35n-200m-v1` (count of detections per cell per period), or the detections kept as points. Detection layer. Measurement is the count, so `unit` a count.
- Zone fields: `classification` null; `measurement` detection count; `unit` must be added to LAYER_FORMAT (no count unit listed in Section 3); `observation_date` the detection date.
- Must NOT be read as: "no detection" is `not_observed` only where the sensor overpass covered the cell. Clouds, overpass gaps and the 375 m or 1 km footprint mean a clear cell is not a safe cell (AGENTS.md rule 1). Detections are not burn scars and not fire risk.

## Licence quotes

> "data provided from a NASA-led mission are licensed as Creative Commons Zero (CC0). While there are no restrictions on the use of these data, data users are very strongly urged to cite the data used in their work products." (NASA Earthdata data use policy, read 2026-12-24 via search snippet; the page itself returned 403 on direct fetch)

> "Non-NASA data available through the ESDIS project is subject to the license arrangements of the sponsoring organization." (same source)

## Unknowns

- Whether the area API (CSV for a bbox) needs a MAP_KEY, and its URL format. Not verified; the FIRMS API docs were not retrieved.
- Whether VIIRS NOAA-20 and NOAA-21 detections carry the NOAA licence rather than CC0. The team should check the NOAA/LANCE record.
- Whether the archive download can be run without an Earthdata account. The fetched page says login is required or an emailed code is used.
- County-level extract: run one for the county window and record the row count (not done here, to keep the scout within its limits).

## Evidence

- https://firms.modaps.eosdis.nasa.gov/download/ (read 2026-12-24): login options, formats, archive coverage dates, latency and no licence text.
- https://www.earthdata.nasa.gov/earth-observation-data/data-use-policy (search snippet, 2026-12-24): CC0 wording and sponsor clause. Direct fetch returned 403.
- Web search (2026-12-24): FIRMS attribution wording and LANCE/ESDIS acknowledgement.
