# ANAR hydrography datasets (river network, reservoirs, dams, dikes, monitoring sections)

| Field | Value |
|---|---|
| Card id | `anar-hydro-data` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable-with-conditions` |
| Provider | Administrația Națională "Apele Române" (ANAR) |
| Product and version | Dataset "Hidrografie" on data.gov.ro (modified 2026-09-16). The same layers on the ANAR open-data hub, items modified 2025-10-24 to 2025-11-18. The shapefile metadata of the reservoirs layer shows it was copied from ANAR's SDE database on 2025-02-12 |
| Covers Galați County | yes, for the layers read. National files with a `judet` field. Records with `judet` = GL: dams (Baraje) 41 of 2,203; storage lakes (Lacuri de acumulare) 47 of 1,933; dikes (Diguri) 73 of 3,063; natural lakes (Lacuri naturale) 0 of 387. Examples of dams tagged GL: Antohești (river Berheci), Băleni (Suhurlui), Blânzi I and II (Tăploani), Brateș - Crescătorie (Chineja). Records that span several counties may carry another `judet` value, so the counts may be incomplete. River network and sub-basin layers were not opened (size) |
| Access | HTTP download, no login. data.gov.ro dataset https://data.gov.ro/dataset/hidrografie (CKAN id `hidrografie`). Hub: https://anar-open-data-rowater.hub.arcgis.com/ with a DCAT feed at https://anar-open-data-rowater.hub.arcgis.com/api/feed/dcat-us/1.1.json (39 items). Hub items also expose ArcGIS FeatureServer, CSV and shapefile downloads, for example Baraje: https://services.arcgis.com/c4e24hA5WVCPTrxV/arcgis/rest/services/HY_baraje/FeatureServer |
| Format and CRS | Shapefile in a zip, EPSG:3844 (Pulkovo 1942(58) / Stereo 70). Dams are points, reservoirs polygons, dikes 3D lines. Hub copies add CSV, FeatureServer and a WMTS for the river network |
| Resolution or scale | River network and lakes: "Harta hidrografică a României, scara 1:100.000" with additions (from the hub description). Dams and dikes: no scale stated |
| Time | Snapshot of the national water cadastre, 2025. Update cycle not stated |
| Size for the county | Whole-country zips, from the data.gov.ro record (bytes): basins 2,559,419; sub-basins 16,436,194; dikes 2,756,496; natural lakes 577,904; storage lakes 3,338,075; river courses 160,142,454; river segments 161,267,915; dams 177,732; confluences and springs 1,107,787; monitoring sections (separate dataset) 611,610. Dams, storage lakes, dikes, natural lakes and monitoring sections were downloaded and read. The two river files are over the 20 MB limit and were not downloaded |
| Licence | CC BY 4.0 on the data.gov.ro records (`hidrografie`, `instalatii-de-supraveghere-a-mediului`, `zone-protejate`, `geologie`, `directiva-cadru-apa-2000-60-ce`, all `license_id` CC-BY-4.0). The hub items for Baraje, Lacuri, Diguri, Cursuri de apa and Bazine hidrografice carry no licence text. Conflict: see "Licence quotes" for the monitoring network and water-body items |
| Commercial-facing use | allowed for the Hidrografie layers under the data.gov.ro CC BY 4.0 record. Unclear for the hub-only items marked "written request" |
| Derived data in a public repo | allowed with credit (CC BY 4.0) for the layers above |
| Attribution text | ANAR asks for none on the data.gov.ro records. The flood-hazard items on the hub require "Datele aparțin Administrației Naționale "Apele Române" – http://www.rowater.ro/default.aspx." (see below). Use that sentence for all ANAR layers to be safe |

## What it would add to Land Check

- Context, not hazard: where dams, reservoirs, dikes and rivers are, for exposure (a parcel near a reservoir or behind a dike) and for explaining flood zones.
- Layer kind: the source's own geometries, as published (points, polygons, lines), not a grid. Context layer with no measurement. Useful attributes: dams `clasaimp` (importance class), `tipbaraj`, `folosinte`, `curs_apa`; storage lakes `vol_mil_m3`, `h_baraj`, `indice_ris` (a risk index, meaning not documented in what was read), `suprafata_`; dikes `cod_dig`, `uat_trav` (municipality crossed), `detinator`, `cls_imp_p`.
- It must NOT be read as protection: a dike line does not prove a parcel is protected, and the absence of a dam or dike does not mean there is no flood source. The layers say nothing about the condition of a structure.
- Hydrometric (flow gauge) stations: no open dataset of them was found among the 9 ANAR datasets on data.gov.ro or the 39 hub items. What exists is `SectiuniMonitoring` (6,583 points across Romania, EU monitoring sections for water quality and quantity). The hub copy is marked for use on written request, while data.gov.ro marks the same layer CC BY 4.0. The WISE Floods Directive material is a separate card.

## Licence quotes

> Licence: Creative Commons Attribution 4.0 (data.gov.ro, dataset `hidrografie`, https://creativecommons.org/licenses/by/4.0/ ).

> "Utilizare pe bază de solicitare scrisă." (hub items "Rețeaua de monitorizare a calității și cantității apelor de suprafață și subterane", "Corpuri de apă de suprafață - lacuri, ape costiere și ape tranzitorii", "Corpuri de apă subterane", "Zone protejate pentru moluște", "Captări de ape destinate potabilizării", DCAT feed read 2026-12-24.) Translation: "Use on written request."

> "Este autorizată reproducerea în scopuri necomerciale cu condiția citării complete a sursei. Este interzisă reproducerea, distribuirea sau publicarea în scopuri comerciale, sub orice formă, a conținutului setului de date ”Zone inundabile” de către orice persoană, fără acordul scris al Administrației Naționale "Apele Române"." (hub item "Zone Inundabile" and the flood-hazard items, same DCAT feed.) Translation: "Reproduction for non-commercial purposes is authorised provided the source is fully cited. Reproduction, distribution or publication for commercial purposes, in any form, of the content of the 'Flood zones' dataset by any person is forbidden without the written agreement of ANAR." This is for the flood maps (another card), not for the hydrography layers, but it shows the hub and data.gov.ro terms differ for the same agency.

> "Datele aparțin Administrației Naționale "Apele Române" – http://www.rowater.ro/default.aspx." (required text on the flood items). Translation: "The data belong to ANAR."

## Unknowns

- Which terms rule for layers that exist on both sites with different statements (monitoring sections, protected zones). Ask ANAR (A.N. "Apele Române", Bucharest, https://www.rowater.ro/) for a written statement that CC BY 4.0 on data.gov.ro applies to all open-data layers.
- Whether the river network (`cursuriaparauri.zip`, `cursuriaparaurisegmente.zip`, 160 MB each) holds the Galați rivers (Siret, Prut, Bârlad, Dunărea) with a usable order or code attribute. Not opened. A person with a larger download limit should check it, or query the hub FeatureServer by bounding box.
- The meaning of `indice_ris` and `clasaimp`.
- Currency of the dam and dike registers (the shapefile metadata date is 2025-02-12).

## Evidence

- https://data.gov.ro/api/3/action/package_show?id=hidrografie : 9 resources, sizes, CC-BY-4.0 (read 2026-12-24).
- https://data.gov.ro/api/3/action/package_search?fq=organization:administratia_nationala_apele_romane : 9 ANAR datasets, all CC-BY-4.0 (read 2026-12-24).
- `ogrinfo` on the downloaded Baraje, LacuriAcumulare, Diguri, LacuriNaturale and SectiuniMonitoring shapefiles (landcheck-data/scout/anar-hydro-data/): feature counts, EPSG:3844, `judet`='GL' counts (2026-12-24).
- https://anar-open-data-rowater.hub.arcgis.com/api/feed/dcat-us/1.1.json : 39 items, licence texts, bounding boxes 20.26 to 29.72 E, 43.61 to 48.27 N (read 2026-12-24).
