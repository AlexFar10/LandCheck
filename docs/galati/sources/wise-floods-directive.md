# EEA WISE Floods Directive reporting by Romania (APSFR, past floods, PFRA cycles 1-3)

| Field | Value |
|---|---|
| Card id | `wise-floods-directive` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable-with-conditions` |
| Provider | Administrația Națională "Apele Române" (ANAR) with the Institutul Național de Hidrologie și Gospodărire a Apelor (INHGA). Reported to the EU through Reportnet / EEA WISE |
| Product and version | Floods Directive cycle 2 (reported 2019): 2019 PFRA reports for ABA Siret (RO10) and ABA Prut-Bârlad (RO11), dated 2019-08-30; reporting shapefiles (APSFR lines, PFRA past-event lines) and descriptive XML on the open-data portal, dataset "Directiva Inundații 2007/60/CE Ciclul II" (metadata modified 2025-02-17). Cycle 1 tables (2012) on rowater.ro. EEA reference datasets v3.0 (not checked, see Unknowns) |
| Covers Galați County | partly, as river reaches (lines) and a reach table. Confirmed by geometry: APSFR lines of RO11 (46 features, 17 intersect the county envelope) and RO10 (71 features, 9 intersect it; mostly reaches of other counties, not verified one by one), the Danube APSFR line RO1000-14.01 (extent reaches 45.47 N, passes Galați), and 18 PFRA past-event lines in RO11. There are no flood extent polygons |
| Access | No login. Portal record https://data.gov.ro/dataset/directiva-inundatii-2007-60-ce-ciclul-ii (API: https://data.gov.ro/api/3/action/package_search?q=inundatii%20apele%20romane). Files (HTTP 200): `.../resource/cdd21f80-c362-4381-ab12-308aad19c048/download/apsfr_line_ro11_prut_barlad_2019.zip` (511,145 B), `.../resource/2d68f802-3d90-4dad-878b-c8405fb6245c/download/apsfr_line_ro10_siret_2019.zip` (697,255 B), `.../resource/2402d6d9-3372-409a-95c8-c4cc5e081ec7/download/pfrapastevents_line_ro11_prut_barlad_2019.zip` (79,117 B), `.../resource/78773bda-e8f1-4ad6-bd97-a90b058c7268/download/pfrapastevents_line_ro10_siret_2019.zip` (285,594 B), all under `https://data.gov.ro/dataset/72703058-52bc-4d7a-a7f3-f6161dde11ea/resource/`. PFRA PDFs and cycle 1 tables: https://rowater.ro/floods-directive-2007-60-ec/?lang=en (PDF ~7.7 MB each) |
| Format and CRS | Shapefile lines, EPSG:3035 (ETRS89-LAEA), converted by me to EPSG:4326 for the county test. PDF reports in Romanian with text layer. xls tables (2012) |
| Resolution or scale | One line per reach. Past-event line attributes: `localId`, `quantiVal` (frequency per 100 years), `uom`. No date attribute in the shapefile, so dates come from the PDF table 5.2.2. APSFR lines carry only ids (`localId`, `beginLife`) |
| Time | PFRA 2019 lists historical floods 2010-2016 (events in Galați reaches: 2013-09 and 2016-10). Cycle 1 tables stop at 2010. Cycle 3 (2024) and anything after 2016: not found |
| Size for the county | Measured: the four zips above (1.57 MB). PFRA PDFs RO10 7,833,105 B and RO11 7,674,467 B |
| Licence | data.gov.ro record: Creative Commons Attribution 4.0 (`license_id` CC-BY-4.0), author "Administrația Naționala "Apele Române", Institutul Național de Hidrologie și Gospodărire a Apelor". The rowater.ro tables and PDFs carry no licence or reuse statement of their own |
| Commercial-facing use | allowed for the data.gov.ro files (CC BY 4.0). unclear for the rowater.ro-only xls and PDFs |
| Derived data in a public repo | allowed with credit for the data.gov.ro files. unclear for the xls and PDFs |
| Attribution text | None given by ANAR. Suggested: "Administrația Națională Apele Române, INHGA, Directiva Inundații 2007/60/CE Ciclul II (data.gov.ro), CC BY 4.0" |

## What it would add to Land Check

- Hazard: flood-risk context (APSFR = areas with potentially significant flood risk) and a reach-level flood history.
- Layer kind: the source's own lines kept as published (not a grid layer). Detection or measurement: neither. APSFR lines are a designation. Past-event lines carry a frequency, not a flood extent.
- A zone would show: reach id (`localId`), the reach name and consequence codes from the PDF table, event date from table 5.2.2. `measurement` for past events would be `quantiVal` in "frequency/100years", but the shapefile does not say how it was estimated, so use only as given.
- Must NOT be read as: flood extents, or a complete list of floods. ANAR: "failure to cover an area in our country does not lead to the conclusion that that area cannot be exposed to flood risk". A reach is "significant" by ANAR's method, not by damage in Galați alone.

