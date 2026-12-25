# data.gov.ro administrative boundary datasets (ANCPI)

| Field | Value |
|---|---|
| Card id | `datagovro-admin-limits` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable` |
| Provider | Agenția Națională de Cadastru și Publicitate Imobiliară (ANCPI), published on data.gov.ro |
| Product and version | Best match: "Unități Administrativ Teritoriale 07.03.2024" (`unitati-administrativ-teritoriale-07-03-2024`, "Corespunde versiunii 187", created 2024-05-17). Newer pointer record: "Unități Administrativ Teritoriale" (`unitati-administrativ-teritoriale-api`, modified 2026-11-18) which only links to the INSPIRE ATOM feed and an ArcGIS Hub page (see card `ancpi-inspire-au`). Older snapshots exist (2014 to 2023) |
| Covers Galați County | yes. The county polygon file has 42 features (41 counties plus București) and includes `natCode` 172, `name` GALAŢI, `localId` 1.172, area 4,464,802,022 m2 (field `Shape_Area`, in the file's projected CRS). The UAT files were not opened (see Size) |
| Access | HTTP, no login. CKAN API: `https://data.gov.ro/api/3/action/package_show?id=unitati-administrativ-teritoriale-07-03-2024`. Files (resource ids in the URLs): `Limita_administrativa_tara.zip`, `Limita_administrativa_judet.zip`, `Limita_administrativa_UAT.zip` (boundary lines), `Unitate_administrativa_tara.zip`, `Unitate_administrativa_judet.zip`, `Unitate_administrativa_UAT.zip` (polygons), `DescriereClaseObiecteCampuriSHP.xls` (field description). Base: `https://data.gov.ro/dataset/37639a5a-64d0-4682-b8ab-f7188a28ae8e/resource/<resource-id>/download/<file>`. County polygons: resource `d94e8e1a-297a-4061-ba09-85eff048a35f`, `unitate_administrativa_judet.zip`. UAT polygons: resource `7169c5ce-6a88-4fdf-8b78-03069bc09510`, `unitate_administrativa_uat.zip` |
| Format and CRS | Shapefile (zip). CRS from the .prj: `Romania_double_stereo`, Pulkovo 1942, double stereographic, centre 46 N 25 E, scale 0.99975, false origin 500000/500000, which is the Stereo 70 definition. The .prj has no EPSG code (EPSG:3844 is a likely match, not stated in the file). Reproject to EPSG:4326 or 32635 at ingest. Attribute names (county layer): `localId`, `namespace`, `versionId`, `country`, `natLevel`, `natLevName`, `natCode`, `name`, `resOfAut`, `beginVers`, `endVersion`. Names use the cedilla form (GALAŢI), not the comma-below form (Galați) |
| Resolution or scale | Vector from 1:5,000 / 1:10,000 plans (per ANCPI metadata, see card `ancpi-inspire-au`). The county layer is a detailed polygon (file is 8 MB for 42 counties) |
| Time | Shapefile DBF dated 2024-03-04, versionId for Galați 20240219123810 (2024-02-19). Published 2024-05-17. No newer shapefile snapshot on data.gov.ro; ANCPI's live INSPIRE service holds a 2025-11-13 version of the county |
| Size for the county | Measured. `Unitate_administrativa_judet.zip` 8,175,720 bytes and `Limita_administrativa_judet.zip` 4,314,582 bytes, both downloaded and opened (landcheck-data/scout/datagovro-admin-limits/). `unitate_administrativa_UAT.zip` 53,265,418 bytes and `limita_administrativa_UAT.zip` 27,902,270 bytes (sizes from the data.gov.ro record, over the 20 MB scout limit, not downloaded). Whole-country, not county-only |
| Licence | CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ (`license_id` CC-BY-4.0 in the record) |
| Commercial-facing use | allowed (CC BY 4.0) |
| Derived data in a public repo | allowed with credit and an indication of changes (CC BY 4.0) |
| Attribution text | None specified in the record. Suggested, not official: "Sursa: ANCPI, Unități Administrativ Teritoriale 07.03.2024, data.gov.ro, CC BY 4.0" |

## What it would add to Land Check

- Context: the official county outline for clipping and the UAT polygons, from a pinned, citable file with a version id (rule: record dataset IDs and dates).
- Layer kind: the source's own polygons as published; no grid values; no `classification`, `measurement` or `unit`.
- It must NOT be read as a land-parcel boundary or as free of disputes (ANCPI marks contested UAT boundaries).

## Other data.gov.ro boundary-like datasets seen

- `unitati-administrativ-teritoriale-27-07-2020`, 12-11-2020, 24-02-2021, 31-01-2023: KMZ per order, CC BY 4.0, older. The 2020 whole-country KMZ files are 94 MB to 174 MB.
- Records before 2020 use `uk-ogl` (UK Open Government Licence) as licence id, e.g. `unitati-administrative` (07.07.2016), KMZ/KML. Not checked further, older than the 2024 set.
- Search terms tried: "limite administrative", "UAT", "judete", "limite UAT", "unitati administrativ teritoriale". Only ANCPI's sets are real boundary data. `hidrografie` (ANAR) appeared but is not a boundary set.

## Licence quotes

> Record `unitati-administrativ-teritoriale-07-03-2024`: `license_title` "Creative Commons Attribution 4.0", `license_url` https://creativecommons.org/licenses/by/4.0/ . Notes: "Înlocuieşte setul de date precedent Unitaţi Administrativ Teritoriale 31.01.2023 ca urmare a actualizării acestora." ("Replaces the previous set of 31.01.2023 following its update.")

No separate data.gov.ro terms page was read for this card; the licence is the CKAN field on each record.

## Unknowns

- UAT polygon contents and the exact Galați UAT count in the shapefile (65 expected from the INSPIRE service; file not opened because it is 53 MB).
- EPSG code of the .prj (see Format).
- Credit wording (ask ANCPI, dmpsig@ancpi.ro, or data.gov.ro support).

## Evidence

- https://data.gov.ro/api/3/action/package_search (6 searches) and `package_show` for the three records above (read 2026-12-24): publisher, licence, dates, formats, file URLs, sizes.
- Downloaded `Unitate_administrativa_judet.zip` and `Limita_administrativa_judet.zip`; `ogrinfo` showed 42 polygons / 121 lines, extent, fields, Galați attributes.
