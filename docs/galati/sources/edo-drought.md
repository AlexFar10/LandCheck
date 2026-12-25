# JRC European Drought Observatory (EDO)

| Field | Value |
|---|---|
| Card id | `edo-drought` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `not-verified` |
| Provider | European Commission, JRC. Part of Copernicus Emergency Management Service (CEMS) early warning |
| Product and version | EDO portal: Combined Drought Indicator (CDI) with alert and warning classes. SPI-6 (E-OBS based, version 2.0.0) and the Global Drought Observatory SPEI-48 (ERA5 based) are listed in the JRC catalogue. Soil moisture anomaly: not confirmed as a product |
| Covers Galați County | not confirmed. The portal is European-domain (the EDO map and statistics dashboard); no county or bbox extent was read |
| Access | Portal: https://drought.emergency.copernicus.eu/ (the old edo.jrc.ec.europa.eu address redirects here). Download page: `/tumbo/edo/download/` (formats not stated on the fetched page). WMS: `/data/wms-service` (example GetMap returns PNG, EPSG:3035). WCS: `/data/wcs-service` (no endpoint given). Login: not mentioned on the fetched page; not confirmed as open. JRC catalogue entries for SPI-6 and SPEI-48 state download access and a monthly update |
| Format and CRS | WMS example uses EPSG:3035 (ETRS89-LAEA). Downloadable format for the CDI not confirmed (PNG from WMS; the JRC catalogue lists data files) |
| Resolution or scale | not confirmed from the fetched text |
| Time | Monthly update for SPI-6 and SPEI-48 (JRC catalogue). CDI update cycle not confirmed |
| Size for the county | not measured |
| Licence | No EDO data licence was found. Governing terms: "The access and use of Copernicus Service Information is regulated under (EU) No 2021/696" (CEMS Terms and Conditions, drought.emergency.copernicus.eu/terms&conditions) |
| Commercial-facing use | unclear. The CEMS terms page does not address commercial use (see Licence quotes) |
| Derived data in a public repo | unclear. The terms require the source notice on redistribution, but the restricted-data clause (below) is not resolved |
| Attribution text | For unmodified data: "Generated using Copernicus Emergency Management Service information [Year]". For adapted or modified data: "Contains modified Copernicus Emergency Management Service information [Year]" |

## What it would add to Land Check

- Context for drought stress. Hazard: drought (meteorological via SPI, combined via CDI).
- Layer kind: a grid layer on `galati-utm35n-200m-v1` if the SPI or CDI is downloadable as a raster. The county value would be a regional index, not a local observation. Measurement layer (LAYER_FORMAT Section 4).
- Zone fields: `classification` the CDI alert class verbatim (for example "warning") only if the source publishes it; `measurement` the index value; `unit` a unitless index (use `NDVI`-style labelling, or add a new unit to LAYER_FORMAT Section 3 first).
- Must NOT be read as: "no alert" equals "no drought" for the county. Outside coverage, or unreleased for a month, is `not_assessed`, not safe.

## Licence quotes

> "users are granted free access to the data of the CEMS EDO and GDO" (CEMS Terms and Conditions, drought.emergency.copernicus.eu/terms&conditions, read 2026-12-24)

> "Some data as produced by the CEMS early warning and monitoring systems are restricted according to article 53" of Regulation (EU) 2021/696, "and access to that restricted data requires registration." (same page)

> "Users who distribute or communicate the data shall inform the recipients of the source of that data and information." (same page)

Note: the page does not name a licence and does not state commercial terms. The EWDS licence pages (for example E-OBS and CEMS-FLOODS) are different products.

## Unknowns

- Whether the CDI, SPI and soil moisture anomaly are non-restricted under article 53. The page says some CEMS data are restricted; EDO products are not listed as restricted or unrestricted.
- Whether a commercial-use clause exists elsewhere (the CEMS terms page, the EDO "Terms and conditions" page, and the Commission Legal Notice). Ask the JRC/CEMS contact before commercial display.
- Whether soil moisture anomaly exists as a downloadable EDO product for Europe. Not confirmed in the fetched text.
- Galați County coverage and the grid resolution of the downloadable CDI or SPI.
- Whether the download and WMS need a login.

## Evidence

- https://drought.emergency.copernicus.eu/ (read 2026-12-24): CDI map with alert/warning classes; links to download, WMS and WCS pages; no formats, no login statement.
- https://drought.emergency.copernicus.eu/terms&conditions (read 2026-12-24): free access, permitted uses, attribution notices, reference to Regulation 2021/696, article 53 restricted data.
- Web search (2026-12-24): JRC catalogue entries for SPI-6 (E-OBS based, v2.0.0) and SPEI-48 (ERA5 based) list download and a monthly update; citation "European Commission, Joint Research Centre (JRC) [Dataset]".