## 2019 PFRA reports: what they say for the county

Pages are PDF page numbers (printed page = PDF page minus 7). Text read with the project's pdftext tool. The tables came out clean only with a layout reader, so each row below was read from its cells.

**ABA Prut-Bârlad (RO11), file `PFRA_Report_RO11_2019-08-30.pdf`**

1. PDF p. 87 (printed 80), Table 5.2.1. Two significant historical events for the basin. Quote: "Afluenții râului Siret - octombrie 2016 ... 11.10.2016" ("Tributaries of the Siret river - October 2016, start date 11.10.2016") and "Spațiul hidrografic Prut – Bârlad – septembrie 2013 ... 11.09.2013".
2. PDF p. 43 (printed 36), Table 4.2.1.4. Event code `RO11_Ev13_2016_10`, "Inundaţie 2016 octombrie", code `2016.10-L`, start 11.10.2016. L = local character. (`RO11_Ev07_2013_09`, 12.09.2013, is the 2013 event.)
3. PDF p. 85 (printed 78), 5.1 Inundații istorice. List of main floods in the Prut-Bârlad area: "... 28.05 - 31.05.2014 ..., 10.07 - 11.07.2014 ..., 09.07.2015 ..., 02.06 - 03.06.2016 ..., 17.06 - 20.06.2016 ..., 11.10 - 12.10.2016 - spațiul hidrografic Prut – Bârlad" ("main floods of 2010-2016 were: ..."). These are basin-wide dates, not tied to Galați by the text.
4. PDF pp. 89-90 (printed 82-83), Table 5.2.2 "Centralizator al tronsoanelor de râuri afectate în cadrul evenimentelor istorice semnificative". Rows for October 2016 (all `istorică`, `Fluvială`):

| River and reach (Romanian) | English | Start | Days | km | Prob. | Mechanism | Consequences |
|---|---|---|---|---|---|---|---|
| Râul Geru - localitate Valea Mărului - amonte confluență Jepea | Geru, Valea Mărului up to the Jepea confluence | 11.10.2016 | 4 | 14.49 | <1% | A21, A34 | B41, B42 |
| Râul Gologan - localitate Costache Negri | Gologan, Costache Negri | 12.10.2016 | 2 | 3.58 | 6% | A21, A33 | B41 |
| Râul Suhu - localitate Pechea - localitate Izvoarele | Suhu, Pechea to Izvoarele | 11.10.2016 | 2 | 22.66 | 1-5% | A21, A33 | B12, B41, B42 |
| Râul Lozova - localitate Schela (PDF p. 90) | Lozova, Schela | 12.10.2016 | 2 | 4.19 | 1-5% | A21, A33 | B41 |
| Râul Negrea - localitate Negrea - confluență Lozova (PDF p. 90) | Negrea, Negrea to the Lozova confluence | 12.10.2016 | 2 | 5.45 | 1-5% | A21, A33 | B41 |

Legend as in the report: A21 "Depăşirea capacităţii de transport a albiei" (channel capacity exceeded), A33/A34 flash flood with other/medium rise time, B41 "Consecințe asupra proprietăţilor" (property), B42 infrastructure, B12 "Consecințe asupra obiectivelor sociale / comunităţii" (social objects / community). The probability column is as printed ("<1%", "6%", "1-5%"); the report does not say here what it is the probability of.

The same table lists September 2013 rows (11-13.09.2013) for Geru (Valea Mărului, Vameș-Piscu), Gologan (Costache Negri), Suhu (Drăgușeni-Izvoarele, 47.04 km), Suhurlui (Drăgușeni), Perișani (Smulți-Corni), Valea Satului (Plevna-Rediu), Lozova (Cuca), Mălina (Smârdan), Oarba (Suceveni), Stoeneșa (Vlădești), Chineja (Berești-Tulucești, 75.62 km), Bujorul (Jorăști), Ijdileni (Fântânele). That is before October 2014, so it is not copied to the event list.

5. PDF pp. 94-99 (printed 87-92), Table 6.1 "Zonele cu risc potențial semnificativ la inundații în A.B.A. Prut - Bârlad": 46 APSFR reaches. Reaches whose names match Galați localities (SIRUTA 2026), with cycle of reporting and length:

