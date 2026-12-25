# Riparian Zones (Danube, Siret, Prut)

| Field | Value |
|---|---|
| Card id | `clms-riparian-zones` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `not-verified` (Danube catchments listed in the catalogue; Siret and Prut not confirmed; the login statement conflicts) |
| Provider | European Environment Agency, Copernicus Land Monitoring Service (CLMS) |
| Product and version | Riparian Zones Land Cover/Land Use 2018 (vector, Europe, 6-yearly; release V1). Land cover/land use change 2012-2018 also exists. Doi for the 2018 product: https://doi.org/10.2909/2afca4ec-76e2-4155-b4e6-7460f9f6ae01 |
| Covers Galați County | not confirmed. The product covers "Europe" and is delivered per catchment. A catalogue record lists catchment packages DU013A (Danube North) and DU014A (Danube South), which suggests the Danube is covered, but the list is an internal listing and indicative only. No Siret or Prut catchment was found. The product's buffer zone is a variable width along selected rivers (exact width not captured). Whether the county's Danube section falls in the buffer is not checked |
| Access | Download per area of interest, pre-packaged per catchment (vector), full dataset via the CLMS download API, WMS and REST service (copernicus.discomap.eea.europa.eu/arcgis/rest/services/RiparianZones/RZ_2018/MapServer, not fetched). Login: the CLMS product page does not mention one; a search summary of the EEA catalogue says the download "requires authentication". Conflict: needs a check. Product page read: https://land.copernicus.eu/en/products/riparian-zones/rz-land-cover-land-use-2018 |
| Format and CRS | Vector; GPKG and GDB not confirmed on the page read. Coordinate system: EPSG:3035 presumed (not confirmed) |
| Resolution or scale | Vector, 55 thematic classes, variable buffer (not captured) |
| Time | Reference year 2018 (temporal extent 2017-2019), release V1. Update: "As needed" for the related catalogue entries (not re-read) |
| Size for the county | Not measured. The catchment files were not HEAD-requested because their URLs were not found |
| Licence | Copernicus data policy (CLMS). The EEA catalogue summary quotes "free, full and open access ... on the conditions that users must credit the source when distributing the data and must clearly state any adaptations". Not re-read at source |
| Commercial-facing use | allowed with credit, per the CLMS data policy wording. Not confirmed on the Riparian page |
| Derived data in a public repo | allowed with credit and statement of changes, per the CLMS policy. Not confirmed |
| Attribution text | CLMS standard, as in the other CLMS cards: "This publication has been prepared using European Union's Copernicus Land Monitoring Service information;" and "Generated using European Union's Copernicus Land Monitoring Service information;" |

## What it would add to Land Check

- Riparian land cover and land use within a buffer of each river (forest, water, agriculture, urban). A context layer for flood and erosion reading near the Danube and the Prut and Siret rivers.
- Layer kind: source polygon layer kept as published, or grid layer on `galati-utm35n-200m-v1` (share per cell in the buffer).
- `classification`: the riparian class name verbatim. `measurement`: share in %. `unit`: `%`.
- Must NOT be read as: a flood or erosion result, or a statement about the river's dynamics. The buffer is a land-use context, not a hazard zone.

## Licence quotes

> "Free, full and open access to the products and services of the Copernicus Land Monitoring Service is made on the conditions that users must credit the source when distributing the data and must clearly state any adaptations they make." (EEA catalogue summary via search; not read at the source record)

## Unknowns

- Whether Siret and Prut are covered, and whether the Danube catchments DU013A and DU014A cover Galați County. Check the CLMS catchment list (the product page's download table was truncated).
- Login: the product page and the EEA catalogue conflict. Check in a browser.
- Buffer width and the list of rivers in the buffer.
- Format (GPKG or GDB) and file sizes.

## Evidence

- https://land.copernicus.eu/en/products/riparian-zones/rz-land-cover-land-use-2018: product summary, access options, DOI, data policy link (read via fetch, 2026-12-24)
- https://sdi.eea.europa.eu/catalogue/srv/api/records/2afca4ec-76e2-4155-b4e6-7460f9f6ae01 (search summary only; the catchment entries are from the catalogue listing shown in the search)
