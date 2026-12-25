# ANCPI INSPIRE Administrative Units (county and UAT boundaries)

| Field | Value |
|---|---|
| Card id | `ancpi-inspire-au` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable` |
| Provider | Agenția Națională de Cadastru și Publicitate Imobiliară (ANCPI), contact in the service metadata: dmpsig@ancpi.ro |
| Product and version | INSPIRE theme Administrative units, dataset id `RO.ANCPI / AU.AdministrativeUnits`, product of the RELUAT project. The county record read has `versionId` 20251113145310 (2025-11-13); the download zip was last modified 2026-05-20 |
| Covers Galați County | yes. Layer "Administrative unit 2nd Order" holds county `nationalCode` 172 (Galați), one polygon, extent 27.227 to 28.211 E, 45.391 to 46.163 N (9,236 vertices). Layer "3rd Order" holds 65 UATs under `1.172`, and their SIRUTA codes equal the INS SIRUTA 2026 list exactly (see card `ins-siruta-galati`). Whole-country WMS extent: 20.26 to 29.72 E, 43.62 to 48.27 N |
| Access | No login. (1) ATOM download service: `https://geoportal.ancpi.ro/inspiredownload/rest/directories/arcgisforinspire/AU/AU_Download_MapServer/Main_ATOM_AU.xml`, dataset feed `.../AU_Dataset.xml`, one file: File Geodatabase zip `https://geoportal.ancpi.ro/download_files/inspire/au/au.zip`. (2) WMS 1.3.0 view service: `https://geoportal.ancpi.ro/inspireview/rest/services/AU/AU_View/MapServer/exts/InspireView/service?SERVICE=WMS&REQUEST=GetCapabilities`. (3) The ArcGIS REST endpoint behind it answers anonymous queries: `https://geoportal.ancpi.ro/inspireview/rest/services/AU/AU_View/MapServer` (capabilities "Map,Query,Data", max 1000 records, layers 2 to 7 = polygons 6th to 1st order, 9 to 14 = lines). This REST endpoint is not listed in the INSPIRE metadata, so it may change. **No WFS** was found: the metadata lists only the ATOM feed and the WMS. The portal home page at `geoportal.ancpi.ro` says (in Romanian) the geoportal "este în reconstrucție" (is being rebuilt) and public access "va fi anunțat în curând" (will be announced soon), yet the services above answered on 2026-12-24 |
| Format and CRS | File Geodatabase (zip) in EPSG:4258 (ETRS89 geographic). REST query can return GeoJSON with `outSR=4326` (tested for the Galați county polygon and the 65 UATs) |
| Resolution or scale | Vector from 1:5,000 and 1:10,000 plans (collected 2005 to 2006), revised 2010 to 2012 under RELUAT (from the metadata). Metadata also says the data are "în curs de actualizare" (being updated) because of contested boundaries; contested ones are marked |
| Time | Metadata dates 2012-12-09 (publication), 2016-12-07 (revision). Feed updated 2026-05-20. The data.gov.ro record of the same set was modified 2026-11-18 ("actualizat periodic") |
| Size for the county | au.zip, whole country: 46,401,132 bytes by HEAD (over the 20 MB scout limit, not downloaded). County polygon via REST as GeoJSON: 368,354 bytes. 65 UAT polygons: 1,633,964 bytes. Both inspected |
| Licence | CC BY 4.0, declared in the ATOM feed `<rights>`: https://creativecommons.org/licenses/by/4.0/deed.ro . The WMS `<Fees>` says the same URL. The data.gov.ro record says the dataset "are atașată o licență deschisă (CC BY 4.0)" |
| Commercial-facing use | allowed (CC BY 4.0, no NonCommercial term) |
| Derived data in a public repo | allowed with credit (CC BY 4.0 allows sharing and adapting, with indication of changes) |
| Attribution text | ANCPI gives no wording that was found. Suggested, not official: "Sursa: Agenția Națională de Cadastru și Publicitate Imobiliară (ANCPI), Unități administrativ-teritoriale (INSPIRE), CC BY 4.0". Confirm with ANCPI |

## What it would add to Land Check

- Context: the official county outline (use it as the clip mask) and the 65 UAT polygons for search and summaries.
- Layer kind: the source's own polygons as published, no grid values. No `classification`, `measurement` or `unit`.
- It must NOT be read as complete or final: ANCPI says the vectors are being updated and contested boundaries exist. Boundaries are administrative, not land-parcel limits.

## Licence quotes

> `<rights>https://creativecommons.org/licenses/by/4.0/deed.ro</rights>` (ATOM feed, Main_ATOM_AU.xml, dataset AU_Dataset.xml)

> WMS: `<Fees>https://creativecommons.org/licenses/by/4.0/</Fees>` and `<AccessConstraints>Limitations on public access: intellectual property rights - Article 13(1)(e) of Directive 2007/2/EC</AccessConstraints>`

> CSW metadata (https://geoportal.gov.ro/metadata_manager_v2/csw, record `{58A5960D-901A-47E4-9CEA-FB6F29D15E64}`): "otherRestrictions INSPIRE_Directive_Article13_1e", "otherRestrictions deed.ro".

> data.gov.ro record "Unități Administrativ Teritoriale" (unitati-administrativ-teritoriale-api): "Astfel, setul de date Unități Administrativ Teritoriale se accesează prin intermediul unui API, are atașată o licență deschisă (CC BY 4.0) și este actualizat periodic, frecvența actualizării este dată de modificările survenite." / English: "So the UAT dataset is accessed through an API, has an open licence attached (CC BY 4.0), and is updated periodically; the update frequency follows the changes that occur."

> Same record: "Informațiile conținute în acest set de date sunt oficiale, conform art. 11, alin. 4 și 5 din Legea nr.7/1996 a cadastrului și publicității imobiliare" / "The information in this dataset is official, under Article 11, paragraphs 4 and 5 of Law 7/1996 on cadastre and real estate publicity."

No separate "terms of use" page in Romanian was found; the licence is stated in the service metadata and on data.gov.ro. The "Article 13(1)(e)" line in the WMS is the INSPIRE intellectual-property exception label and sits beside the CC BY declaration; ask ANCPI if the two should be read together.

## Unknowns

- Official credit wording (ask dmpsig@ancpi.ro).
- Whether the REST MapServer endpoint is a supported public service, and whether it survives the "reconstruction" announced on the portal home page. The ATOM zip and data.gov.ro files are the stable routes.
- The zip's layer names and its match to the REST layers were not checked (zip not downloaded).
- No WFS: confirmed absent from the metadata only, not by probing every URL.

## Evidence

- ATOM main feed and dataset feed (URLs above): CC BY rights, one gdb zip of 46,401,132 bytes, WGS extent (read 2026-12-24).
- WMS GetCapabilities (62 KB): service title "INSPIRE View Service - Administrative units - Annex I", layers "Administrative boundary" 1st to 6th order and `AU.AdministrativeUnit`, Fees and AccessConstraints (read 2026-12-24).
- https://geoportal.ancpi.ro/inspireview/rest/services/AU/AU_View/MapServer?f=pjson and `/7`, `/6`, `/5` queries: anonymous access, fields, county 172 geometry and 65 UAT query (downloads in landcheck-data/scout/ancpi-inspire-au/).
- CSW record for `{58A5960D-901A-47E4-9CEA-FB6F29D15E64}`: provenance text, dates, restrictions.
- https://geoportal.ancpi.ro/: reconstruction notice.
- https://data.gov.ro/dataset/unitati-administrativ-teritoriale-api: description and licence.
