# ESDAC European Soil Database and derived maps

| Field | Value |
|---|---|
| Card id | `esdac-soils` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `needs-permission` |
| Provider | JRC European Soil Data Centre (ESDAC) |
| Product and version | European Soil Database v2.0 (vector and attributes, node 34643) and v2 Raster Library 1 km x 1 km (node 78); derived maps (not listed, not checked) |
| Covers Galați County | not confirmed. Pan-European coverage is expected; no extent could be read because ESDAC is down |
| Access | `https://esdac.jrc.ec.europa.eu/node/78`. Per search excerpts: "In order to obtain access to the GeoTIFF raster data, you will need to fill in the request form", and the database "is freely available to the public after user registration" (a request form per user). Not opened: all ESDAC pages redirect to "temporarily unavailable until 4 January" |
| Format and CRS | Raster library: 71 GeoTIFFs (excerpt). CRS not confirmed |
| Resolution or scale | 1 km raster; the vector database is 1:1,000,000 (not confirmed first-hand) |
| Time | not confirmed |
| Size for the county | not measured |
| Licence | Not confirmed. Excerpts: joint copyright of the European Commission and the European Soil Bureau Network. No licence name found |
| Commercial-facing use | unclear |
| Derived data in a public repo | unclear. The per-user download agreement seen in an excerpt (for ELSUS) bars passing data to third parties, which would also matter here if the same wording applies |
| Attribution text | Not confirmed. Excerpts: cite Panagos et al. 2022, Eur. J. Soil Sci., doi 10.1111/ejss.13315, and the ESDAC site |

## What it would add to Land Check

- Context only: soil type and texture at 1 km. Too coarse for the 200 m grid; SoilGrids (card `soilgrids`) is finer and openly licensed.
- It must NOT be read as a shrink-swell or subsidence hazard. No source read says so.

## Licence quotes

> None read first-hand. Unverified excerpts via a search tool: "this dataset can be accessed after registration"; "holds a joint copyright to the data with the European Commission".

## Unknowns

- The ESDAC licence text, commercial use, and redistribution. Ask ESDAC after 4 January; the same answer covers `elsus-v2`.
- Which derived maps exist for the county and their licence.

## Evidence

- All `esdac.jrc.ec.europa.eu` pages: HTTP 302 to "temporarily unavailable until 4 January" (read 2026-12-24).
- Search excerpts of ESDAC nodes 78 and 34643 (not opened first-hand).
