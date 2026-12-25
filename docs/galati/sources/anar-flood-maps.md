# ANAR flood-hazard and flood-risk maps (Floods Directive)

| Field | Value |
|---|---|
| Card id | `anar-flood-maps` |
| Checked | 2026-12-24 by a Haiku scout (file contents, portal records), completed by the main session (licence) |
| Verdict | `usable-with-conditions` for all eight files. Conditions: both credit lines, and one check before insurers use the app (see Licence) |
| Provider | Administrația Națională "Apele Române" (ANAR), open-data portal, INSPIRE theme "Zone de risc natural" |
| Product and version | Seven flood-hazard extents and one flood-risk file. Cycle I and cycle II of the Floods Directive |
| Covers Galați County | Yes. Every file has zones inside the county envelope (counts below) |
| Access | Free download without a login, from the portal items below. Copies are already in the raw store as `anar/<name>.zip`, with their SHA-256 in `sha256.txt` |
| Format and CRS | One zipped File Geodatabase per file, one MultiPolygon layer each, INSPIRE natural-hazard schema. `hazard_1pct_c2` is in ETRS89 (EPSG:4258) |
| Resolution or scale | Not stated in the records read. The portal warns the maps are not precise enough to design buildings or roads |
| Time | Portal items modified in May 2026 (cycle II) and October 2025 to May 2026 (cycle I and risk). Use the date from the geodatabase, not the portal |
| Size for the county | National files, 380 MB to 1.05 GB each. The county part is small |
| Licence | CC BY 4.0, by ANAR's signed letter (issue #37). The portal's own terms are older and stricter |
| Commercial-facing use | Allowed by the letter: "free use, including public display, provided the source is credited" (summary in issue #37). The portal terms ask for ANAR's written consent for commercial use |
| Derived data in a public repo | Allowed under CC BY 4.0, with credit and a note of changes |
| Attribution text | Both lines: „Sursa: Administrația Națională „Apele Române", set de date «[title]», licențiat sub CC BY 4.0" and „Datele aparțin Administrației Naționale „Apele Române" – http://www.rowater.ro/default.aspx" |

## Files

| File | Title on the portal | Layer | Zones in Romania | Zones in the county envelope |
|---|---|---|---:|---:|
| `hazard_10pct_c2.zip` | Descărcare Set de Date Hazard 10% - ciclul II | `NZ_HazardArea_10.gdb` / HazardArea | 733 | 38 |
| `hazard_1pct_c2.zip` | Descărcare Set de Date Hazard 1% - ciclul II | `NZ_HazardArea_1.gdb` / HazardArea | 535 | 29 |
| `hazard_0.1pct_c2.zip` | Descărcare Set de Date Hazard 0.1% - ciclul II | `NZ_HazardArea_0_1.gdb` / HazardArea | 634 | 41 |
| `hazard_1pct_climate_c2.zip` | Descărcare Set de Date Hazard 1% - datorita schimbarilor climatice - ciclul II | `NZ_HazardArea_1_CC.gdb` / HazardArea | not counted | 28 |
| `hazard_10pct_c1.zip` | Descărcare Set de Date Hazard 10% - ciclul I | `NZ_HazardArea_10.gdb` / NZ_HazardArea_10 | not counted | 42 |
| `hazard_1pct_c1.zip` | Descărcare Set de Date Hazard 1% - ciclul I | `NZ_HazardArea_1.gdb` / NZ_HazardArea_1 | 1,113 | 45 |
| `hazard_0.1pct_c1.zip` | Descărcare Set de Date Hazard 0.1% - ciclul I | `NZ_HazardArea_0_1.gdb` / NZ_HazardArea_0_1 | not counted | 42 |
| `risk.zip` | Descărcare Set de Date Risc | `NZ_Risk.gdb` / RiskZone | not counted | 168 |

## What it would add to Land Check

- **Hazard:** official modelled flood zones for a 10%, 1% and 0.1% yearly chance, and the 1% zone with climate change. The pilot already shows cycle II 1% (`landcheck/ingest/anar.py`).
- **Layer kind:** source polygons, hazard_type `flood_hazard_zone`. `classification` is ANAR's scenario name.
- **Risk file:** unknown content until its class fields are read. Use its own classes only if they are clear.
- **Must not be read as:** "outside the zone means no flood". The files hold only the polygons, not the river stretches that were modelled, so a click outside reads `no_coverage`.

## Licence quotes

> "public … free use, including public display, provided the source is credited". Recommended credit: „Sursa: Administrația Națională „Apele Române", set de date «[denumirea setului de date]», licențiat sub CC BY 4.0".
> ANAR's signed letter, as summarised in https://github.com/AlexFar10/LandCheck/issues/37. The letter covers the hazard and risk maps on the open-data portal, not only the 1% layer.

> "Harta însă nu oferă gradul de precizie necesar proiectării unor construcții … prezentul set de date include doar zonele inundabile pentru anumite zone/sectoare (zone cu risc potențial semnificativ la inundații, în accepțiunea Directivei …)."
> English: "The map does not offer the precision needed to design buildings … this dataset includes only the flood zones for certain areas or sectors (areas of potentially significant flood risk, as defined by the Directive …)."
> Portal terms of all eight items (`licenseInfo`, read 2026-12-24). The same terms also allow only non-commercial reproduction without ANAR's written consent.

## Unknowns

- Class values, depth or velocity: the INSPIRE fields read so far have none. The builder checks every file.
- Whether ANAR's cycle I zones are superseded everywhere by cycle II. Until known, cycle I layers are built but not served.
- Before insurers use the app, someone should settle the portal's older non-commercial terms with ANAR (PRD D-09).

## Evidence

- https://www.arcgis.com/sharing/rest/content/items/<item id>?f=json for the eight items (titles, dates, terms; read 2026-12-24).
- `ogrinfo` on the eight archives (layer names, counts, fields of two layers; 2026-12-24).
- https://github.com/AlexFar10/LandCheck/issues/37 (the letter's summary and dataset list).
