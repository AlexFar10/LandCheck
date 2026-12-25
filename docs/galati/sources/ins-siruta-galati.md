# INS SIRUTA nomenclature, Galați County UATs

| Field | Value |
|---|---|
| Card id | `ins-siruta-galati` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable` |
| Provider | Institutul Național de Statistică (INS), published on data.gov.ro |
| Product and version | "SIRUTA_s1 2026" (`siruta_s1-2026`, created 2026-07-24, modified 2026-08-11), "an de referință 2026". Also on the portal: SIRUTA 2025, SIRUTA_an 2025, and older years |
| Covers Galați County | yes. County row: SIRUTA `172`, "JUDEŢUL GALAŢI", `JUD` 17, `NUTS` RO224. 250 rows carry `NUTS`=RO224: 1 county, 65 UATs (`NIV`=2), 184 localities (`NIV`=3) |
| Access | HTTP, no login. CSV: `https://data.gov.ro/dataset/721c9059-5f87-4c79-9854-a1d5c18f58d5/resource/dac903f0-32b5-489a-89e7-2c80d96cf68d/download/siruta_s1_2026.csv`. Methodology (Word): `.../resource/23602d4a-66d9-4ec6-b4fa-3291975d9b7f/download/metodologie.doc`. Legend (XML): `https://data.gov.ro/dataset/06950cb3-41b7-48b8-91bb-4a329786d178/resource/8d5d8a77-d8bf-425d-a9f9-2514d751e84e/download/legenda-siruta.xml`. Record: `https://data.gov.ro/api/3/action/package_show?id=siruta_s1-2026` |
| Format and CRS | CSV, semicolon-separated, UTF-8 with BOM, CRLF. Columns `SIRUTA;DENLOC;CODP;JUD;SIRSUP;TIP;NIV;MED;REGIUNE;FSJ;NUTS;LAU`. No geometry. Names use cedilla letters (Ţ, Ş) and upper case |
| Resolution or scale | Not spatial. Three levels: county, UAT, locality |
| Time | Reference year 2026, update cycle yearly (with an "S1" mid-year edition for 2026 and 2024) |
| Size for the county | Whole country CSV: 892,897 bytes (record) and 16,978 data rows, downloaded and read. Galați part: 250 rows |
| Licence | CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ (`license_id` CC-BY-4.0 in the record) |
| Commercial-facing use | allowed (CC BY 4.0) |
| Derived data in a public repo | allowed with credit and an indication of changes (CC BY 4.0) |
| Attribution text | None specified in the record. Suggested, not official: "Sursa: Institutul Național de Statistică, SIRUTA 2026 (data.gov.ro), CC BY 4.0" |

## Counts from the file (`NUTS`=RO224, `NIV`=2)

| Type (`TIP`) | Meaning (legend) | Count |
|---|---|---|
| 1 | Municipiu reședință de județ | 1 (75098 MUNICIPIUL GALAŢI) |
| 4 | Municipiu, altul decât reședința de județ | 1 (75203 MUNICIPIUL TECUCI) |
| 2 | Oraș ce aparține de județ, altul decât reședința de județ | 2 (75338 ORAŞ BEREŞTI, 75472 ORAŞ TÂRGU BUJOR) |
| 3 | Comună | 61 |
| | Total UATs | 65 |

So 2 municipalities, 2 towns, 61 communes. Every UAT row has `LAU` = `RO_<SIRUTA>`. The 65 SIRUTA codes equal exactly (no extras, none missing): (a) the 65 `nationalCode` values of the ANCPI INSPIRE UAT layer under county 172, (b) the 65 GISCO LAU 2024 ids `RO_<SIRUTA>` for Galați, and (c) in count and type only, the OSM county relation's 65 subareas (61 communes, 2 municipalities, 2 towns; names not compared one by one). The 184 localities (`NIV`=3) are by `TIP`: 61 commune seats (22), 117 other villages (23), 2 municipality seats (9), 2 town seats (17) and 2 villages of towns (19).

## What it would add to Land Check

- Context: the authoritative list of UATs and their codes, for search, summaries and joining the boundary layers (ANCPI `nationalCode`, GISCO LAU id, OSM) on one key.
- No layer: no `classification`, `measurement` or `unit`. Names are for matching; the key is the SIRUTA code.
- It must NOT be used as a boundary and carries no geometry. Codes change when UATs are created or merged, so pin the year (2026 file).

## Licence quotes

> Record `siruta_s1-2026`: `license_title` "Creative Commons Attribution 4.0", `license_url` https://creativecommons.org/licenses/by/4.0/ ; notes: "Registrul unitatilor administrativ-teritoriale ale României, organizat ierarhic pe trei nivele: judet, unitati administrativ teritoriale (municipii, orase, comune) si localitati - an de referinta 2026" ("Register of the administrative-territorial units of Romania, organised in three levels: county, administrative-territorial units (municipalities, towns, communes) and localities, reference year 2026").

No INS terms page was read; the licence is the CKAN field on the record.

## Unknowns

- Credit wording INS wants (ask INS or data.gov.ro).
- The `LAU` and `NUTS` columns' own definition was not found in the legend (the legend text lists "NUTS3 Nivelurile Unităților Administrativ Teritoriale").
- Whether the S1 file is the final 2026 edition; a full-year 2026 record had not appeared yet (the 2025 full-year edition, `siruta_an-2025`, appeared on 2026-01-20).

## Evidence

- https://data.gov.ro/api/3/action/package_search?q=SIRUTA and `package_show` for `siruta_s1-2026`, `siruta-2025`, `siruta_an-2025` (read 2026-12-24).
- Downloaded CSV, legend XML and methodology .doc to landcheck-data/scout/ins-siruta-galati/; counted rows with a Python script reading the CSV only.
- Cross-checks: ANCPI REST query (65 UATs, codes equal), GISCO LAU 2024 CSV (65 ids match).
