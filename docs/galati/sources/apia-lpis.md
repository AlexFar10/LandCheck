# APIA LPIS (physical blocks, declared agricultural parcels, land-use categories)

| Field | Value |
|---|---|
| Card id | `apia-lpis` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable-with-conditions` |
| Provider | Agenția de Plăți și Intervenție pentru Agricultură (APIA) |
| Product and version | Three open-data layers on data.gov.ro, each in a 2025 and a 2026 version (2026 records modified 2026-11-20 and 2026-12-17): "Parcele de Referință 2026 – Blocuri fizice APIA" (physical blocks), "Parcele agricole declarate de fermieri ... (IPA)" (parcels declared by farmers in the single payment application), "Categorii de folosință teren agricol (TA, PP, CP) APIA LPIS 2026" (arable, permanent grassland, permanent crops). Also an INSPIRE WMS "LPIS referință" for 2024 (see Access) |
| Covers Galați County | not confirmed. These are national layers with county and SIRUTA fields, so Galați should be inside. The files are about 1 GB, over the 20 MB limit, and could not be read remotely, so no Galați feature was seen |
| Access | HTTP download from data.gov.ro, no login. Physical blocks 2026: https://data.gov.ro/dataset/195df78f-1aa8-43e3-9f52-ed26f8972e65/resource/a8747e2a-879d-4ef2-bd81-8e2df307289f/download/strat_referinta_2026.zip . Declared parcels 2026: https://data.gov.ro/dataset/aa9ed44e-26aa-4213-b439-c9ba2bb65b5c/resource/5bdb5583-1e27-415a-b482-368deebe3500/download/ipa_parcele_2026.zip . Land-use categories 2026: https://data.gov.ro/dataset/cf97bdf9-9550-4e69-b47c-9ecef8f092d2/resource/efff110d-20f8-42cf-8860-408127a9ef1e/download/categorii_de_folosinta_2026.zip . WMS: a search-result copy of an INSPIRE catalogue record gives `https://inspire.apia.org.ro/network/rest/services/INSPIRE/LPIS_referinta_2024/MapServer/exts/InspireView/service?VERSION=1.3.0&SERVICE=WMS&REQUEST=GetCapabilities` (CRS EPSG:3844). That host did not answer from our server on 2026-12-24 (connection timed out), so the WMS and its terms were not read. No WFS was found |
| Format and CRS | Shapefile in a zip (CRS not read; the WMS record says Stereo 70) |
| Resolution or scale | Parcel and block polygons. Scale not stated |
| Time | Yearly, per campaign (2025 and 2026 versions exist). The 2026 declared-parcels layer was modified 2026-12-17 |
| Size for the county | Whole-country files, from the data.gov.ro records (bytes): blocks 2026 1,033,941,420 (2025: 1,123,692,188); declared parcels 2026 1,491,333,223 (2025: 1,614,224,679); land-use categories 2026 1,032,466,609. Not downloaded. A county extract would need the whole zip or a filter on the `SIRUTA` or county field |
| Licence | CC BY 4.0 on all three records (`license_id` CC-BY-4.0): https://creativecommons.org/licenses/by/4.0/ |
| Commercial-facing use | allowed (CC BY 4.0) |
| Derived data in a public repo | allowed with credit and an indication of changes (CC BY 4.0). The layers are reduced for privacy, so republishing a county subset does not expose farmers |
| Attribution text | none given by APIA on the records read. Suggested, not official: "Sursa: Agenția de Plăți și Intervenție pentru Agricultură (APIA), LPIS, CC BY 4.0" |

## Fields

- Blocks: "blocul fizic, categoria de folosinţă principală, categoria de folosinţă secundară, judeţul, denumirea unității administrativ-teritoriale (UAT), codul SIRUTA, suprafața determinata" (translation: physical block, main and secondary land-use category, county, UAT name, SIRUTA code, determined area).
- Declared parcels: "județul, codul SIRUTA al unității administrativ-teritoriale (UAT), categoria de folosință a terenului și suprafața declarată" (county, SIRUTA, land-use category, declared area). The description says no information that could identify farmers is included (GDPR).
- Land-use categories: TA arable, PP permanent grassland, CP permanent crops.

## What it would add to Land Check

