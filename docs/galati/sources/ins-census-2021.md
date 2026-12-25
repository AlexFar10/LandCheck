# INS census 2021 (RPL 2021): population, buildings and dwellings by UAT

| Field | Value |
|---|---|
| Card id | `ins-census-2021` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `needs-permission` |
| Provider | Institutul Național de Statistică (INS / INSSE), through the census site Recensământul Populației și Locuințelor 2021 |
| Product and version | Definitive results of the 2021 census (reference date 1 December 2021), published in themed tables from May 2023. Housing and building tables were revised and re-issued in February 2026 (marked "REVIZUIT") |
| Covers Galați County | yes. Table 7.12 holds the county and 65 UATs of Galați (Galați and Tecuci municipalities, 2 towns, communes). The table has names only, no SIRUTA code column |
| Access | HTTP download, no login. Index: https://www.recensamantromania.ro/rezultate-rpl-2021/ . Population: https://www.recensamantromania.ro/rezultate-rpl-2021/rezultate-definitive-caracteristici-demografice/ . Buildings: https://www.recensamantromania.ro/rezultate-rpl-2021/rezultate-definitive-fondul-de-cladiri-de-locuit/ . Dwellings: https://www.recensamantromania.ro/rezultate-rpl-2021/rezultate-definitive-locuinte-si-conditii-de-locuit/ |
| Format and CRS | Excel (`.xls`, `.xlsx`), one table per file. No geometry. Join to boundaries by name or by SIRUTA (see card `ins-siruta-galati`) |
| Resolution or scale | By UAT (municipality, town, commune) for these tables: 1.03 (population by sex and age group), 1.05 and 1.06 (domicile, place of birth), 7.12 (buildings, dwellings, rooms, floor area). Table 1.22 reaches villages (sate). Most other tables stop at county and urban or rural residence |
| Time | Census of 1 December 2021. A single snapshot, no update cycle |
| Size for the county | Whole-country files, by HEAD: Table 7.12 `https://www.recensamantromania.ro/wp-content/uploads/2026/02/RPL2021_Tabel-7.12.xlsx` 253,259 B (downloaded and read); Table 1.03 `https://www.recensamantromania.ro/wp-content/uploads/2023/05/Tabel-1.03_1.3.1-si-1.03.2.xls` 769,536 B (not parsed) |
| Licence | none found. The census site shows no licence, terms of use or re-use statement. The INS data.gov.ro datasets (for example SIRUTA, tourism, production) are CC BY 4.0, but the census tables are not among them (search of data.gov.ro 2026-12-24 found no census dataset) |
| Commercial-facing use | unclear |
| Derived data in a public repo | unclear |
| Attribution text | none required on the pages read. Census files cite "Sursa: INS, Recensământul populației și locuințelor din anul 2021, date definitive" (wording seen in county INS tables) |

## What it would add to Land Check

- Exposure context by UAT: how many buildings and dwellings, how many people, per commune. The county total in Table 7.12 is 123,798 buildings (123,698 with conventional dwellings), 237,533 conventional dwellings (192,510 occupied), 696,759 rooms (693,316 living rooms), 11,671,826 m2 of room floor area (11,613,230 m2 living rooms). Examples: municipality of Galați 12,731 buildings and 106,225 dwellings; municipality of Tecuci 7,471 and 15,935; commune of Pechea 3,337 and 3,733.
- Layer kind: UAT-level statistics, attached to the boundary polygons as published (no grid). Context, not hazard. A zone's `measurement` could be dwellings per UAT, `unit` `dwellings`.
- It must NOT be read as a building location or footprint. There are no points or polygons, and the UAT total mixes dense towns with sparse villages. It also must not be used to infer insured value.
- By building age, wall material and floors, the census gives only county or urban/rural tables (Tables 7.8, 7.9, 7.11, 8.2), not UAT. The seismic vulnerability of the stock can only be estimated at county level from it.

## Licence quotes

No licence text was found. The only reuse statements found are in older INS publications (a search snippet, not the census site): reproduction without written authorisation of INS is prohibited, and quotation requires "citarea clară și precisă a sursei" (clear and precise citation of the source). Translation: use for explanation or justification only with a clear citation of the source. These footers were not read on the census files, so they are not a licence for the census tables.

## Unknowns

- The terms of re-use for the census tables, commercial use and publication of derived numbers in a public repository. Ask INS at rpl2021@insse.ro (address on the census site footer) and ask whether the census tables fall under the INS open-data practice (CC BY 4.0 on data.gov.ro).
- The INS site https://insse.ro fails TLS certificate verification from our server (certificate chain not verified), so its terms-of-use page could not be read. A person should read the "Termeni și condiții" page there.
- Whether any grid or point version of the census exists (INS 1 km grid). Not checked.
- Table 1.03 content for Galați UATs (the `.xls` file was not parsed).

## Evidence

- https://www.recensamantromania.ro/rezultate-rpl-2021/rezultate-definitive-caracteristici-demografice/ : table list with the breakdown of each (read 2026-12-24).
- https://www.recensamantromania.ro/rezultate-rpl-2021/rezultate-definitive-fondul-de-cladiri-de-locuit/ : Table 7.12 "Clădiri, locuințe, camere de locuit și suprafața camerelor de locuit (Județe, Municipii, orașe și comune)" (read 2026-12-24).
- Table 7.12 file (landcheck-data/scout/ins-census-2021/t712.xlsx): row "GALAȚI" 123798 / 123698 / 237533 / 192510 / 696759, 65 UAT rows (read 2026-12-24).
- https://data.gov.ro/api/3/action/package_search : INS datasets are CC-BY-4.0, none is census (2026-12-24).