| No. | Code | Reach (Romanian) | km | Cycle |
|---|---|---|---|---|
| 22 | RO11-12.01.078.41...-01A | Râul Tecucel - localitate Tecuci, sector îndiguit (leveed reach) | 4.61 | I |
| 23 | RO11-12.01.081a....-01A | Râul Geru - aval confluență Gerușița - amonte confluență Vameș | 26.53 | II |
| 24 | RO11-12.01.081a....-02A | Râul Geru - aval localitate Vameș - localitate Tudor Vladimirescu | 16.41 | II |
| 25 | RO11-12.01.081a.03...-01A | Râul Gologan (Bujorești) - aval Acumulare Cudalbi I | 12.85 | II |
| 26 | RO11-12.01.081a.05...-01A | Râul Suhu - sector îndiguit | 36.60 | I |
| 27 | RO11-12.01.081a.05.02..-01A | Râul Suhurlui - localitate Drăgușeni | 4.19 | II |
| 28 | RO11-12.01.081a.05.02.01.-01A | Râul Perișani (Milești) - localitate Smulți - localitate Corni | 15.26 | II |
| 29 | RO11-12.01.081a.05.03..-01A | Râul Valea Satului - localitate Plevna - localitate Rediu | 6.00 | II |
| 30 | RO11-12.01.083.04...-01A | Râul Lozova - localitate Cuca | 5.32 | II |
| 31 | RO11-12.01.083.04...-02A | Râul Lozova - aval confluență Negrea | 9.94 | II |
| 32 | RO11-12.01.083.04.01..-01A | Râul Negrea - aval localitate Negrea | 6.20 | II |
| 46 | RO11-13.01.027....-01A | Râul Chineja - aval confluență Slivna | 66.40 | II |

Also Bârlad (nos. 1-2, 175.43 km "aval confluență Velna", cycle I) and Prut (nos. 33-37) reaches: the report text does not tie them to Galați. In the shapefile, APSFR line `RO11-12.01.078....-02A` (Bârlad, extent 27.42-27.83 E, 45.68-46.83 N) and `RO11-13.01.....-04A` (Prut, 27.48-28.26 E) cross the county envelope. The envelope is a rectangle, not the county boundary.
Place-name caveat: "Rediu", "Izvoarele", "Fântânele", "Slivna" are also names elsewhere; I matched the SIRUTA list for Galați County (Plevna is a village of UAT Rediu, Negrea of UAT Schela, Izvoarele of UAT Slobozia Conachi, Slivna of UAT Berești-Meria, Lozova of UAT Branistea (SIRUTA: BRANIŞTEA), Vameș of UAT Piscu), but I did not test the line geometry against the UAT polygons. Geometry check for the envelope only (APSFR ids `RO11-12.01.081a.*`, `RO11-12.01.083.04*`, `RO11-13.01.027....-01A` lie inside 27.68-28.11 E, 45.44-45.99 N).

6. PDF p. 91 (printed 84), Table 5.2.3: the only future significant potential flood in the basin is "Râul Racova - localitate Racova - localitate Hârșoveni" (not Galați).

**ABA Siret (RO10), file `PFRA_Report_RO10_2019-08-30.pdf`**

- PDF p. 16: "Administraţia Bazinală de Apă Siret ocupă 12 județe ... 9 județe parțial – ... și Galați" ("ABA Siret covers 12 counties ... partly Galați"). No Galați, Tecuci or Galați-UAT name is in the historical or APSFR tables. The significant events listed for Siret (Table 4.2.1.4, PDF p. 38) are `RO10_Ev3_2012_05`, `Ev5_2013_06`, `Ev6_2014_05` (05.05.2014), `Ev9_2016_05` (24.05.2016). None is tied to Galați by the text.
- Shapefile APSFR lines for RO10 intersecting the county envelope (e.g. `RO10-12.01.....-02A`, extent 27.34-28.03 E, 45.39-45.78 N, the Siret itself) exist, but the PDF names no Galați place for them. Not confirmed as in the county.

## What I found for the county (cycle 1, 2012 tables on rowater.ro)

- ABA Prut-Bârlad historical table: events 1985-06, 2007-09 (Bârlad downstream of the Tutova confluence, Tecucel in Tecuci), 2008-07, 2010-06. Latest year in any of the three tables: 2010.
- ABA Siret historical table: events 2005-07, 2008-07, 2010-06; a text search for "Gala" found no Galați row.
- Danube APSFR table: reaches "Dunărea - Brăila / Galaţi" and "Dunărea - Galaţi Brateş". Shapefile `RO1000-14.01.....-01A` is the Danube line. I did not download the Danube PFRA PDF (6.7 MB, over my 20 MB limit for this card).

