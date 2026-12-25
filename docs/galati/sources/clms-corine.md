# CORINE Land Cover 2018 and CLC change 2012-2018

| Field | Value |
|---|---|
| Card id | `clms-corine` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `not-verified` (licence reads as open with credit, but a login-free download path is not confirmed) |
| Provider | European Environment Agency (EEA), part of the Copernicus Land Monitoring Service (CLMS). Datahub item for CLC 2018 raster: DOI https://doi.org/10.2909/960998c1-1870-4e82-8051-6485205ebbac. Vector: DOI https://doi.org/10.2909/71c95a07-e296-44fc-b22b-415f42acfdf0 |
| Product and version | CORINE Land Cover 2018, raster 100 m, version 2020_20u1 (May 2020), and vector (GPKG, GDB, Spatialite). Change dataset: CLC change 2012-2018 (listed on the EEA datahub as "2012-2018"). Version of the change dataset not captured |
| Covers Galați County | yes (Europe-wide). The EEA datahub lists the raster and vector as "Area: Europe" in a single file each; there is no county or tile split. Evidence: datahub item pages (read 2026-12-24). Not measured against the county boundary |
| Access | (a) EEA datahub download page (per-file zip, Europe-wide). Whether this needs a login is not confirmed: the item page does not say, and the file links were not visible to the scout. (b) WMS, GetCapabilities at https://image.discomap.eea.europa.eu/arcgis/services/Corine/CLC2018_WM/MapServer/WMSServer?service=WMS&request=GetCapabilities&version=1.3.0 : HTTP 403 (Azure Application Gateway) with the survey UA, so the extent was not checked. (c) CLMS API (https://eea.github.io/clms-api-docs/): documented downloads need an EU Login account and an API token (authentication page). That path needs a login, so it is out. Login needed for CLMS API: yes. Login for the datahub zip: unknown |
| Format and CRS | Raster: GeoTIFF zip (ETRS89 LAEA, EPSG:3035). Vector: GPKG zip, GDB zip, Spatialite. Vector per-file size from the datahub: GPKG 4 GB, GDB 5 GB |
| Resolution or scale | Raster 100 m. Vector: minimum mapping unit 25 ha (standard CLC), 44 classes |
| Time | CLC 2018: reference year 2018 (imagery 2017-2018), published 14 Jun 2019 (datahub). CLC change 2012-2018: change layer between 2012 and 2018 reference years. Six-yearly update cycle (datahub) |
| Size for the county | Not measured for the county. Europe-wide raster zip (datahub): 125 MB. Vector GPKG: 4 GB. Vector GDB: 5 GB. Nothing downloaded (all over 20 MB). Clipping to the envelope is needed |
| Licence | Copernicus data policy, Regulation (EU) No 1159/2013 (CLMS). The CLMS wording: "full, open and free access ... on the conditions that" the user credits the source. Terms page: https://land.copernicus.eu/en/data-policy |
| Commercial-facing use | allowed, with credit, per the CLMS data policy ("full, open and free access"). Not an explicit "commercial use" clause on the page fetched; treated as allowed under the Copernicus open-data principle, to be confirmed in the policy's conditions |
| Derived data in a public repo | allowed with credit and with a statement of changes, per the CLMS policy ("users shall inform the public of the source of these products"; "the user shall clearly state this" for modifications). Not explicitly confirmed for public redistribution of derived files |
| Attribution text | Publications, verbatim: "This publication has been prepared using European Union's Copernicus Land Monitoring Service information;". Derived works, verbatim: "Generated using European Union's Copernicus Land Monitoring Service information;". The EEA also shows its own credit line (not re-read) |

## What it would add to Land Check

- Land-cover context (artificial surfaces, agriculture, forest, wetland, water bodies) for each cell in the county. The 2012-2018 change adds whether a cell changed class.
- Layer kind: grid layer on `galati-utm35n-200m-v1` (dominant or share of class per cell, measurement), or a source polygon layer if the vector is clipped and kept as published (LAYER_FORMAT Section 5).
- `classification`: the CLC class name verbatim (for example "Non-irrigated arable land"). `measurement`: share of the cell's area in the class, `%`. For change: the change class verbatim.
- Must NOT be read as: a property's use, legal land-use or zoning, or a hazard result. 100 m raster and a 25 ha vector minimum unit are too coarse for a single plot.

## Licence quotes

> "Access to data is based on a principle of full, open and free access as established by the Copernicus data and information policy Regulation (EU) No 1159/2013 of 12 July 2013. This regulation establishes registration and licensing conditions for GMES/Copernicus users." (CLMS wording found in the embedded metadata of https://land.copernicus.eu/en/products/corine-land-cover/clc2018, read 2026-12-24)

> "users shall inform the public of the source of these products and services." (https://land.copernicus.eu/en/data-policy, read 2026-12-24)

## Unknowns

- Whether the EEA datahub zip download needs a login. Open the datahub item page in a browser (not the scout's job; needs a person or a browser check) and record it.
- WMS/ArcGIS extent (403 with the survey UA). Coverage is taken from the metadata "Europe" only.
- CLC change 2012-2018: file list, sizes, and format not captured from the datahub. Check its item page.
- Whether CLMS data-policy text on "registration" applies to CLC downloads.

## Evidence

- https://land.copernicus.eu/en/products/corine-land-cover/clc2018: product page, datasets, data-detail sizes (read 2026-12-24)
- https://www.eea.europa.eu/en/datahub/datahubitem-view/a5144888-ee2a-4e5d-a7b0-2bbf21656348: CLC 2018 vector and raster entries, Europe, services list (read 2026-12-24)
- https://image.discomap.eea.europa.eu/arcgis/services/Corine/CLC2018_WM/MapServer/WMSServer?service=WMS&request=GetCapabilities&version=1.3.0: HTTP 403 (read 2026-12-24)
- https://eea.github.io/clms-api-docs/authentication.html: EU Login and token required for the CLMS API (read 2026-12-24)
- https://land.copernicus.eu/en/data-policy: licence wording (read 2026-12-24)
