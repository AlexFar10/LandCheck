# JRC Global Human Settlement Layer (GHS-BUILT-S and GHS-POP, R2023A)

| Field | Value |
|---|---|
| Card id | `ghsl` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `not-verified` |
| Provider | European Commission, Joint Research Centre (JRC), with Copernicus HDL |
| Product and version | GHS-BUILT-S R2023A (built-up surface, 100 m, epoch 2020) and GHS-POP R2023A (population, 100 m). Not confirmed which epochs were selected |
| Covers Galați County | not confirmed. The tile list was not reached. The JRC open data server (`jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/`) returned a JRC "temporary unavailability of services" page in this check, and the Copernicus HDL download page returned no tile list. The county's tile identifier is unknown |
| Access | Copernicus HDL: https://human-settlement.emergency.copernicus.eu/download.php (no login seen). JRC FTP: https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/ (unavailable during the check) |
| Format and CRS | GeoTIFF, Mollweide (ESRI:54009) for the global tiles, per the GHSL naming convention. Not confirmed in this check |
| Resolution or scale | 100 m per the product name, not confirmed in this check |
| Time | Epoch 2020 for the R2023A release (GHS-BUILT-S and GHS-POP). Not confirmed for each product |
| Size for the county | not measured |
| Licence | not confirmed. JRC's data policy was not read in this check |
| Commercial-facing use | not confirmed |
| Derived data in a public repo | not confirmed |
| Attribution text | not confirmed |

## What it would add to Land Check

- Built-up surface and population as exposure context (for example population per cell for scale of consequence). Neither is a hazard.
- Layer kind: grid measurement layer on `galati-utm35n-200m-v1`, resampled from 100 m (resampling adds no information; say so in the layer method).
- `classification` null. `measurement` = built-up m² or population count. `unit` `m` cannot carry m²: add a unit string first.
- What it must NOT be read as: a low population cell is not "no exposure". Modelled values are estimates.

## Licence quotes

None read in this check.

## Unknowns

- The tile identifier(s) covering Galați County and whether the R2023A tiles cover the county fully.
- Licence text and attribution wording (JRC data policy).
- Whether the JRC FTP server is back. Retry later, or ask the JRC GHSL contact.
- Which epochs the team needs for hazard context.

## Evidence

- https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_BUILT_S_GLOBE_R2023A/: JRC "temporary unavailability of services" page (read 2026-12-24).
- https://human-settlement.emergency.copernicus.eu/download.php: HTTP 200, no tile list in the HTML read (read 2026-12-24).
