# CEMS Global Flood Monitoring (GFM), observed flood extent

> **Result of the county build (2026-12-24).** The two event maps are served: `flood_gfm_event_20161014` and `flood_gfm_event_20240914`. On 14 September 2024, the archive found 80.9% of the area in the Copernicus EMS first estimate, and 99.0% of its flooded cells there touch an EMS polygon.
>
> **The flood-dates layer (2015 to 2026) is built but must not be served.** It marks 40,318 of 49,105 cells as flooded on at least one date, and 15,703 on ten or more. 95% of those frequent cells are cropland, and the top cells are pond edges and fields. Radar takes smooth, wet or bare fields for water, so the counts say more about soil than about floods. Do not add it without a method that is checked against known floods.

| Field | Value |
|---|---|
| Card id | `cems-gfm` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable-with-conditions` (attribution; it is a per-image automatic extent, not a list of flood events) |
| Provider | European Commission JRC, CEMS; processed and hosted by EODC (Sentinel-1 SAR, algorithms by DLR, LIST, TU Wien) |
| Product and version | GFM, product manual "version 4.0" (2025). Layers include `ensemble_flood_extent` (observed flood extent), `ensemble_water_extent`, `ensemble_likelihood`, `exclusion_mask`, `advisory_flags`, `reference_water_mask`. |
| Covers Galați County | Yes, with evidence. A STAC search with the county envelope returned 10,348 tile-scene items (2015-01-06 to 2026-12-24). The first item (tile `EU020M_E060N012T3`) has bbox 26.05, 44.55, 30.11, 47.39, which contains the envelope. |
| Access | Public STAC API, no login: `https://stac.eodc.eu/api/v1/collections/GFM` and `https://stac.eodc.eu/api/v1/search?collections=GFM&bbox=27.15,45.30,28.30,46.25&limit=1000&sortby=%2Bproperties.datetime`. Asset files are cloud-optimised GeoTIFFs at `https://data.eodc.eu/collections/GFM_ARCHIVE/flood_extent/EU020M/<yyyy>/<mm>/<dd>/ENSEMBLE_FLOOD_<datetime>_VV_EU020M_<tile>.tif` (HTTP 200 without login, 2,458,471 B for the 2015-01-06 tile). Other routes: web portal `https://portal.gfm.eodc.eu/` and REST API `https://api.gfm.eodc.eu/v2/` (create AOI, products, max flood extent order; its auth endpoints need a registered account), WMS(-T), GloFAS and EFAS map viewers. The STAC collection declares both `public` ("No account is needed; data can be accessed directly.") and `oidc` auth schemes. |
| Format and CRS | COG GeoTIFF on the Equi7 grid (EU zone, 300 km tiles of 15000 x 15000 px, Azimuthal Equidistant projection). Reproject to EPSG:32635 for use. |
| Resolution or scale | 20 m (`gsd` 20, tile id `EU020M`) |
| Time | Archive starts 2015-01-06 (earliest item for the county). Near real time since the operational start; archive tile items per year over the county: 2015: 388, 2016: 683, 2017: 1081, 2018: 1086, 2019: 1094, 2020: 1136, 2021: 1131, 2022: 616, 2023: 516, 2024: 630, 2025: 741, 2026: 1246. Each Sentinel-1 acquisition gets one item per tile, so these are not distinct dates. |
| Size for the county | Not measured in full. One flood-extent tile is about 2.5 MB. Every acquisition over the county makes several tile files, each with several layers. |
| Licence | CEMS terms of service: https://global-flood.emergency.copernicus.eu/terms-of-service/ (the page body did not render for curl; text confirmed through the EODC wiki and the CEMS-FLOODS licence at https://ewds.climate.copernicus.eu/licences/cems-floods) |
| Commercial-facing use | Allowed. EODC wiki quote below. |
| Derived data in a public repo | Allowed with source notice and modification notice (CEMS-FLOODS licence permits reproduction, distribution, adaptation). |
| Attribution text | For adapted data: "Contains modified Copernicus Emergency Management Service information [Year]" (CEMS-FLOODS licence text, read word for word on 2026-12-24) |

## Can Land Check get every observed flood extent over the county since 2015?

Yes in principle: the STAC search above lists every flood-extent tile for the envelope from 2015-01-06, no login. Caveats:

- It is the automatic flood mask of each Sentinel-1 image, tile by tile, not a catalogue of floods. Most scenes will show little or no flooded area (item property `flooded_pixels`), and the archive has more items in some years than others (2022 to 2024 are lower).
- Reduced reliability where the `exclusion_mask` applies (for example dense vegetation, urban areas, radar shadow); the ensemble layer is the final output. Read the Product User Manual before turning it into a hazard.
- The 2015 to 2016 images come from one satellite only (see PUM for archive processing notes). Not verified here beyond the item counts.
- Building a county flood-frequency or maximum-extent layer means downloading and mosaicking thousands of tiles; not tested. The API has a maximum flood extent order (`/download/max_flood_extent/{aoi_id}/{start}/{end}`), which needs an account.

## What it would add to Land Check

- Hazard: observed flood extent and frequency, an independent check of modelled hazard maps and of EMSR758.
- Layer kind: a grid layer on `galati-utm35n-200m-v1`, derived from the 20 m rasters (for example share of observations flagged flooded); detection, not measurement.
- A zone would carry `classification` (flooded in at least one observation) and `measurement` (count or fraction of observations) with a unit of "observations" or "fraction".
- Must NOT be read as: a cell never flagged flooded is not safe. SAR cannot see flooding in some land cover, and revisit gaps miss short floods.

## Licence quotes

> "GFM data are subject to Copernicus Emergency Management Service terms of service ... In particular, data are mentioned to be freely and fully open access, therefore GFM data can be used for commercial purposes as long as the source of the data (CEMS) is acknowledged."
(https://extwiki.eodc.eu/GFM/Terms_and_conditions)

> "users are granted free access to the data of CEMS EFAS & GloFAS" (CEMS-FLOODS licence, https://ewds.climate.copernicus.eu/licences/cems-floods; read through a page summary, not word for word).

## Unknowns

- Verbatim text of https://global-flood.emergency.copernicus.eu/terms-of-service/ (blank for curl).
- Whether the 2015 to 2021 archive items are "interim" (some assets sit under `GFM_ARCHIVE_INTERIM`) and how the PUM qualifies them. A person should read the PUM (https://extwiki.eodc.eu/GFM/PUM).
- Total download size for the county.

## Evidence

- https://extwiki.eodc.eu/GFM/PUM/Introduction: product description and "long-term archive" (read 2026-12-24).
- https://extwiki.eodc.eu/GFM/PUM/DataAccess: access channels list.
- https://stac.eodc.eu/api/v1/collections/GFM: bands, `auth:schemes`, licence link.
- STAC search with the envelope: 10,348 items, first 2015-01-06T16:08:26Z, last 2026-12-24T04:04:22Z.
- https://api.gfm.eodc.eu/v2/swagger.json: API endpoints, registration and login routes.
