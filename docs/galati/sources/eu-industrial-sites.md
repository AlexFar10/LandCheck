# EEA Industrial Reporting (E-PRTR and LCP)

| Field | Value |
|---|---|
| Card id | `eu-industrial-sites` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `not-verified` |
| Provider | European Environment Agency (EEA), Industrial Reporting portal (industry.eea.europa.eu) |
| Product and version | Industrial Reporting under the Industrial Emissions Directive (formerly E-PRTR and LCP). Release year not checked |
| Covers Galați County | not confirmed. No Romanian facility list was read. The portal returned HTTP 503 "Temporary disruption to European Environment Agency online services" during the check |
| Access | Portal: https://industry.eea.europa.eu/ and https://industry.eea.europa.eu/download (both 503 in this check). Data hub item (fa0c0e4d-...) returned 404. The EEA catalogue query (sdi.eea.europa.eu) returned 503 |
| Format and CRS | Not checked. The portal offers CSV and XLSX downloads (to confirm) |
| Resolution or scale | Facility point (site) level. Coordinates precision not checked |
| Time | Reporting years not checked. E-PRTR reporting covers prior years; confirm the latest year on the portal |
| Size for the county | not measured |
| Licence | not confirmed. The EEA copyright page (https://www.eea.europa.eu/legal/copyright) returned HTTP 200, but the text was not extracted |
| Commercial-facing use | not confirmed |
| Derived data in a public repo | not confirmed |
| Attribution text | not confirmed |

## What it would add to Land Check

- Industrial facilities with reported emissions (pollutant releases to air, water and waste). A context layer for industrial hazard exposure, not a risk score.
- Layer kind: source point features kept as published (reference layer), or a grid count on `galati-utm35n-200m-v1` (count of reporting facilities per cell).
- `classification` = the official activity category verbatim (for example the NACE or Annex I activity), `measurement` = reported release amount with `unit` from the source (for example `kg`, `t`).
- What it must NOT be read as: "no facility listed" is not "no industrial hazard". Reporting thresholds exclude small plants.

## Licence quotes

None read in this check.

## Unknowns

- Whether the portal is back. Retry the portal and the download pages later, or ask the EEA data helpdesk.
- Romanian facility count in Galați County and the reporting year.
- Licence and attribution wording (EEA reuse policy).

## Evidence

- https://industry.eea.europa.eu/: HTTP 503 (read 2026-12-24).
- https://industry.eea.europa.eu/download: HTTP 503 (read 2026-12-24).
- https://www.eea.europa.eu/legal/copyright: HTTP 200, text not extracted (read 2026-12-24).