- Context for agricultural insurers: the agricultural land cover and block boundaries, to say how much of a risk cell is arable land, grassland or orchard, and to place crop exposure.
- Layer kind: the source's own polygons as published, or a grid layer on `galati-utm35n-200m-v1` (share of arable land per 200 m cell). Context and exposure layer, no hazard measurement. A zone's `classification` would be the land-use category (TA, PP, CP).
- It must NOT be read as crop type, crop damage, or ownership. It shows declared and eligible agricultural land for subsidies. Land not declared to APIA is missing, and a block is not a legal parcel.

## Licence quotes

> Licence: Creative Commons Attribution 4.0 (data.gov.ro records `parcele_de_referinta_blocuri_fizice_apia_2026`, `parcele_agricole_agionline_apia_2026`, `cat_fol_apia_2026`).

> "Respectă standardele UE pentru geoinformații agricole (INSPIRE) și permite identificarea precisă a fiecărui bloc fizic în scopul monitorizării și gestionării subvențiilor agricole." Translation: "It follows the EU standards for agricultural geo-information (INSPIRE) and allows precise identification of each physical block for monitoring and managing agricultural subsidies."

## data.gov.ro records used for the category meanings (opened 2026-12-25)

Both are CKAN records on data.gov.ro, licence `CC-BY-4.0`, read through `https://data.gov.ro/api/3/action/package_show?id=<id>`.

1. `parcele_de_referinta_blocuri_fizice_apia_2026` (dataset `195df78f-1aa8-43e3-9f52-ed26f8972e65`, resource `a8747e2a-879d-4ef2-bd81-8e2df307289f`, file `strat_referinta_2026.zip`, 1,033,941,420 B, file modified 2026-11-17, record modified 2026-11-20). It lists the fields "categoria de folosinţă principală" and "categoria de folosinţă secundară" and does not define any category code.
2. `cat_fol_apia_2026` (dataset `cf97bdf9-9550-4e69-b47c-9ecef8f092d2`, resource `efff110d-20f8-42cf-8860-408127a9ef1e`, file `categorii_de_folosinta_2026.zip`, 1,032,466,609 B, file modified 2026-11-19, record modified 2026-11-20). Its description gives the three categories, quoted word for word:
   - "TA – Teren arabil (Arable land): suprafețe cultivate cu culturi anuale sau aflate în rotația culturilor, inclusiv terenuri pârloagă;"
   - "PP – Pajiști permanente (Permanent grassland/pasture): suprafețe utilizate permanent (≥5 ani) pentru vegetație erbacee naturală sau cultivată, destinate pășunatului sau cositului;"
   - "CP – Culturi permanente (Permanent crops): terenuri ocupate pe termen lung (≥5 ani) de plantații agricole precum livezi, vii sau arbuști fructiferi."

Neither record mentions the code `PA`, which occurs in the main-category field of the blocks file. `PA` has no published meaning in these records, so Land Check leaves those blocks out and counts them.

## Unknowns

- That Galați features exist in each layer and their attributes and CRS. A person must download one zip (about 1 GB) and filter by county.
- The APIA WMS terms and whether it is online. `inspire.apia.org.ro` timed out. Check from another network, or ask APIA.
- Whether the "IPA" (declared parcels) layer, which is a year-specific declaration, is meant for reuse the same way as the reference layer. The record says CC BY 4.0.
- Whether the 2026 version is complete (records were modified as late as 2026-12-17).

## Evidence

- https://data.gov.ro/api/3/action/package_show?id=parcele_de_referinta_blocuri_fizice_apia_2026 : CC-BY-4.0, field list, 1,033,941,420 B (read 2026-12-24).
- https://data.gov.ro/api/3/action/package_show?id=parcele_agricole_agionline_apia_2026 : CC-BY-4.0, field list, 1,491,333,223 B (read 2026-12-24).
- https://data.gov.ro/api/3/action/package_show?id=cat_fol_apia_2026 : CC-BY-4.0, categories TA, PP, CP (read 2026-12-24).
- HEAD request on the blocks zip: HTTP 200 with `Accept-Ranges: bytes` and no `Content-Length`. A remote GDAL read of the zip failed (2026-12-24).
- Connection to the APIA INSPIRE host timed out (2026-12-24). The WMS address comes from a web-search summary of an INSPIRE catalogue record, not read directly.
