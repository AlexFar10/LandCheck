# Eurostat GISCO NUTS 2024 and LAU 2024 boundaries

| Field | Value |
|---|---|
| Card id | `gisco-nuts-lau-2024` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `needs-permission` |
| Provider | European Commission, Eurostat GISCO. Boundaries are derived from EuroBoundaryMap (EuroGeographics) |
| Product and version | NUTS 2024 (version date 01/01/2024; a NUTS 2027 dataset is also listed). LAU 2024 (released 2025-06-30, release notes entry 2026-02-18 touches Norway only) |
| Covers Galați County | yes. `RO224` "Galați" (NUTS level 3) is in the 2024 files. Its extent is 27.23 to 28.21 E, 45.39 to 46.16 N, inside the grid envelope. The LAU 2024 table lists all 65 Galați UATs, each with `GISCO_ID` = `RO_<SIRUTA code>`, for example `RO_75098` Municipiul Galați. Area summed from the LAU table: 4464.1 km2 |
| Access | Plain HTTP, no login, no form. Data distribution API v2: `https://gisco-services.ec.europa.eu/distribution/v2/` (static files, themes.json, `nuts/datasets.json`, `lau/datasets.json`). The download pages say the use is subject to accepting the download clauses (see Licence quotes), but no click-through is needed for HTTP GET |
| Format and CRS | NUTS: GeoJSON, GPKG, SHP, TopoJSON, PBF, SVG, parquet (added 2026-05-11); EPSG:4326, 3035, 3857. LAU: GPKG, SHP, GeoJSON, TopoJSON, PBF, SVG, CSV (attributes only); EPSG:4326, 3035, 3857 |
| Resolution or scale | NUTS 2024: 1:1M, 1:3M, 1:10M, 1:20M, 1:60M (files named 01M, 03M, 10M, 20M, 60M). LAU 2024: 1:1M only (`LAU_RG_01M_2024`). The metadata says the scales were generalised from the 1:100,000 EuroBoundaryMap, and the full 1:100k set is not public (restricted to EC bodies) |
| Time | Boundaries as of 01/01/2024 (NUTS), LAU 2024 annual. Update cycle: yearly for LAU, on legislation changes for NUTS |
| Size for the county | Measured with HEAD. Single unit, RO224, 1:1M, EPSG:4326 GeoJSON: 22,295 bytes (inspected: one MultiPolygon, 530 vertices, properties `NUTS_ID`, `NUTS_NAME`, ...). Same unit at 03M: 4,708 bytes; 10M: 1,879 bytes. Whole-Europe files: NUTS_RG_01M_2024_4326 GeoJSON 66,954,478 bytes, GPKG 28,295,168 bytes; level 3 only GeoJSON 01M 27,590,155, 03M 6,641,122, 10M 2,377,012, 20M 1,553,813 bytes. LAU 01M 4326: GeoJSON 149,866,427, GPKG 78,266,368, SHP zip 42,984,996, CSV 5,602,622 bytes. No Romania-only LAU file was found (404 on the guessed name). The LAU geometry was not downloaded (over the 20 MB scout limit) |
| Licence | Eurostat GISCO "Copyright information" clauses on the Administrative units page (link below). The general Eurostat policy is CC BY 4.0 / Decision 2011/833/EU, but the GISCO page adds specific rules |
| Commercial-facing use | not allowed without a licence from EuroGeographics. See quote |
| Derived data in a public repo | unclear. The licence is "non-exclusive and non-transferable" and bars commercial use; no clause on redistributing a derived mask was found. Treat a clip mask published in the public repository as not covered |
| Attribution text | `EN: © EuroGeographics for the administrative boundaries` (FR: `© EuroGeographics pour les limites administratives`, DE: `© EuroGeographics bezüglich der Verwaltungsgrenzen`). Required "in the legend of the map and in the introductory page of the publication" |

## What it would add to Land Check

- Context, not a hazard: the county outline for clipping the grid, and the LAU table (names, population, area) keyed by SIRUTA.
- Layer kind: the source's own polygons kept as published, used as a mask. Not a detection or measurement layer, so no `classification`, `measurement` or `unit`.
- It must NOT be read as a legal or cadastral boundary: it is a generalisation of a 1:100,000 dataset to 1:1M, so a 200 m grid clipped to it may drop or add edge cells. The size of the offset against the ANCPI boundary was not measured.

