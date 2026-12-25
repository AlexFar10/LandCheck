# Natura 2000 and national protected areas (EEA, Ministry of Environment, ANANP)

| Field | Value |
|---|---|
| Card id | `protected-areas` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable-with-conditions` |
| Provider | (1) European Environment Agency (EEA), Natura 2000 data. (2) Ministerul Mediului, Apelor și Pădurilor (MMAP), "Arii naturale protejate România" on data.gov.ro. (3) ANANP (Agenția Națională pentru Arii Naturale Protejate): no download found |
| Product and version | EEA: "Natura 2000 (vector), version end 2024", published 2025-12-01, status Current. This is the newest vector version the EEA data hub showed on 2026-12-24 (earlier ones, down to 2010, are listed as superseded). Tabular companion: end 2024 rev. 01, published 2026-03-05. MMAP: `AriiNaturaleProtejate.gpkg`, record modified 2025-05-12 |
| Covers Galați County | not confirmed from the files. Neither file could be opened (see Size). The MMAP description says the set holds "toate cele 1578 de arii naturale protejate" of Romania. Secondary sources (a web search, not the datasets) put these sites in or touching the county: ROSPA0071 Lunca Siretului Inferior, ROSCI0162 Lunca Siretului Inferior, ROSCI0072 Sand dunes at Conachi, Parcul Natural Lunca Joasă a Prutului Inferior (HG 2151/2004, Galați County), and a ROSCI Râul Prut (code reported as ROSCI0213 in one source). The codes disagree between sources, so treat them as leads |
| Access | EEA: no login. Vector download https://sdi.eea.europa.eu/data/91357f39-7866-41ce-b447-43905c364ec8 , DOI https://doi.org/10.2909/91357f39-7866-41ce-b447-43905c364ec8 , WMS https://bio.discomap.eea.europa.eu/arcgis/services/ProtectedSites/Natura2000Sites/MapServer/WMSServer?request=GetCapabilities&service=WMS . MMAP: https://data.gov.ro/dataset/arii-naturale-protejate-romania (file https://data.gov.ro/dataset/15b60f2a-120b-4ebb-9db1-bd4be44538ce/resource/ae8e8f8a-ade9-4627-9779-c2611dbbee19/download/ariinaturaleprotejate.gpkg ). ANANP site https://ananp.gov.ro returned HTTP 503 |
| Format and CRS | EEA: Shapefile and GeoPackage (CRS not read; the EEA file name `eea_v_3035_100_k_natura2000_p_2024_v01_r00` suggests EPSG:3035, scale 1:100,000). MMAP: GeoPackage (CRS not read) |
| Resolution or scale | EEA: the file name says 1:100,000 ("100_k"). MMAP: "cel mai complet și detaliat set de date oficial al limitelor ariilor naturale protejate" (the most complete and detailed official set of protected-area boundaries), scale not stated |
| Time | EEA: reporting status end 2024, updated about once a year. MMAP: snapshot of 2025 |
| Size for the county | EEA: not measured, `sdi.eea.europa.eu` answered HTTP 503 or 403 to every request from our server on 2026-12-24, and the catalogue record could not be read. MMAP: 75,522,048 bytes (whole country, from the data.gov.ro record), over the 20 MB limit, not downloaded. A remote read with GDAL failed on that host |
| Licence | EEA: CC BY (EEA copyright notice: "EEA materials are published under the CC-BY license", CC BY 4.0). A search snippet of the EEA catalogue record also says CC BY 4.0 (not read directly). MMAP: CC BY 4.0 on the data.gov.ro record |
| Commercial-facing use | allowed. EEA: "free of charge, for commercial or non-commercial purposes" (as read through a page summary; confirm on the EEA page) |
| Derived data in a public repo | allowed with credit (CC BY). EEA excludes third-party content from its permission |
| Attribution text | EEA gives no fixed wording: the EEA must be "always acknowledged as the original source" in each copy. Suggested, not official: "Natura 2000 data, European Environment Agency (EEA), version end 2024, CC BY 4.0, https://doi.org/10.2909/91357f39-7866-41ce-b447-43905c364ec8" and "Arii naturale protejate România, Ministerul Mediului, Apelor și Pădurilor, CC BY 4.0" |

## What it would add to Land Check

- Context only: whether a parcel lies inside or next to a Natura 2000 site or a national protected area. These can restrict building or works, and some are on the Siret and Prut floodplains.
- Layer kind: the source's own polygons as published. Context layer, no hazard measurement. A zone's `classification` would be the designation (SCI, SPA, natural park, nature reserve), `measurement` and `unit` empty.
- It must NOT be read as a hazard. "Inside a protected area" does not mean more or less risk. A polygon's absence does not mean there is no environmental restriction (national areas not reported, boundary updates).

## Other sources checked

- `arii_protejate` "Arii Protejate de interes național (CDDA)" on data.gov.ro, an XLS list of 572,416 B under `uk-ogl` (https://data.gov.ro/pages/licence ), the national designated-areas list. Not opened.
- ANANP's own site (https://ananp.gov.ro, https://www.ananp.gov.ro) returned 503 or did not respond. No ANANP geoportal or download was found by search. The MMAP record above is the official national boundary set.

## Licence quotes

> "EEA materials are published under the CC-BY license" ... "free of charge, for commercial or non-commercial purposes" ... "the EEA is always acknowledged as the original source of the material." ... "The above-mentioned permissions do not apply to content supplied by third parties." (EEA legal notice, https://www.eea.europa.eu/en/about/legal-notice , read through a page summary, 2026-12-24.)

> "Licență: Creative Commons Attribution 4.0" (data.gov.ro record `arii-naturale-protejate-romania`, `license_id` CC-BY-4.0).

## Unknowns

- Whether the EEA and MMAP files contain features in Galați County, and their CRS and attributes. A person must download the files (EEA vector zip; MMAP 75 MB) and filter them with the county polygon. The EEA service was unavailable from our server on the day.
- The `sdi.eea.europa.eu` catalogue record's own licence and constraints text, and the file size.
- The official Natura 2000 site list for the county (codes). Check ROSCI0105, ROSCI0162, ROSCI0213, ROSPA0071 against the downloaded data.
- Whether ANANP publishes its own spatial data (the custodian of many sites).

## Evidence

- https://www.eea.europa.eu/en/datahub/datahubitem-view/6fc8ad2d-195d-40f4-bdec-576e7d1268e4 : versions, dates, formats, download, WMS and DOI links (read 2026-12-24, through a page summary).
- https://www.eea.europa.eu/en/about/legal-notice : CC BY and re-use terms (read 2026-12-24, through a page summary).
- https://data.gov.ro/api/3/action/package_show?id=arii-naturale-protejate-romania : CC-BY-4.0, one GeoPackage of 75,522,048 bytes, 1,578 areas (read 2026-12-24).
- HEAD request on the MMAP file: HTTP 200, `Accept-Ranges: bytes`, no `Content-Length` header (2026-12-24).
- Web search for sites in Galați County, with EUNIS and Kohesio pages: site codes above (2026-12-24, secondary).
