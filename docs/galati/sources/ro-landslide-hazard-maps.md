# Romanian official landslide hazard and risk maps (Galați County)

| Field | Value |
|---|---|
| Card id | `ro-landslide-hazard-maps` |
| Checked | 2026-12-24 by the sonnet scout (updated after reading the PATJ text) |
| Verdict | `needs-permission` |
| Provider | Consiliul Județean Galați (beneficiary and user of the PATJ, contract no. 6655/27.09.2010). The hazard study inside it is credited to IPTANA (see below) |
| Product and version | County landslide hazard map ("Harta de hazard la alunecări de teren a teritoriului administrativ al județului Galați", Km coefficient) inside the PATJ Galați documentation, the 2013 modification file. No landslide RISK map found: the PATJ lists making one as a future measure |
| Covers Galați County | yes for the hazard map (whole county, polygons with a Km value). No UAT-level risk map |
| Access | `https://cjgalati.ro/patjgalati/` links PDF files: `https://cjgalati.ro/images/stories/formulare/modificare-patj-sep-2013.pdf` (5.4 MB, 380 pages, has a text layer; hazard text on PDF pages 45-54), `forma-finala-sect-3-4.pdf` (2 MB), `patj-galati-sectiunea3.pdf`, `patj-galati-sectiunea4.pdf`, and background studies. No login. No GIS download (no shapefile or WMS) found |
| Format and CRS | PDF with maps as figures (annex 2 holds the factor maps). I read the text layer only and did not inspect the map images. No coordinates or CRS |
| Resolution or scale | The law says 1:25,000 as a rule. Scale of the PATJ figures not read |
| Time | PATJ contract 2010; modification file dated September 2013 by its file name. Year of the IPTANA hazard study not stated in the text read. Data sources named in the text date from 2009 (Master Plan flood study, Statistical Yearbook 2009). The 2025 county decision 133 is a different document (risk analysis and coverage plan) |
| Size for the county | the files above: 5.4 MB (2013 modification), 2.0 MB (final form sections 3-4); about 50 MB for the 8 PDFs I downloaded |
| Licence | none stated on the PATJ page or in the PDFs read |
| Commercial-facing use | unclear: no terms stated |
| Derived data in a public repo | unclear: no terms stated. Re-drawing polygons from PDF figures would need the council's permission |
| Attribution text | none given. The text names the study "Identificarea si delimitarea hazardurilor naturale (cutremure, alunecari de teren si inundatii). Harti de Hazard la nivelul teritoriului judetean. Regiunea 2 (Judet Galati)" and IPTANA |

## Findings from the PATJ text (read 2026-12-24)

Documents read (text layer present in all, none scanned): `modificare-patj-sep-2013.pdf` (380 pp), `forma-finala-sect-3-4.pdf` (190 pp in the text file), `patj-galati-sectiunea3.pdf`, `patj-galati-sectiunea4.pdf`, `studiu-mediu-221014m.pdf`, `studiu-zone-urb-221014m.pdf`, `parteneriat-teritorial.pdf`, `identificare-relatii-teritoriale.pdf`. Page numbers are PDF page numbers.

1. A county landslide hazard map exists in the PATJ (modification file, PDF pp. 45-54). It is built from eight factor maps and one combined map. It contains a map and coefficients, not a list of UATs.
   > "Harta de hazard la alunecări de teren a teritoriului administrativ al județului Galați s-a realizat prin combinarea celor opt hărți tematice. Harta reprezintă o serie de suprafețe poligonale cărora le corespund diferite valori ale coeficientului mediu de hazard - Km." (p. 54)
   > English: The landslide hazard map of the county was made by combining eight thematic maps. It is a series of polygons, each with a mean hazard coefficient Km.
   > "Conform studiului 'Identificarea si delimitarea hazardurilor naturale (cutremure, alunecari de teren si inundatii). Harti de Hazard la nivelul teritoriului judetean. Regiunea 2 (Judet Galati)' ... (HG nr. 447/2003, Anexa 1/Anexa C): factorul litologic - Ka, factorul geomorfologic - Kb, factorul structural - Kc, factorul hidrologic si climatic - Kd, factorul hidrogeologic Ke; factorul seismic - Kz, factorul silvic - Kg, factorul antropic - Kh." (p. 45)
   > English: According to the study ... the coefficients for eight factors (lithology, geomorphology, structure, hydro-climate, hydrogeology, seismic, forest, human) follow HG 447/2003.
