# EFFIS burnt-area perimeters

| Field | Value |
|---|---|
| Card id | `effis-burnt-areas` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `not-verified` |
| Provider | European Commission, JRC. European Forest Fire Information System (EFFIS), part of CEMS |
| Product and version | EFFIS burnt-area maps (Damage Assessment, Rapid Damage Assessment). Dataset citation given by JRC: "European Commission, Joint Research Centre (2026): Burnt area maps - EFFIS Damage Assessment." (DOI on JRC data catalogue) |
| Covers Galați County | not confirmed. EFFIS maps fires of about 30 ha or larger (JRC catalogue text). No Galați or Romania event list was read. Romania-specific events: none confirmed |
| Access | Portal: https://forest-fire.emergency.copernicus.eu/ . Data and services page: `/applications/data-and-services`. Burnt-area perimeters are not offered through the web services. Raw perimeters, historic data and fire database extracts need a data request form (per the data page). JRC data catalogue entries exist for burnt-area maps. Login: not confirmed |
| Format and CRS | not confirmed (shapefile or GeoPackage expected from the request route; not seen) |
| Resolution or scale | Minimum mapped fire about 30 ha (JRC catalogue text). Mapping scale not confirmed |
| Time | Annual or per-event updates; not confirmed |
| Size for the county | not measured (request route, no public file) |
| Licence | Not quoted. EEA catalogue: derived EFFIS data "follows the JRC Open Data Policy and its license"; EFFIS data policy page returned 404 on the fetched URL |
| Commercial-facing use | unclear. The licence text was not read |
| Derived data in a public repo | unclear. Raw perimeters are request-only, so a redistribution right is not confirmed |
| Attribution text | Not confirmed from a provider page. JRC suggested citation as above |

## What it would add to Land Check

- Hazard: wildfire, observed burnt scars (historic, post-event).
- Layer kind: the source's own polygons kept as published (source polygon layer, LAYER_FORMAT Section 5). Detection layer, so it can carry `observed` only (no `not_observed` unless the source states coverage of "no fire" areas, which it does not).
- Zone fields: `classification` null; `measurement` area in hectares computed in EPSG:32635 (never in degrees); `unit` `ha`; `observation_date` the fire date.
- Must NOT be read as: "no polygon" equals "no fire risk". Fires under about 30 ha are not mapped, and small burns are absent.

## Licence quotes

> "Using the data provided you acknowledge the following terms of use under this license." (EFFIS download page, via search snippet, read 2026-12-24; the full text was not read)

> EEA catalogue: "This dataset is derived by the EFFIS database provided by the Joint Research Centre (JRC) therefore is following the JRC Open Data Policy." (read 2026-12-24 via search snippet)

The licence name and the attribution clause are not quoted, because the provider policy page was not readable (HTTP 404 on the fetched URL).

## Unknowns

- The licence name and text of the JRC Open Data Policy as applied to EFFIS (commercial use, redistribution, attribution). Ask the EFFIS team or read the policy on the live portal.
- Whether any burnt-area perimeter exists for Galați County or Romania in 2018–2026 and whether it is public. Needs the EFFIS data request form or a listing from the portal.
- The file formats and the Romania coverage of the request route.
- Whether the request form itself is free and what it asks for (it may request an organisation name; do not submit it without the team deciding).

## Evidence

- https://forest-fire.emergency.copernicus.eu/applications/data-and-services (redirect from effis.jrc.ec.europa.eu; read 2026-12-24 via search snippet): raw perimeters and historic data by data request form; terms of use under a licence.
- https://forest-fire.emergency.copernicus.eu/about-effis/technical-background/data-policy (HTTP 404, 2026-12-24): not readable.
- https://forest-fire.emergency.copernicus.eu/terms&conditions (HTTP 404, 2026-12-24): not readable.
- Web search (2026-12-24): EEA catalogue record and JRC catalogue entries for burnt-area maps; "Full and Open" openness rating from the EEA catalogue (not verified on the provider page).
