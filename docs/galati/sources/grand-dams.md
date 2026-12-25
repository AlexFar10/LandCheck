# GRanD and the Global Dam Watch database

| Field | Value |
|---|---|
| Card id | `grand-dams` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `not-verified` |
| Provider | GlobalDamWatch.org (GRanD: Global Water System Project, managed by McGill University). Successor: Global Dam Watch (GDW) |
| Product and version | GRanD v1.1 (remains available) and GRanD v1.3 (adds 458 reservoirs and their dams, 7,320 records in total, per the GRanD page). GDW v1 is the successor database |
| Covers Galați County | not confirmed. The GRanD download was not located and not read. No dam in or upstream of the county was counted |
| Access | GRanD page: https://www.globaldamwatch.org/grand (HTTP 200). Database page: http://www.globaldamwatch.org/database (HTTP 200) links to the GDW download and the paper DOI 10.1038/s41597-024-03752-9 (the DOI and Nature page returned HTTP 503). The GRanD directory link was not reached; a directory page (https://www.globaldamwatch.org/directory) returned no GRanD download |
| Format and CRS | Not checked (no GRanD file was downloaded) |
| Resolution or scale | Not checked |
| Time | GRanD v1.3 is a 2019-era release (the upload path in an old link is 2019/01), not confirmed in this check |
| Size for the county | not measured |
| Licence | GRanD: not stated on the GRanD page read. GDW: the database page says "The GDW database will be updated periodically and is distributed under a free CC BY license." |
| Commercial-facing use | GRanD: unclear. GDW: CC BY allows commercial use with attribution (the licence page is the CC BY 4.0 text, not read) |
| Derived data in a public repo | GRanD: unclear. GDW: allowed with attribution under CC BY |
| Attribution text | Citation given on the GRanD page: "Lehner, B., C. Reidy Liermann, C. Revenga, C. Vörösmarty, B. Fekete, P. Crouzet, P. Döll, M. Endejan, K. Frenken, J. Magome, C. Nilsson, J.C. Robertson, R. Rodel, N. Sindorf, and D. Wisser." (full title and year not read) |

## What it would add to Land Check

- Dams and reservoirs as hydrological context. For the flood story: upstream dam presence and storage (for example a dam on the Danube upstream of Galați would matter for flood context). Not a hazard measurement.
- Layer kind: source point features as published (reference), or a grid count layer on `galati-utm35n-200m-v1`.
- `classification` null. `measurement` = reservoir or dam capacity with `unit` (for example `km3` or `MCM`, to add to LAYER_FORMAT). `observation_date` = the database version date.
- What it must NOT be read as: no dam in the database is not "no upstream control". The database may lack small dams, and Romanian dams may be missing.

## Licence quotes

> "The GDW database will be updated periodically and is distributed under a free CC BY license." (https://www.globaldamwatch.org/database)

> "Whereas the some of the foundational datasets upon which the GDW database is built ... may continue to be developed, the GOODD and GRanD datasets are fully integrated into the GDW database and thus will be discontinued." (https://www.globaldamwatch.org/database, paraphrased in part: the sentence is cut in the read; re-check)

## Unknowns

- The GRanD licence and download link (look on the GlobalDamWatch site, not reached in this check).
- Whether GRanD is discontinued in favour of GDW (the database page says the GOODD and GRanD datasets are integrated into GDW and will be discontinued). If so, the card should point to GDW.
- Dams in or upstream of Galați County. This needs the file. Not verified.
- National dam list: the Romanian national register (for example from ANAR or the Romanian dam authority) was not searched in this check.

## Evidence

- https://www.globaldamwatch.org/grand: GRanD v1.1 and v1.3 description (read 2026-12-24).
- https://www.globaldamwatch.org/database: GDW licence line and the GRanD discontinuation note (read 2026-12-24).
- https://doi.org/10.1038/s41597-024-03752-9: HTTP 503 (read 2026-12-24).