2. Classes of Km (p. 54): "Practic zero (lipsa) 0; Redusa < 0,10; Medie 0,10 - 0,30; Medie - Mare 0,31 - 0,50; Mare 0,51 - 0,80; Foarte mare 0,81 - 1,00". Observed range: "de la 0,0134 (factor minim), pana la 0,7212 (factor maxim)". English: from practically zero to very high; the county values run from 0.0134 to 0.7212.
3. Where it is highest. The 2013 modification text says "se grupează într-un sector mai restrâns din nord-vestul județului" (the medium-high zone is in a narrower sector in the north-west) and "... caracteristice suprafețelor care se regăsesc pe versanții și terasele cursurilor de apă, ogașelor și ravenelor" (high probability on slopes and terraces of watercourses, gullies and ravines). The final-form file (PDF p. 31) repeats this but says "nord-estul județului" (north-east). The two documents disagree; the SWOT table in the same file (p. 6-7) says: "Condițiile geologice și fizico-geografice situează terenurile din jumătatea nord estică a județului în categoria celor cu potențial ridicat de producere a alunecărilor de teren (conf. Studiului ICPA 1998 ...)". English: the north-eastern half of the county has high landslide potential (ICPA 1998 study). Treat the direction as unresolved until the map figure is read.
4. UATs named by the PATJ as needing landslide risk maps under Law 575/2001 (`forma-finala-sect-3-4.pdf`, PDF p. 73): this is a list of UATs, and it is a to-do, not an existing risk map.
   > "Întocmirea hărților risc la alunecări de teren în zone în care există elemente importante supuse riscului și declararea acestora ca 'zone de risc la alunecări de teren', conform Legii 575/2001: Municipiul Galați, Municipiul Tecuci, orașele Berești și Târgu Bujor, comunele Nicorești, Buciumeni, Brăhășești, Gohor, Priponești, Țepu, Ghidigeni, Bălășești, Bălăbănești, Berești-Mera, Căvădinești, Certești, Drăgășeni, Scânteiești, Smârdan, Frumușița, Tulucești, Vânători, Smulți, Vârlezi, Băneasa, Suceveni, Oancea, Movileni, Drăgănești, Barcea, Umbrărești, Ivești, Grivița, Valea Mărului, Corni, Băleni, Fârțănești, Vlădești, Cudalbi, Costache Negri, Rediu, Cuca, Măstăcani, Folțești, Ivești, Pechea, Lieşti, Fundeni, Tudor Vladimirescu, Slobozia Conachi, Independența, Braniştea, Leordeni, Cosmești, Matca, Munteni, Corod, Negrilești". Responsible bodies named in the table: "Consiliul județean, Agenția de Protecția Mediului Galați, Garda Națională de Mediu".
   > English: Draw landslide risk maps in zones with important elements at risk and declare them landslide risk zones under Law 575/2001, for the UATs listed above (about 57 names as typed in the source; Iveşti appears twice; spelling follows the source with diacritics normalised).