## Licence quotes

> data.gov.ro record "Directiva Inundații 2007/60/CE Ciclul II": `license_title` "Creative Commons Attribution 4.0", `license_url` https://creativecommons.org/licenses/by/4.0/, author "Administrația Naționala "Apele Române", Institutul Național de Hidrologie și Gospodărire a Apelor" (https://data.gov.ro/api/3/action/package_show?id=directiva-inundatii-2007-60-ce-ciclul-ii, read 2026-12-24). PRD section 7.1 C2 already notes ANAR's written CC BY 4.0 answer for its hazard maps and an older, stricter text on another dataset's page. For this dataset the record shows CC BY 4.0 without such a note, but I did not read the portal page text.

> rowater.ro Terms and conditions (https://rowater.ro/terms-and-conditions/?lang=en), the only clauses on information use: "Information provided: is exclusively of a general nature; it is not necessarily comprehensive, complete, accurate or up to date" and "Users will use the information provided on the site at their own risk". The page has no copyright, reuse, redistribution or attribution clause. Romanian text: "Informaţia oferită: este exclusiv de natură generală; nu este în mod obligatoriu atotcuprinzătoare, completă, corectă sau actualizată".

> ANAR Floods Directive page: "We mention that the maps presented are of general interest, for information purposes; For investment promotion activities, design, etc. in-depth studies are required at local level." (https://rowater.ro/floods-directive-2007-60-ec/?lang=en)

> The 2019 PFRA PDFs (RO10, RO11): text search for licen*, drepturi de autor, copyright, reutiliz*, creative, CC BY found nothing. The shapefile `.shp.xml` and descriptive XML files carry no licence either.

> EEA legal notice (https://www.eea.europa.eu/en/about/legal-notice, read before the EEA outage): "EEA materials are published under the CC-BY license"; "may be re-used without prior permission, free of charge, for commercial or non-commercial purposes"; "The re-use of certain data may be subject to different conditions"; "The above-mentioned permissions do not apply to content supplied by third parties". Romanian reported data are third-party content for the EEA. EEA pages were not rechecked (site down until about 2027-01-04).

## Unknowns

- Whether the PFRA PDFs and the 2012 xls tables on rowater.ro fall under the same CC BY 4.0 as the data.gov.ro record: not stated. The shapefile and XML on data.gov.ro are clearly covered by the record. Ask ANAR (consultare.inundatii@rowater.ro; Law 544/2001 request) for a one-line confirmation.
- The date of each past-event line: the shapefile has none. To draw "Suhu, Pechea-Izvoarele, 11.10.2016" the reach name in the PDF would have to be matched to the line `localId` by hand. Not done.
- Whether the Danube APSFR and PFRA reaches near Galați city carry events after 2014: Danube PDF not read.
- Cycle 3 (reported 2023-2024): the data.gov.ro record lists FHRM 2022 and FRMP 2023 files (descriptive XML for RO10, RO11); hazard and risk map data and the 2024 PFRA update were not examined.
- EEA reference datasets v3.0 and Reportnet deliveries: not rechecked (EEA site down). Earlier attempts: GeoPackage HTTP 503, REST HTTP 403.
- Whether the line geometry lies inside each Galați UAT: only an envelope test was done.

## Evidence

- `landcheck-data/scout/wise-floods-directive/PFRA_Report_RO11_2019-08-30.txt` and `...RO10...txt`: pdftext output; tables re-read with a layout script (pages 43, 85, 87, 89-91, 94-99 of RO11; 16 and 38 of RO10).
- `landcheck-data/scout/wise-floods-directive/shp/`: the four shapefile zips, the RO1000 Danube APSFR and past-event zips, the two descriptive XML files, and `out/*.geojson` (EPSG:4326 conversions used for the envelope test). Counts: RO11 APSFR 46, RO10 APSFR 71, RO11 past events 18, RO10 past events 61, RO1000 APSFR 2, RO1000 past events 1.
- https://data.gov.ro/api/3/action/package_search?q=inundatii%20apele%20romane: dataset id 72703058-52bc-4d7a-a7f3-f6161dde11ea, 136 resources, licence field, author.
- https://rowater.ro/floods-directive-2007-60-ec/?lang=en and https://rowater.ro/terms-and-conditions/?lang=en: links, caveat text, terms.
- Cycle 1 xls tables (HTTP 200, sizes in earlier note): 11-Inundatii..., 12-Inundatii..., 1000-Inundatii..., and the three Zone-cu-risc tables, converted with ogr2ogr.
