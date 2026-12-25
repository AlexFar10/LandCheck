# EU-Hydro (river network and water bodies)

| Field | Value |
|---|---|
| Card id | `eu-hydro` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `not-verified` (licence reads as open with credit, but the county and the Romanian basins are not confirmed and the access statements conflict) |
| Provider | European Environment Agency, Copernicus Land Monitoring Service (CLMS). Produced by the JRC/EEA with national partners |
| Product and version | EU-Hydro River Network Database. Version: the CLMS page fetched says "Release V1", temporal extent 2006-2012, marked "Not yet validated", and the search summary says version 1.3 (Nov 2020) with older 1.2 superseded. The versions conflict: to be checked. DOI: https://doi.org/10.2909/393359a7-7ebd-4a52-80ac-1a18d5f3db9c |
| Covers Galați County | not confirmed. Spatial coverage "Europe" in EPSG:3035, distributed per major basin (35 basins for EEA38 plus UK, per the search summary). The basin table was truncated on the page read, so the Danube basin and its Galați section were not confirmed. The water-body layer (EU-Hydro water bodies) was not checked separately |
| Access | Pre-packaged files per basin (ESRI and SQLite geodatabase), a compressed file with all basins, area-of-interest download, WMS and REST services (noise.discomap.eea.europa.eu/arcgis/rest/services/EUHydro/EUHydro_RiverNetworkDatabase/MapServer). Full dataset via the CLMS download API (which needs EU Login and a token, see the CLMS API docs). Login for basin downloads: the product page does not mention one; the EEA catalogue summary says "no limitations to public access" for one record and says a download link "requires authentication" for another. Conflict: needs a check |
| Format and CRS | Vector: ESRI File Geodatabase and SQLite (GPKG-equivalent), EPSG:3035 |
| Resolution or scale | Vector network at the EU-Hydro scale (not captured from the page) |
| Time | 2006-2012 (temporal extent of the page read). Update: "AsNeeded". Not validated |
| Size for the county | Not measured (no basin URL found) |
| Licence | Copernicus data policy (CLMS). EEA copyright summary (search, not read at source): use for commercial or non-commercial purposes is permitted free of charge, provided the source is acknowledged |
| Commercial-facing use | allowed with acknowledgement, per the EEA copyright summary (secondary source). Not confirmed on the CLMS product page |
| Derived data in a public repo | allowed with credit, per the CLMS policy and the EEA copyright summary. Not confirmed for public redistribution |
| Attribution text | CLMS standard: "This publication has been prepared using European Union's Copernicus Land Monitoring Service information;" and "Generated using European Union's Copernicus Land Monitoring Service information;". The CLMS data policy gives citation instructions (not read) |

## What it would add to Land Check

- A river and water-body network for the county: context for flood, drainage and proximity-to-water questions, and a check on the S1 water mask.
- Layer kind: source polygon or line layer kept as published (LAYER_FORMAT Section 5), or grid layer on `galati-utm35n-200m-v1` (distance to river or share of water per cell).
- `classification`: the EU-Hydro feature class verbatim. `measurement`: distance in m or water share in %.
- Must NOT be read as: a flood result, a measure of channel safety, or "no river nearby = no water risk".

## Licence quotes

> "full, open and free access ... on the conditions that" (CLMS data policy, https://land.copernicus.eu/en/data-policy)

> EEA copyright summary (search snippet, not read at source): use "for commercial or non-commercial purposes is permitted free of charge, provided that the source is acknowledged".

## Unknowns

- Version: 1.2, 1.3 or "Release V1" (the CLMS page). Confirm which is current.
- Whether the Danube and the Galați county section are in the basin files. Check the basin table on the CLMS page.
- Whether basin downloads need login (conflict between EEA catalogue records).
- Whether the EU-Hydro water bodies layer is delivered with the network or separately.

## Evidence

- https://land.copernicus.eu/en/products/eu-hydro/eu-hydro-river-network-database: version, temporal extent, formats, access options (read via fetch, 2026-12-24)
- EEA catalogue summaries for EU-Hydro (search results only, not fetched directly)
