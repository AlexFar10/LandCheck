# Urban Atlas 2018 (Galați and other county cities)

| Field | Value |
|---|---|
| Card id | `clms-urban-atlas` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `not-verified` (the FUA code for Galați is not confirmed; the Romanian file list was not reached) |
| Provider | European Environment Agency, Copernicus Land Monitoring Service (CLMS) |
| Product and version | Urban Atlas Land Cover/Land Use 2018 (vector), Europe, 3-yearly. Per-FUA pre-packaged files in GeoPackage, ETRS89-LAEA (EPSG:3035). Each package has vector data, PDF maps and a delivery report |
| Covers Galați County | not confirmed. Urban Atlas covers the functional urban areas (FUA) with more than 50,000 inhabitants, 785-788 FUAs in EEA38 (sources differ on the count). Galați city is plausibly one of them, but the scout did not find its FUA code or its package in the Romanian list. Brăila has a file named ro005l_braila (EEA "urban-atlas/romania" path), which is Brăila, outside Galați County. Other county towns (for example Tecuci) were not checked and are probably below the 50,000 threshold, which is not confirmed |
| Access | Per FUA: "Pre-packaged Urban Atlas 2018 dataset can be downloaded for each functional urban area (FUA)" (land.copernicus.eu product page). Complete file list: a CSV resource linked from that page (URL not captured). Also CDSE (Copernicus Browser, S3 EODATA, OData, STAC). EEA file pattern example (Brăila): https://www.eea.europa.eu/data-and-maps/data/urban-atlas/romania/ro005l_braila.zip/view . Login: not stated on the pages read; the 2012 building height download is "requires authentication" on the same site, and the CLMS API needs EU Login. Login for the 2018 vector: unknown |
| Format and CRS | GeoPackage vector, ETRS89-LAEA (EPSG:3035). Reproject to EPSG:32635 |
| Resolution or scale | Vector, minimum mapping unit 0.25 ha for the 17 urban classes, 1 ha for the 10 rural classes (search summary of the UA technical documents, not re-read) |
| Time | Reference year 2018. The 2021 release also exists (Land Cover/Land Use 2021, temporal coverage 2020-2022), with a building block height 2021 raster. Update cycle: three-yearly |
| Size for the county | Not measured. No FUA package HEAD was obtained (the Galați FUA code and URL were not found) |
| Licence | Copernicus data policy (CLMS), same as CORINE. Terms page: https://land.copernicus.eu/en/data-policy |
| Commercial-facing use | allowed with credit, per the CLMS data policy wording ("full, open and free access"). Not checked for an explicit commercial clause on the Urban Atlas page |
| Derived data in a public repo | allowed with credit and with a statement of changes, per the CLMS policy wording. Not confirmed for public redistribution of derived files |
| Attribution text | Per the CLMS policy: "This publication has been prepared using European Union's Copernicus Land Monitoring Service information;" (publications) and "Generated using European Union's Copernicus Land Monitoring Service information;" (derived works) |

## What it would add to Land Check

- Detailed urban land use (residential, industrial, commercial, roads, green urban areas) inside Galați city, which the CLC 100 m raster cannot show.
- Layer kind: source polygon layer kept as published (LAYER_FORMAT Section 5), if the vector is accepted, or grid layer on `galati-utm35n-200m-v1`.
- `classification`: the UA class name verbatim. `measurement`: share of the cell in a class, `%`.
- Must NOT be read as: legal use or zoning, a property's use, or a hazard. Urban Atlas is 2018, not current.

## Licence quotes

> "full, open and free access ... on the conditions that" the source is credited and modifications are stated (CLMS data policy, https://land.copernicus.eu/en/data-policy, read 2026-12-24)

> "users shall inform the public of the source of these products and services." (same page)

## Unknowns

- FUA code for Galați (the task asks for it). Not found. Likely a code of the form RO???L or RO???C in the Urban Audit / Eurostat list, but the scout did not confirm the digits. Do not use a guessed code. Ask the team to look it up in the Eurostat Urban Audit / GISCO URAU table or the CLMS CSV file list.
- Whether Galați city is an UA 2018 FUA (population threshold), and the other county towns.
- Whether the per-FUA download needs a login (the CLMS API does; the page download is unknown).

## Evidence

- https://land.copernicus.eu/en/products/urban-atlas/urban-atlas-2018 (read via fetch; the Romania table was truncated, so no Romanian row was seen)
- https://www.eea.europa.eu/data-and-maps/data/urban-atlas/romania/ro005l_braila.zip/view (fetched; no Galați entry visible)
- https://gisco-services.ec.europa.eu/distribution/v2/urau/urau-2024-metadata.pdf (fetched, 10 KB; city code structure only)
- https://dd.eionet.europa.eu/vocabulary/eurostat/cities/codelist: HTTP 503 (not read)