## Licence quotes

> "In addition to the general copyright and licence policy that applies to the Eurostat website, the following specific rules apply to the datasets you are downloading. The download and use of these data are subject to you accepting the following clauses: The Commission agrees to grant the non-exclusive and non-transferable right to use and process the Eurostat/GISCO geographical data downloaded from this page (the 'data'). The permission to use the data is granted on condition that: the data will not be used for commercial purposes; the source will be acknowledged. A copyright notice, as specified below, must be visible on any printed or electronic publication using the data downloaded from this page."

> "If you intend to use the data commercially, please contact EuroGeographics for information about their licence agreements."

Source: https://ec.europa.eu/eurostat/web/gisco/geodata/administrative-units (headed "Copyright information"). Wording above is from the page text; the list structure of the two conditions was flattened.

Scope note: the page's "Copyright notice" paragraph names "communes, countries, postal codes". The NUTS and LAU pages carry no clause text of their own. They say "There are specific download rules for the datasets shown below which must be complied with" (LAU page), and the distribution API pages say "Specific download provisions apply to these datasets. By downloading or using the data, you accept them", linking to the Administrative units page above. So the same clauses are what the provider points to for NUTS and LAU. Whether EuroGeographics treats NUTS 2024 as covered is not stated in plain words: ask.

Eurostat general policy (https://ec.europa.eu/eurostat/web/main/help/copyright-notice): editorial content is CC BY 4.0, and "The permission granted above does not extend to any material whose copyright is identified as belonging to a third-party". The GISCO clauses name EuroGeographics as the copyright holder of the boundaries.

The metadata file `nuts-2024-metadata.xml` (its text still refers to NUTS 2021 and 2016) states a restriction for EC bodies: "The European Commission, its Executive Agencies and European Environmental Agency may use the dataset under the following usage restrictions" (a EuroGeographics licence-conditions wiki page that is not public). No other licence field was found in it.

## Unknowns

- Whether a public, commercial-facing app may use the 1:1M boundary under any exception. Contact: EuroGeographics (the page names them, no address given there) or estat-gisco@ec.europa.eu (given in the metadata).
- Whether a derived mask (a clipped outline) counts as the "data" or as a new work.
- PRD line 220 already uses GISCO LAU 2024 for the Galați municipality bounding box: the team should check that use against the clause above.
- Offset of the 1:1M outline from the ANCPI outline was not measured.

## Evidence

- https://ec.europa.eu/eurostat/web/gisco/geodata/administrative-units: copyright clauses and notice (read 2026-12-24).
- https://ec.europa.eu/eurostat/web/gisco/geodata/statistical-units/territorial-units-statistics: NUTS years 2003 to 2024, formats, scales 01M to 60M, CRS (read 2026-12-24).
- https://ec.europa.eu/eurostat/web/gisco/geodata/statistical-units/local-administrative-units: LAU 2011 to 2024, formats, CRS, "specific download rules" notice, no scale choice (read 2026-12-24).
- https://gisco-services.ec.europa.eu/distribution/v2/ and `/nuts/`: "Specific download provisions apply" notice; dataset list (read 2026-12-24).
- https://gisco-services.ec.europa.eu/distribution/v2/nuts/distribution/RO224-region-01m-4326-2024.geojson: downloaded, properties and extent checked (landcheck-data/scout/gisco-nuts-lau-2024/RO224-01m-4326-2024.geojson).
- https://gisco-services.ec.europa.eu/distribution/v2/lau/csv/LAU_RG_01M_2024_4326.csv: downloaded, 65 Galați UATs matched to SIRUTA (landcheck-data/scout/gisco-nuts-lau-2024/).
- https://gisco-services.ec.europa.eu/distribution/v2/lau/lau-2024-packages.json: only scale is 1:1 Million.
- https://gisco-services.ec.europa.eu/distribution/v2/nuts/nuts-2024-metadata.xml: EuroBoundaryMap source, restricted 1:100k.
- https://ec.europa.eu/eurostat/web/main/help/copyright-notice: general Eurostat re-use policy.
