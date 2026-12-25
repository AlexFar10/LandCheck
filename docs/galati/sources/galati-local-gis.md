# Galați local GIS and planning sources (County Council, city halls, ISU risk plan)

| Field | Value |
|---|---|
| Card id | `galati-local-gis` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `needs-permission` |
| Provider | Consiliul Județean Galați (cjgalati.ro); Primăria Municipiului Galați (primariagalati.ro); Primăria Municipiului Tecuci (primariatecuci.ro); Inspectoratul pentru Situații de Urgență "General Eremia Grigorescu" al județului Galați (ISU) |
| Product and version | County Council decision no. 133 of 29 May 2025 approving the "Plan de analiză și acoperire a riscurilor" (PAAR) of the county, replacing decision 139 of 25 April 2024. PATJ Galați (county spatial plan) study PDFs. PUG of Galați municipality (approved by HCL 62 of 26.02.2015, rectified by HCL 465/2019, valid 10 years). Two web map viewers |
| Covers Galați County | yes. PAAR and PATJ cover the whole county. The PUG covers the city of Galați. The Tecuci viewer covers Tecuci |
| Access | No login for any of these. PAAR PDF: https://cjgalati.ro/wp-content/uploads/2025/05/hot133a-290525.pdf . PATJ page with its study PDFs: https://cjgalati.ro/patjgalati/ (sections 3 and 4 final: https://cjgalati.ro/images/stories/formulare/forma-finala-sect-3-4.pdf ; PATJ modification Sept 2013: https://cjgalati.ro/images/stories/formulare/modificare-patj-sep-2013.pdf ). PUG report: https://primariagalati.ro/portal/act/puz/final/pug/rap_inf.pdf . County web map "Harta Județului Galați": https://galati-county.map2web.eu/ ; "Harta Digitală Tecuci": https://tecuci-city.map2web.eu/ (both Map2Web JavaScript viewers). The city hall homepage links a consultation on the preliminary proposals of a new PUG (an update is under way) |
| Format and CRS | PDF only. In the PAAR, the maps are single raster pages inside the PDF. No shapefile, WMS or WFS was found on any of the three sites. The Map2Web viewers show maps but the pages read offer no download or service address |
| Resolution or scale | PAAR maps: thematic county sketch maps, no scale or CRS read. PATJ: planning scale not stated. PUG: not read beyond the report |
| Time | PAAR 2025 (yearly approval cycle: the 2024 version was replaced). PATJ studies dated 2013 to 2014. PUG 2015, with the 10-year validity ended in February 2026 |
| Size for the county | PAAR 13,022,877 B, 276 pages (downloaded and read). PATJ sections 3 and 4 final 1,959,587 B (downloaded, text read). PATJ section 3 1,421,912 B and the 2013 modification 5,409,990 B (HEAD only). PUG report 1,317,339 B (HEAD only) |
| Licence | none stated on the pages or in the PDFs read. The PAAR maps carry the header "NESECRET" ("Exemplar unic") |
| Commercial-facing use | unclear |
| Derived data in a public repo | unclear |
| Attribution text | none requested |

## What the ISU risk plan (PAAR) contains

Annex list, quoted from the PAAR text: "Anexa nr. 11 Harta cu alunecări de teren; Anexa nr. 12 Harta cu surse risc major; Anexa nr. 13 Harta cu risc la inundații; Anexa nr. 14 Harta cu riscuri biologice; Anexa nr. 15 Harta cu incendii pădure; Anexa nr. 16 Harta administrativă a județului Galați." (the annex numbering in the list and the map headings differ by one in the PDF text.)

| Hazard | In the PAAR |
|---|---|
| Flood | Map "Harta cu risc la inundații" (raster page), headed "Zone de risc potențial la inundații" and "Zone mlăștinoase". Text section on floods and flood-defence works, by river and UAT |
| Landslide | Map "Harta cu alunecările de teren". Table of 20 UATs with landslide potential from Law 575/2001 (PATN section V): primary or reactivated, potential "scăzut" or "ridicat". High potential: Berești town, Bălășești, Berești-Meria, Cavadinești, Suceveni (and Valea Mărului "scăzut - ridicat"). Pechea: low, reactivated. Municipality of Galați: low, reactivated |
| Earthquake | Text only, no map. "unitățile administrativ - teritoriale din județul Galați sunt amplasate în zone pentru care intensitatea seismică, este VIII (exprimată în grade MSK)". Translation: all the county's UATs lie in a zone of seismic intensity VIII (MSK) |
| Industrial / technological | Map "Harta cuprinzând amplasarea obiectivelor care constituie surse de risc major" (sites of major risk, with a list: S.C. Liberty S.A. Galați, S.C. Linde Gaz România S.R.L. acetylene and oxygen plants, S.C. City Gas S.R.L., S.C. Unicom Oil Terminal S.A., water companies of Tecuci and Galați and others). Text tables of SEVESO operators and their stored substances (locality, street, number, substance, storage mode) |
| Others | Biological risks map, forest-fire map, administrative map |

## What it would add to Land Check

- Context: UAT-level labels (landslide potential, seismic intensity) and a list of named major-risk sites. All are already known from official national sources (Law 575/2001, P100) and are repeated here by a local authority.
- Layer kind: if used, the source's own text turned into per-UAT attributes (a context layer on the UAT polygons from card `ancpi-inspire-au`). The maps are raster images with no CRS, so they cannot be turned into zones without georeferencing and digitising by hand, which would be Land Check's own interpretation.
- It must NOT be read as a hazard zoning at parcel scale. The landslide list marks whole UATs, not unstable slopes. A UAT absent from the landslide table is not "safe". The flood map in the PAAR is a coarse sketch. Use ANAR flood-hazard maps for flood zones (separate cards).
- PATJ and PUG: useful as documents. The land-use and zoning maps for Galați city are not available as data from the pages read.

## Licence quotes

No licence or reuse clause was found. The PAAR is a county council decision annex published on the council website. The maps have no stated terms, and the document marks itself "NESECRET" (unclassified).

## Unknowns

- Whether CJ Galați, Primăria Galați or ISU Galați can give the PAAR, PATJ or PUG maps as vector files (shapefile or DWG), and under what terms. Ask the county council (Direcția pentru Amenajarea Teritoriului și Urbanism) and the city hall urbanism service. A written permission is needed before publishing any digitised map in a public repository.
- What the Map2Web viewers offer: layers, an export, a service address. Not found. Ask the operators through the council and Tecuci city hall.
- ISU Galați's own site. `isugalati.ro` and `www.isugalati.ro` did not respond, so the ISU's publication terms for the PAAR could not be read.
- The scale and CRS of the PAAR map pages (raster, not examined page by page).
- Any PUG zoning geodata (Galați city hall, urbanism service). The new PUG is under consultation.

## Evidence

- https://cjgalati.ro/wp-content/uploads/2025/05/hot133a-290525.pdf : decision text, annex list, landslide table, seismic intensity VIII, SEVESO and major-risk map labels (read 2026-12-24, text extracted with Ghostscript).
- https://cjgalati.ro/patjgalati/ : list of PATJ study PDFs (read 2026-12-24).
- https://cjgalati.ro/ , https://primariagalati.ro/ , https://primariatecuci.ro/ : home pages and links to the Map2Web viewers, the PUG consultation and the noise-map page (read 2026-12-24).
- https://galati-county.map2web.eu/ , https://tecuci-city.map2web.eu/ : viewer pages load (HTTP 200), no download found (2026-12-24).