5. The same file confirms risk maps were not yet made. Under "Priorități de intervenție" (PDF p. 31): "Realizarea hartilor de risc in zonele cu probleme importante din punct de vedere al hazardului la alunecari" (make risk maps in zones with important landslide problems), and "Stabilizarea zonelor afectate de alunecari". Whether the council later approved risk zones is not stated in these files.
6. Landslide extent: "În județul Galati zeci de localități au fost afectate de alunecările de teren de la începutul anului 2006" (dozens of localities in Galați County were affected by the landslides since early 2006; SWOT table, p. 6).
7. Floods (`forma-finala-sect-3-4.pdf`, PDF p. 29-30): lists reservoirs, dikes (Siret, Prut, Chineja, Bârlad) and three "zone pentru inundare dirijată" (Vlădești/Brănești 1500 ha, Măstăcani and Folțești, Priponești). It cites the Master Plan Prut-Bârlad (2009). It says "Digurile existente au un risc moderat de rupere, până la 30%". No flood-hazard map polygons, no UAT flood list. `patj-galati-sectiunea4.pdf` (PDF p. 23-24) says: "este realizarea hărții de risc la inundații, acțiune prevăzută și în legea 575/2001" and "În baza viitoarei hărți ..." (the major action for the county is to make the flood risk map; based on the future map...). So no flood risk map exists in these files.
8. Earthquakes: the 2013 modification (PDF p. 55-56) gives, for the main towns, Tc and ag for a 100-year recurrence (IMR = 100 ani), from P100-1/2006 and the IPTANA study:
   > Tabel 2: Galati Tc 1,0 s, ag 0,24g; Tecuci Tc 1,0 s, ag 0.28g; Beresti Tc 0,7 s, ag 0.28g; Targu Bujor Tc 0,7 s, ag 0.28g.
   This is a table of numbers for four towns only, with two figures (ag and Tc zoning maps of Romania, Galați shown). Intensity: the 2013 file says "macrozona cu intensitate seismică 9" (Kf = 0.90, 0.99 for Nicorești-Cosmești) but the final-form file (p. 31) says "macrozona cu intensitate seismică 8 ... sectorul Nicorești - Cosmești (zona cu intensitate seismică 9)". The two disagree. For seismic data use the current P100-1 code, not these 2013 figures.
9. `studiu-mediu`, `studiu-zone-urb`, `parteneriat-teritorial` and `identificare-relatii-teritoriale` only mention landslides and floods in general; none holds a map or UAT list on landslides. `studiu-mediu` says "alunecările de teren sunt mai puțin răspândite" in one habitat description (line about torrential erosion).

## What it would add to Land Check

- Hazard: the county landslide hazard map (Km potential classes), a screening-scale county map, not declared risk zones.
- Layer kind: the source's own polygons kept as published, only if the council supplies a GIS version; a classification (the 6 Km classes), no measurement unit.
- It must NOT be read as complete. HG 447/2003 Art. 11 says the hazard map is built in stages, starting with areas that have many exposed elements. Missing polygons are not "safe".

## Licence quotes

> "Harta de risc natural la alunecări de teren ... se elaborează, de regula, la scara 1:25.000" (Art. 9(1)) and "urmează același regim juridic, de finanțare și aprobare" as land-planning documents (Art. 3(1)). `https://legislatie.just.ro/Public/DetaliiDocumentAfis/43587`
> Art. 16(1): the Ministry of Public Works, Transport and Housing initiates guides, methodologies and pilot studies. The norms do not say who must hold or publish the maps.

## Unknowns

- Whether the PATJ hazard map was formally approved, and whether a GIS file exists. Ask the County Council (urbanism department, cjgalati.ro).
- Whether any UAT has declared landslide risk zones by council decision (the PATJ lists them as to be done). ISU Galați or the UATs may know.
- The year of the IPTANA hazard study and where its own report sits (not in the files read).
- Whether the map figures in the PDF are readable at 1:25,000 (images not inspected).
- Whether Annex 7 of Law 575/2001 lists Galați UATs (not read).
- The JPG plate "Mediul, patrimoniul natural" (not read).
- Reuse terms for any document obtained.

## Evidence

- `https://legislatie.just.ro/Public/DetaliiDocumentAfis/43587`: HG 447/2003 norms, articles above (read 2026-12-24).
- `https://cjgalati.ro/patjgalati/`: list of PATJ documents (read 2026-12-24).
- The 8 PATJ PDFs named above, text extracted locally (landcheck-data/scout/ro-landslide-hazard-maps/*.txt), grep for alunec, inunda, cutremur, seism, ag, Tc (read 2026-12-24).
- `https://cjgalati.ro/wp-content/uploads/2025/05/hot133a-290525.pdf`: county decision 133 of 29 May 2025 on the risk analysis and coverage plan; seen only in search, not opened.
