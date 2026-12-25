# Seveso establishments, Galați County

| Field | Value |
|---|---|
| Card id | `seveso-sites` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `not-verified` |
| Provider | European Commission (eSPIRS, Seveso Plant Information Retrieval System, run by JRC). National list: Romanian environment authority (ANPM and its county agency, APM Galați), not reached |
| Product and version | eSPIRS establishments database (industry.eea.europa.eu/seveso/establishments per the EC page; the JRC host espirs.jrc.ec.europa.eu returned HTTP 200 in this check). Romanian national list not located |
| Covers Galați County | not confirmed. No Romanian establishment list for Galați was read. eSPIRS is a search interface, and the page read did not expose a file list |
| Access | eSPIRS: https://espirs.jrc.ec.europa.eu/ (HTTP 200, search UI). EC Seveso page: https://ec.europa.eu/environment/seveso/ (HTTP 200) names the Industrial Safety portal and eSPIRS. Romanian sites (anpm.ro, apmgl.anpm.ro, apmgl.ro) did not connect (HTTP 000) |
| Format and CRS | Not checked. eSPIRS offers search and reports; coordinates availability not checked |
| Resolution or scale | Establishment (site) point, if coordinates are published. Not checked |
| Time | Not checked. The list changes when establishments are reclassified |
| Size for the county | not measured |
| Licence | not confirmed. Not read on the eSPIRS or EC pages |
| Commercial-facing use | not confirmed |
| Derived data in a public repo | not confirmed |
| Attribution text | not confirmed |

## What it would add to Land Check

- Seveso (major-accident hazard) establishments as context: a site where a major accident could occur. It describes hazard potential at a site, not a risk level.
- Layer kind: source point features as published (reference layer), with a grid count layer for the analysis.
- `classification` = the Seveso tier verbatim (lower or upper tier) if published. `measurement` null. `observation_date` = date of the list.
- What it must NOT be read as: "no Seveso site near this cell" is not "safe", and a site's presence is not a measured hazard.

## Licence quotes

None read in this check.

## Unknowns

- Whether Galați County Seveso establishments are published with coordinates (eSPIRS or the Romanian list).
- The licence of the Romanian national list, and where it is published. The ANPM domain did not connect in this check.
- Who can answer: APM Galați or ANPM (by email, once the team approves contact).

## Evidence

- https://ec.europa.eu/environment/seveso/: HTTP 200, names eSPIRS and the Industrial Safety portal (read 2026-12-24).
- https://espirs.jrc.ec.europa.eu/: HTTP 200, page content not a file list (read 2026-12-24).
- https://www.anpm.ro/ and https://apmgl.anpm.ro/: no connection (HTTP 000, read 2026-12-24).
