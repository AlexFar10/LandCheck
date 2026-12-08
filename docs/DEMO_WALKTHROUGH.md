# Demo walkthrough: Pechea (#54, LC-26) / Script demo: Pechea

Română și engleză. Baza: PRD secțiunea 21 (pași și minute), draftul din PR #61 și starea `dev` (commit 7341e4d, 7 decembrie). Slotul e de aproximativ 5 minute (PRD 21). Demo-ul rămâne pe 11 decembrie 2026 (decis de Alex). Scriptul e complet în română și în engleză, ca să puteți alege.

**Ce nu pot verifica de aici:** aplicația nu rulează în containerul meu; am citit codul din `dev` și documentele. Tot ce e marcat **[VERIFIC]** trebuie confirmat pe aplicația pornită, la repetiție. Nu am timpi de repetiție reali; tabelul de la final rămâne gol până îi măsurați voi doi.

## Înainte de start (aceeași listă ca în #61, verificată cu textele din codul `web/src`)

- [ ] Fereastra plină, zoom 100 %. **Nu** există bannerul mov SAMPLE DATA. Eticheta „dataset pilot-pechea v4” nu apare în panou: versiunea se vede doar în detaliile unui strat. **[VERIFIC]**
- [ ] Doar „Flood extent, delineation (15 Sep 2024)" e bifat.
- [ ] Clic o dată pe o zonă albastră, apoi **Clear selection**. Panoul spune „Select a mapped area to see its evidence."
- [ ] Pagina Copernicus EMSR758 e deschisă în al doilea tab; fallback-ul (#56) în al treilea.
- [ ] **Sign-in (#75, `LANDCHECK_AUTH=on`).** Cu sign-in pornit, aplicația nu arată nimic din date până nu intri. Conturile se creează dinainte, cu un cod de invitație nou pentru fiecare (un cod merge o singură dată; `python -m landcheck.api.accounts invites --count 5` pe server). Intră în dimineața de 11 decembrie, cu parolă: sesiunea ține 12 ore. Google („Continue with Google”) apare doar dacă serverul are client Google, deci nu te baza pe el. Header-ul arată emailul tău și **Sign out**. Dacă sign-in-ul e oprit (`LANDCHECK_AUTH=off`, planul de rezervă), nu apare ecran de intrare: sari pasul 0. **[VERIFIC]** pe adresa deployată.
- [ ] **Căutarea de adrese (#106).** Câmpul din header cere cheia OpenCage (`LANDCHECK_GEOCODER_KEY`). Încearcă „Pechea” din pasul 4b o dată înainte; dacă scrie „Address search is not available right now.”, sari pasul 4b. **[VERIFIC]**
- [ ] Harta raster: stratul S1 propriu se desenează din plăci de imagine (`/api/v1/tiles/.../{z}/{x}/{y}.png`), care cer sesiune ca restul API-ului. Dacă sesiunea a expirat, aplicația te duce înapoi la ecranul de intrare. Intră din nou înainte să începi.
- [ ] Stratul Sentinel-1 propriu (#69) e oprit la start; îl pornești la pasul 10, fără nicio cifră din el. Stratul de stabilitate a terenului e oprit la start; îl pornești la pasul 8. Cele opt straturi „Summer vegetation (NDVI)" (2018–2025) și „Flood extent, Land Check Sentinel-1 (14 Oct 2016)" rămân oprite tot demo-ul.
- [ ] Secțiunea „Land use” are opt straturi de vegetație de vară și **nu** are rândul „Not assessed”. Nicio replică din script nu se sprijină pe „Land use: Not assessed”.
- [ ] Pentru pasul 4c: selectează un loc, lasă un strat vizibil și încearcă **Export PDF** o dată înainte.
- [ ] Un om vorbește, unul conduce mouse-ul.

## Pașii

Minutele sunt cele din PRD 21 (buget, nu măsurătoare). „Cuvinte" = cât are textul românesc; la ritm de 110 cuvinte pe minut (estimare, nu măsurătoare) vezi coloana „Vorbit".

| # | Minut | Acțiune (conduce) | Se vede pe ecran | Text vorbit (română) | Cuv. | Vorbit |
|---|---|---|---|---|---|---|
| 0 | înainte de 0:00 | **OPȚIONAL, doar cu sign-in pornit.** Dă clic pe **Sign out**, apoi intră cu emailul și parola contului de demo (nu crea cont în fața publicului: codul de invitație merge o singură dată) | Ecranul „Sign in” (taburile Sign in / Create account), apoi harta | „Land Check cere cont. Conturile se creează cu un cod de invitație, valabil o singură dată. Intrăm.” | 17 | ~9 s |
| 1 | 0:00 | Nimic. Harta Pechea | Harta, „Pilot: Pechea, Galați County. Screening only." | „Acesta este Land Check. Un analist de asigurări trebuie să știe ce pericole documentate pot conta într-un loc, înainte să decidă ce inspectează. Azi ne uităm la Pechea, în județul Galați." | 31 | ~17 s |
| 2 | 0:30 | Trasează cu mouse-ul linia întreruptă | Limita de acoperire | „Am început cu o singură zonă unde există dovezi publice: inundațiile din septembrie 2024 din Galați. Linia întreruptă arată unde s-a uitat satelitul. În interior avem informație, în afară nu avem, și aplicația nu le amestecă niciodată." | 37 | ~20 s |
| 3 | 1:00 | Arată cardul stratului, apoi creditul de pe hartă | Dată, senzor, sursă, credit | „Zonele albastre sunt extinderea inundației din 15 septembrie 2024, publicată de Copernicus Emergency Management Service. Este un produs real, nu o hartă de risc generată. Formele sunt ale lor. Noi doar reparăm geometriile invalide. Creditul rămâne pe hartă." | 38 | ~21 s |
| 4 | 1:40 | Clic pe zona albastră mare din stânga jos (aprox. 45,5561 N, 27,6918 E) | „Flooding observed on 2024-09-15." | „Un clic dă dovada: ce s-a văzut, când, de la ce sursă și cu ce metodă și versiune de date. Acolo unde sursa nu dă o valoare scrie «Not available». Nu completăm niciodată cu zero." | 35 | ~19 s |
| 4b | după 4 | **OPȚIONAL: de sărit dacă lipsește timpul sau dacă căutarea nu merge.** Scrie în câmpul din header „Pechea” și apasă **Search**. Harta se mută în centrul comunei Pechea și alege locul ca la un clic | Câmpul de căutare cu „Pechea” (răspunsul e „Pechea, Comuna Pechea, Romania”, centrul comunei, nu o stradă; sub câmp, în timpul căutării, nota despre OpenCage: „Land Check does not log or store it.”), apoi panoul de dovezi cu notița „This describes the area around the point. It is not a finding about one property.” Dacă căutarea dă eroare, pe hartă rămâne un banner roșu. Cu doar stratul din 15 septembrie pornit, panoul spune „Not observed”, cu avertismentul: rezultat corect, dar nu spune că aplicația a găsit o stradă sau o casă. Verificat pe aplicația deployată (7 dec) | „Putem căuta și un loc după nume. Aplicația îl găsește pe hartă și arată dovada zonei din jur, nu a unei singure proprietăți.” | 22 | ~12 s |
| 4c | după 4b | **OPȚIONAL: de sărit dacă lipsește timpul.** Cu locul selectat și un strat vizibil, dă clic pe **Export PDF** în panoul de dovezi, lângă „Clear selection”. Apare „Preparing the PDF. This can take up to 60 seconds. Keep this tab open.”; după câteva secunde (~4 s la prima verificare locală) se deschide fereastra de tipărire. Alege „Save as PDF” sau închide fereastra | Dialogul de pregătire, apoi fereastra de tipărire a browserului. Raportul conține și rândurile „Land use: Not included: this module's layers were switched off for this report” și la fel pentru „Ground stability” (stratul de teren e încă oprit în acest moment), pe care publicul le poate vedea: dacă întreabă, e normal (straturile sunt oprite în demo). Fereastra de tipărire s-a deschis după ~4 s pe aplicația deployată (verificat de Raul, 7 dec); raportul numește locul, are nota „area around the point” și avertismentul. Repetă o dată înainte, ca să știi cât durează | „Dovada se poate exporta ca PDF: harta locului, dovezile fiecărui strat, sursele și avertismentul.” | 16 | ~9 s |
| 5 | 2:15 | Clic pe linkul sursei, apoi înapoi la primul tab (opțional: se sare implicit dacă ești în urmă) | Pagina EMSR758 | „Fiecare valoare se poate urmări. Aceasta este pagina originală Copernicus." | 10 | ~5 s |
| 6 | 2:15 | Clic pe câmpul dintre Costache Negri și Pechea, departe de albastru (aprox. 45,6380 N, 27,7520 E) | „No flooding mapped in this acquisition. This does not mean the area is safe." | „Aici satelitul s-a uitat și nu a cartografiat nimic. E o imagine, la un moment dat. Nu înseamnă că locul e sigur, iar aplicația o spune." | 26 | ~14 s |
| 7 | 2:45 | Clic la est de linia întreruptă, în dreapta lui Lupele (aprox. 45,6300 N, 27,8900 E) | „No data for this area. This does not mean the area is safe." | „Iar acest loc e în afara acoperirii sursei. Lipsa datelor nu e același lucru cu lipsa inundației." | 17 | ~9 s |
| 8 | 3:15 | Bifează „Ground movement, vertical (EGMS 2020-2025)” din secțiunea „Ground stability”, mută harta în centrul Galațiului și dă clic pe celula de la aprox. 45,4359 N, 28,0343 E (`E580800_N5031800`). Reper (verificat cu clicuri reale): celula e în centrul Galațiului, imediat la est de eticheta „Micro 14” și la nord-vest de „Galați”. „Micro 14” apare doar la zoom mare, la 3-4 trepte față de vederea de ansamblu; nu apare niciun nume de stradă. Coordonatele nu se pot citi în aplicație (un clic pe celulă nu le arată): singura verificare e valoarea din panou, „-4.2 mm/year” (≈ −4,2 mm/an), scrisă în engleză, cu punct | Evidența stratului „Ground stability" | „Trecem la Galați. Stratul de stabilitate a terenului arată viteza verticală măsurată din EGMS, ca mediană pe celule de 200 m, din 2020 până în 2025. Aici terenul coboară cu aproximativ 4 milimetri pe an. Valoarea e măsurată, nu clasificată: nu o transformăm într-un nivel de risc fără o sursă citată." | 51 | ~28 s |
| 9 | 3:55 | **Mai întâi întoarce harta la Pechea** (după pasul 8 harta e încă pe Galați, iar bifarea unui strat nu mută harta), apoi bifează 14 și 17 septembrie, pe rând | Harta revine la Pechea, apoi încă două straturi | „Fiecare strat e o observație separată, de la alt satelit: Sentinel-1 pe 14 septembrie și COSMO-SkyMed Second Generation pe 17 septembrie. De aceea le arătăm separat." | 26 | ~14 s |
| 10 | 4:10 | **OPȚIONAL: de sărit dacă lipsește timpul.** Oprește 14 și 17 septembrie, apoi bifează stratul „Flood extent, Land Check Sentinel-1 (14 Sep 2024)" | Pete albastru-verzui, din pixeli de 10 m; la zoom mare se văd pixelii pătrați. Legenda: „Drawn from the 10 m source pixels. A click selects the grid cell.” **[VERIFIC]** | „Acesta este un strat făcut de noi, tot din radar Sentinel-1, pentru aceeași dată. Harta îl desenează din pixelii sursei, de 10 metri; un clic alege tot celula, iar dovada vine din celulă. Nu îl dăm drept rezultat validat: pragurile nu sunt validate, iar acordul cu harta Copernicus nu este o validare independentă, pentru că și ea vine din aceeași imagine. Îl păstrăm ca strat de comparație, iar cele Copernicus rămân referința." | 72 | ~39 s |
| 11 | 4:35 | Arată rândul de jos (disclaimerul) | Disclaimerul | „Land Check grăbește triajul și își arată dovezile. Nu înlocuiește o inspecție sau o decizie de subscriere. Mulțumim." | 18 | ~10 s |

Total: 416 cuvinte, ~227 s (3 min 47 s) de vorbit cu toți pașii (inclusiv pașii noi 0, 4b și 4c), estimare la 110 cuvinte pe minut. Fără pasul 10: 344 de cuvinte, ~188 s. Fără pașii 5 și 10: 334 de cuvinte, ~182 s. Fără pașii 0, 4b, 4c, 5 și 10: 279 de cuvinte, ~152 s (2 min 32 s). Pașii 0, 4b și 4c nu au minut în bugetul din PRD 21: 4b adaugă ~20 s (cu tastatul adresei și așteptarea răspunsului), 4c ~25 s (pregătirea PDF-ului și fereastra de tipărire), iar pasul 10 e acum mai lung cu ~10 s. Cu toți pașii demo-ul se termină pe la 5:50 pe ceas, mult peste slotul de ~5 minute: sari peste 10, 4c sau 4b. Fără pașii 4b, 4c și 10, pasul 11 vine la 4:10 și se termină pe la 4:30. Pasul 9 cere în plus ~5 s ca să întorci harta la Pechea (nu e în textul vorbit). Măsurați la repetiție.

Dacă rămâi fără timp: sari peste pasul 10 (stratul Sentinel-1, opțional), apoi peste 4c (Export PDF), apoi peste 4b (căutarea), apoi peste pasul 5 (linkul sursei). Pasul 0 se sare mereu dacă ești în urmă: intri înainte de start. Pașii 0, 4b, 4c, 8 și 10 sunt noi.

## Fiecare cifră spusă și de unde vine

| Cifră / fapt spus | Sursă | Stare |
|---|---|---|
| **Numai dacă ești întrebat, nu se spune nesolicitat:** 15 septembrie 2024, 131 de zone | `datasets/pilot-pechea/v4/manifest.json` (`feature_count` 131, `observation_date` 2024-09-15); PRD 7.2. **Nu apar în aplicație**: după #111 cardurile stratului nu mai arată numărul de zone, doar API-ul și manifestul îl au | Sursa e verificată în dataset; publicul nu îl poate vedea pe ecran |
| 14 septembrie 2024, Sentinel-1, 108 zone | manifest (feature_count 108, sensor Sentinel-1); PRD 7.2 | la fel: nu apare în aplicație |
| 17 septembrie 2024, COSMO-SkyMed Second Generation, 237 zone | manifest (237, sensor COSMO-SkyMed Second Generation); PRD 7.2 | la fel: nu apare în aplicație |
| „Copernicus Emergency Management Service", EMSR758, „produs real" | manifest (`source_name`, `attribution`); PRD 7.2, 21 | sigur |
| „Noi doar reparăm geometriile invalide" | manifest (`invalid_geometries_repaired`, `area_ha_before_repair`/`after`); fără cifre rostite | sigur |
| Județul Galați | Textul din aplicație „Pilot: Pechea, Galați County" | sigur |
| Aprox. 4 mm/an (celula `E580800_N5031800`, Galați), mediană 2020–2025, EGMS | `datasets/pilot-pechea/v4/cells/ground_egms_ortho_vertical_2020_2025.csv`: median_mean_velocity_mm_yr = −4,200, 5 puncte; manifestul v4 (`meaning`, perioada 2020-12-09 – 2025-11-25). Locația 45,4359 N, 28,0343 E e centrul celulei (propusă de Raul, verificată cu conversia UTM 35N: 580898 E, 5031896 N; coordonatele inițiale din review-ul lui Ceca cădeau la ~20 m de colț) | Cifra e verificată în fișier. **[VERIFIC]** că aplicația afișează −4,2 mm/an și că punctul cade în celulă |
| Dacă ești întrebat: un punct din celulă coboară cu 17,4 mm/an | același fișier, `min_mean_velocity_mm_yr` = −17,400; limitările din manifest spun că mediana ascunde astfel de puncte | Verificat în fișier. Nu se spune nesolicitat |
| Textele citate din panou („Flooding observed on …", „No flooding mapped…", „No data for…") | `web/src/evidence.ts` | sigure în cod. **[VERIFIC]** că apar pe aplicația pornită |
| Căutarea „Pechea” (4b) | Verificată pe aplicația deployată la 7 dec (c124df8, pilot-pechea v4): întoarce „Pechea, Comuna Pechea, Romania”, ~45,6333 N, 27,8000 E, centrul comunei. „Strada Principală 12, Pechea” dă același rezultat: OpenCage nu găsește strada | Nu spune că aplicația a găsit o stradă sau o casă. Spune „un loc”, „Pechea” |
| 866,7 ha (15 sept) | PRD 7.2 | **Nu e afișat în aplicație.** Se spune doar dacă ești întrebat |

**Nu spune** din oficiu cifrele 131, 108 și 237 (nu se văd în aplicație), nici nicio altă cifră (nici 17,4 mm/an, decât dacă ești întrebat). În special nu 918,4 ha (PRD 7.2 spune să nu fie afișat până nu e explicat), nu 1.078,6 ha / 427,4 ha fără să fie întrebat, nu „inundația a crescut/scăzut între date" (senzori și rezoluții diferite), nimic despre N-of-M sau inundația din 2016 (#86 e în hold).

## Ce lipsește sau nu pot confirma

1. **Aplicația rulată.** Raul a verificat pe `dev` la 73ec843 (v1) cifrele 131, 108 și 237, textele din panou și locurile de clic. De atunci `dev` are v2 (#67) și apoi v3 (#88, cu cele opt straturi de vegetație de vară și stratul Sentinel-1 din octombrie 2016). În #88, locurile de clic de la pașii 4, 6, 7 și 8 au fost verificate pe v3, prin API și în aplicația pornită local: pasul 4 „Flooding observed on 2024-09-15.", pasul 6 „No flooding mapped in this acquisition…", pasul 7 „No data for this area…" (fără rândul „Land use: not assessed"), pasul 8 −4,2 mm/an în `E580800_N5031800`. Coordonatele de la pașii 4, 6 și 7 sunt **aproximative**: alese din date (pasul 4 în zona de 141 ha, la ~240 m de margine; pasul 6 la ~3,8 km de orice zonă CEMS; pasul 7 la ~1,6 km la est de acoperirea tuturor straturilor), nu din poziția satelor, pe care nu am putut-o verifica. Alex confirmă (#87). #74 (aspect), #75 (sign-in), #85 (tile-uri vectoriale), #97/#100/#107 (harta raster), #106/#113 (căutarea de adrese) sunt acum în `dev`, dar scriptul nu a fost repetat pe ele: textele din tabel sunt citite din cod. Rămâne de repetat pe aplicația deployată, cu sign-in pornit.
2. **Starea #52 (testul căii de demo).** Nu pot citi issue-urile #52 și #54 prin API (doar git). #54 depinde de el: confirmă că e închis și că adresa deployată e cea din demo.
3. **Stratul S1 propriu (#69).** Alex a decis să-l arătăm, ca pas opțional (pasul 10). Fără cifre din el: pragurile nu sunt validate, iar acordul cu CEMS First Estimate nu e validare independentă (aceeași imagine Sentinel-1; manifestul `pechea-s1-flood/v1`). Titlul exact al stratului și că apare în listă după #67 sunt **[VERIFIC]**.
4. **Limba.** Alex a decis să existe ambele variante complete (română mai sus, engleză la secțiunea „English version"). Textele din aplicație rămân în engleză și în varianta română.
5. **Repetiții.** Cerința „repetat de două persoane" nu e îndeplinită până nu completați tabelul de mai jos cu timpi reali.
6. **Release.** Demo pe 11 decembrie, freeze pe 10 (PRD).

## English version (complete)

Same steps, times and sources as the Romanian table above. Everything marked [VERIFY] must be checked in the running app at the first rehearsal.

**Before you start**

- [ ] Browser full screen, zoom 100 %. There is **no purple SAMPLE DATA banner**. The label "dataset pilot-pechea v4" does not appear in the panel: the version shows only in a layer's details. [VERIFY]
- [ ] Only "Flood extent, delineation (15 Sep 2024)" is switched on.
- [ ] Click a blue area once, then **Clear selection**. The panel says "Select a mapped area to see its evidence."
- [ ] The Copernicus EMSR758 page is open in a second tab; the fallback (#56) in a third.
- [ ] **Sign-in (#75, `LANDCHECK_AUTH=on`).** With sign-in on, the app shows no data until you sign in. Create the accounts beforehand, each with its own fresh invite code (a code works once; `python -m landcheck.api.accounts invites --count 5` on the server). Sign in on the morning of 11 December with a password: a session lasts 12 hours. "Continue with Google" appears only if the server has a Google client, so do not rely on it. The header shows your email and **Sign out**. With sign-in off (`LANDCHECK_AUTH=off`, the fallback) there is no sign-in screen: skip step 0. [VERIFY] on the deployed address.
- [ ] **Address search (#106).** The header field needs the OpenCage key (`LANDCHECK_GEOCODER_KEY`). Try "Pechea" from step 4b once beforehand; if it says "Address search is not available right now.", skip step 4b. [VERIFY]
- [ ] Raster map: the team Sentinel-1 layer is drawn from image tiles (`/api/v1/tiles/.../{z}/{x}/{y}.png`), which need a session like the rest of the API. If the session has expired, the app returns to the sign-in screen. Sign in again before you start.
- [ ] The team Sentinel-1 layer (#69) is off at the start; switch it on at step 10, with no number from it. The ground stability layer is off at the start; switch it on at step 8. The eight "Summer vegetation (NDVI)" layers (2018-2025) and "Flood extent, Land Check Sentinel-1 (14 Oct 2016)" stay off for the whole demo.
- [ ] The "Land use" section has eight summer vegetation layers and **no** "Not assessed" row. No line in the script relies on "Land use: Not assessed".
- [ ] For step 4c: select a place, leave a layer visible and try **Export PDF** once beforehand.
- [ ] One person speaks, one drives the mouse.

| # | Time | Do (driver) | Everyone sees | Say (English) |
|---|---|---|---|---|
| 0 | before 0:00 | **OPTIONAL, with sign-in on only.** Click **Sign out**, then sign in with the demo account's email and password (do not create an account in front of the audience: an invite code works once) | The "Sign in" screen (Sign in / Create account tabs), then the map | "Land Check needs an account. Accounts are created with an invite code that works once. Signing in." |
| 1 | 0:00 | Nothing. The map of Pechea | "Pilot: Pechea, Galați County. Screening only." | "This is Land Check. An insurance analyst needs to know which documented hazards may matter at a place, before deciding what to inspect. Today we look at Pechea, in Galați County." |
| 2 | 0:30 | Trace the dashed line with the mouse | The coverage boundary | "We started with one zone where public evidence exists: the September 2024 Galați floods. The dashed line shows where the satellite looked. Inside it we have information. Outside it we have none, and the app never mixes the two up." |
| 3 | 1:00 | Point to the layer card, then the credit on the map | Date, sensor, source, credit | "The blue areas are the flood extent of 15 September 2024, published by Copernicus Emergency Management Service. It is a real product, not a generated risk map. The shapes are theirs, and we only repair invalid geometry. The credit stays on the map." |
| 4 | 1:40 | Click the large blue area at the bottom left (about 45.5561 N, 27.6918 E) | "Flooding observed on 2024-09-15." | "One click gives the evidence: what was seen, when, by which source, and with which method and dataset version. Where the source gives no value, it says Not available. We never fill in a zero." |
| 4b | after 4 | **OPTIONAL: skip if short on time or if search does not work.** Type "Pechea" in the header field and press **Search**. The map moves to the centre of the commune of Pechea and selects the place like a click | The search field with "Pechea" (the answer is "Pechea, Comuna Pechea, Romania", the centre of the commune, not a street; under it, the OpenCage note: "Land Check does not log or store it."), then the evidence panel with the note "This describes the area around the point. It is not a finding about one property." If the search fails, a red banner stays on the map. With only the 15 September layer on, the panel says "Not observed" with the warning: a correct result, but do not say the app found a street or a house. Checked on the deployed app (7 Dec) | "We can also search for a place by name. The app finds it on the map and shows the evidence of the area around it, not of a single property." |
| 4c | after 4b | **OPTIONAL: skip if short on time.** With a place selected and a layer visible, click **Export PDF** in the evidence panel, next to "Clear selection". It says "Preparing the PDF. This can take up to 60 seconds. Keep this tab open."; after a few seconds (about 4 s in the first local check) the print window opens. Choose "Save as PDF" or close it | The preparing dialog, then the browser's print window. The report also has the rows "Land use: Not included: this module's layers were switched off for this report" and the same for "Ground stability" (the ground layer is still off at this point), which the audience can see: if asked, that is expected (the layers are off in the demo). The print window opened after about 4 s on the deployed app (checked by Raul, 7 Dec); the report names the place, carries the "area around the point" note and the disclaimer. Try it once beforehand to know how long it takes | "The evidence can be exported as a PDF: the map of the place, the evidence of each layer, the sources and the disclaimer." |
| 5 | 2:15 | Click the source link, then return to the first tab (optional: skipped by default if you are behind) | The EMSR758 page | "Every value can be traced. This is the original Copernicus page." |
| 6 | 2:15 | Click the field between Costache Negri and Pechea, away from the blue (about 45.6380 N, 27.7520 E) | "No flooding mapped in this acquisition. This does not mean the area is safe." | "Here the satellite looked and nothing was mapped. That is one image at one moment. It does not mean this place is safe, and the app says so." |
| 7 | 2:45 | Click east of the dashed line, right of Lupele (about 45.6300 N, 27.8900 E) | "No data for this area. This does not mean the area is safe." | "And this place is outside the source's coverage. No data is not the same as no flood." |
| 8 | 3:15 | Switch on "Ground movement, vertical (EGMS 2020-2025)" in the "Ground stability" section, move to central Galați and click the cell at about 45.4359 N, 28.0343 E (`E580800_N5031800`). Landmark (checked with real clicks): the cell is in central Galați, just east of the "Micro 14" label and north-west of "Galați". "Micro 14" shows only at high zoom, 3-4 steps in from the overview; no street name shows. The coordinates cannot be read in the app (clicking the cell does not show them): the only check is the value in the panel, "-4.2 mm/year" | The "Ground stability" evidence | "Now Galați. The ground stability layer shows the vertical movement measured by EGMS, as the median of each 200 m cell, from 2020 to 2025. Here the ground sinks by about 4 millimetres a year. It's a measured value, not a class: we don't turn it into a risk level without a cited source." |
| 9 | 3:55 | **First move the map back to Pechea** (after step 8 the map is still on Galați, and switching on a layer does not move it), then switch on 14 and 17 September, one at a time | The map returns to Pechea, then two more layers | "Each layer is a separate observation from a different satellite: Sentinel-1 on 14 September and COSMO-SkyMed Second Generation on 17 September. That is why we show them separately." |
| 10 | 4:10 | **OPTIONAL: skip if time is short.** Switch off 14 and 17 September, then switch on "Flood extent, Land Check Sentinel-1 (14 Sep 2024)" | Teal patches drawn from 10 m pixels; square pixels show when zoomed in. Legend: "Drawn from the 10 m source pixels. A click selects the grid cell." [VERIFY] | "This is a layer we made ourselves, also from Sentinel-1 radar, for the same date. The map draws it from the 10 metre source pixels; a click still selects the cell, and the evidence comes from the cell. We do not present it as validated: the thresholds are not validated, and agreement with the Copernicus map is not independent validation, because that map comes from the same image. We keep it as a comparison layer, and the Copernicus layers stay the reference." |
| 11 | 4:35 | Point to the line at the bottom (the disclaimer) | The disclaimer | "Land Check speeds up screening and shows its evidence. It does not replace an inspection or an underwriting decision. Thank you." |

If you run out of time, skip step 10 (the Sentinel-1 layer, optional), then step 4c (Export PDF), then step 4b (address search), then step 5 (the source link). Always skip step 0 if you are behind: sign in before you start. With all steps the demo runs to about 5:50 on the clock, well past the slot of about 5 minutes, so drop 10, 4c or 4b. Without 4b, 4c and 10 the closing (step 11) starts at 4:10 instead of 4:35. Step 9 needs about 5 extra seconds to move the map back to Pechea (it is not in the spoken text). Steps 0, 4b, 4c, 8 and 10 are new. Steps 0, 4b and 4c have no minute in the PRD 21 budget: 4b adds about 20 seconds and 4c about 25.

**Numbers you may say (English):** about 4 mm/year in the Galați cell (step 8), Only if asked: 131, 108 and 237 areas, with dates 15, 14 and 17 September 2024. They do not appear in the app (since #111 the layer cards show no count), only in the API and the manifest (PRD 7.2); do not say them unprompted. Sources are the same as in the Romanian table. The search "Pechea" (step 4b) was checked on the deployed app on 7 Dec (c124df8, pilot-pechea v4): it returns the centre of the commune. "Strada Principală 12, Pechea" gives the same result, because OpenCage does not find the street, so never say the app found a street or a house. 866.7 ha only if asked (PRD 7.2, not shown in the app). Never 918.4 ha, never "the flood grew or shrank", nothing about N-of-M or 2016.

**If something goes wrong**

| Problem | Do |
|---|---|
| Background map is blank | Keep going. Zones, clicks and evidence still work |
| "Evidence could not be loaded. Try again." | Click **Try again** once, then say "this is how the app shows an error" and go to the fallback |
| Wrong area selected | **Clear selection** |
| Source page does not open | Use the open tab, or skip step 5 |
| Purple SAMPLE DATA banner | Stop and use the fallback. Never present sample data as a result |
| Site does not open | Local app, then recording or screenshots (#56) |
| The "Sign in" screen appears mid-demo ("Your session has ended. Sign in again.”) | The session expired (12 hours) or the cookie is gone. Sign in again with email and password. If that fails, fall back to the local app with `LANDCHECK_AUTH=off` |
| Export PDF says "The export failed. No PDF was created." | **Try again** once, then skip step 4c. No print window opens if the preparation failed |
| Search says "Address search is not available right now." or "No place was found…" | Skip step 4b and click the map. The app works without the geocoder |
| Search says "…is outside the areas where Land Check has data. This does not mean the area is safe." | That is the correct answer for an address outside coverage. Read it like step 7 |
| Search says "Too many searches in a short time." | The limit is 10 a minute. Wait a minute or skip step 4b |
| The team Sentinel-1 layer stays empty or shows "failed" in the list | The raster tiles did not load (expired session or request limit). Switch the layer off, say it is optional, and go to step 11 |

**Likely questions**

| Question | Answer |
|---|---|
| Is this a risk score? | No. We show documented evidence, with no class, score or probability. |
| So an empty area is safe? | No. It means one image did not show flooding there. |
| How accurate is it? | These are Copernicus rapid-mapping results. Radar can miss shallow water, water under vegetation and water between buildings. The limits are listed next to every result. |
| Does it cover the whole county? | No. The flood layer covers the Pechea area inside the dashed line. |
| Can it decide on a policy? | No. It is screening, not an engineering survey, legal determination or underwriting decision. |
| Why does a vegetation cell say "Land use observed on…"? | That is the app's wording and Ceca may change it to "Summer vegetation observed on…" (the layer itself says it is not a land-use or crop type). Do not quote it in the demo. |
| Is the data free to use? | The sources allow reuse with credit, and no non-commercial clause was found (PRD D-03; I did not re-read it). |
| Who has access? | With sign-in on, only accounts created with an invite code, using a password or Google. Passwords are kept only as hashes. Without an account, neither the data nor the raster tiles load. |
| What happens to the address I search? | It is sent to OpenCage (data © OpenStreetMap) to find it on the map. Land Check does not log or store it, and the app says so under the search field. |
| Why does the Sentinel-1 layer look finer than the cells? | The map draws it from the 10 m source pixels. A click still selects the 200 m cell, and the evidence quotes the cell. |

## Dacă ceva merge prost (din #61, adaptat la textele din cod)

| Problemă | Ce faci |
|---|---|
| Harta de fundal e goală | Continui. Zonele, clicurile și dovezile merg |
| „Evidence could not be loaded. Try again." | **Try again** o dată. Apoi „așa arată aplicația o eroare" și treci la fallback |
| Zonă greșită selectată | **Clear selection** |
| Pagina sursă nu se deschide | Tabul deja deschis sau sari pasul 5 |
| Apare bannerul SAMPLE DATA | Oprește-te, folosește fallback-ul. Niciodată date de probă prezentate ca rezultat |
| Site-ul nu se deschide | Aplicația locală, apoi înregistrarea/capturile (#56) (ordinea din PRD 21) |
| Apare ecranul „Sign in” în mijlocul demo-ului („Your session has ended. Sign in again.”) | Sesiunea a expirat (12 ore) sau cookie-ul a dispărut. Intră din nou cu emailul și parola. Dacă nu merge, planul de rezervă e aplicația locală cu `LANDCHECK_AUTH=off` |
| Export PDF scrie „The export failed. No PDF was created.” | **Try again** o dată, apoi sari pasul 4c. Nu apare nicio fereastră de tipărire dacă pregătirea a eșuat |
| Căutarea scrie „Address search is not available right now.” sau „No place was found…” | Sari pasul 4b și dă clic pe hartă. Aplicația merge și fără geocoder |
| Căutarea scrie „…is outside the areas where Land Check has data. This does not mean the area is safe.” | E răspunsul corect pentru o adresă din afara acoperirii. Citește-l ca la pasul 7 |
| Căutarea scrie „Too many searches in a short time.” | Limita e 10 pe minut. Așteaptă un minut sau sari pasul 4b |
| Stratul S1 propriu rămâne gol sau apare „failed” în listă | Plăcile raster nu s-au încărcat (sesiune expirată sau limită de cereri). Oprește stratul, spune că e opțional și treci la pasul 11 |

## Întrebări probabile (răspunsuri din PRD/aplicație)

| Întrebare | Răspuns |
|---|---|
| E un scor de risc? | Nu. Arătăm dovezi documentate, fără clasă, scor sau probabilitate. |
| Zona goală e sigură? | Nu. O imagine nu a arătat inundație acolo. |
| Cât de exact? | Rezultate Copernicus de cartografiere rapidă. Radarul poate rata apa puțin adâncă, apa sub vegetație sau între clădiri. Limitele sunt lângă fiecare rezultat. |
| Acoperă tot județul? | Nu. Stratul de inundații acoperă zona Pechea din linia întreruptă. |
| Poate decide o poliță? | Nu. E screening, nu expertiză tehnică, determinare juridică sau decizie de subscriere. |
| De ce zice „Land use observed on…” la o celulă de vegetație? | Formularea e a aplicației și poate fi schimbată de Ceca în „Summer vegetation observed on…” (stratul însuși spune că nu e tip de folosință sau cultură). Nu o cita în demo. |
| Datele sunt libere? | Sursele permit reutilizarea cu credit; nu am găsit clauză necomercială (PRD D-03, nu l-am recitit eu). |
| Cine are acces? | Cu sign-in pornit, doar conturile create cu un cod de invitație, cu parolă sau cu Google. Parolele se păstrează doar ca hash. Fără cont, nici datele, nici plăcile raster nu se încarcă. |
| Ce se întâmplă cu adresa căutată? | Se trimite la OpenCage (date © OpenStreetMap) ca să fie găsită pe hartă. Land Check nu o înregistrează și nu o păstrează, iar aplicația o spune sub câmpul de căutare. |
| De ce stratul S1 pare mai fin decât celulele? | Harta îl desenează din pixelii sursei, de 10 m. Un clic alege tot celula de 200 m, iar dovada citează celula. |

## Repetiții (completați doar cu timpi reali)

| Data | Vorbește | Conduce | Timp | Note |
|---|---|---|---|---|
| | | | | |
| | | | | |
