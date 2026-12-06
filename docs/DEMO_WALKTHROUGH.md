# Demo walkthrough: Pechea (#54, LC-26) / Script demo: Pechea

Română și engleză. Baza: PRD secțiunea 21 (pași și minute), draftul din PR #61 și starea `dev` (commit 73ec843). Slotul e de aproximativ 5 minute (PRD 21). Demo-ul rămâne pe 11 decembrie 2026 (decis de Alex). Scriptul e complet în română și în engleză, ca să puteți alege.

**Ce nu pot verifica de aici:** aplicația nu rulează în containerul meu. Tot ce e marcat **[VERIFIC]** trebuie confirmat pe aplicația pornită, la repetiție. Nu am timpi de repetiție reali; tabelul de la final rămâne gol până îi măsurați voi doi.

## Înainte de start (aceeași listă ca în #61, verificată cu textele din codul `web/src`)

- [ ] Fereastra plină, zoom 100 %. Panoul din stânga arată `dataset pilot-pechea v3` și **nu** există bannerul mov SAMPLE DATA. **[VERIFIC]**
- [ ] Doar „Flood extent, delineation (15 Sep 2024)" e bifat.
- [ ] Clic o dată pe o zonă albastră, apoi **Clear selection**. Panoul spune „Select a mapped area to see its evidence."
- [ ] Pagina Copernicus EMSR758 e deschisă în al doilea tab; fallback-ul (#56) în al treilea.
- [ ] Autentificare cu un cod de invitație nou, dacă aplicația cere (#74/#75). **[VERIFIC după merge]**
- [ ] Stratul Sentinel-1 propriu (#69) e oprit la start; îl pornești la pasul 10, fără nicio cifră din el. Stratul de stabilitate a terenului e oprit la start; îl pornești la pasul 8. Cele opt straturi „Summer vegetation (NDVI)" (2018–2025) și „Flood extent, Land Check Sentinel-1 (14 Oct 2016)" rămân oprite tot demo-ul.
- [ ] Un om vorbește, unul conduce mouse-ul.

## Pașii

Minutele sunt cele din PRD 21 (buget, nu măsurătoare). „Cuvinte" = cât are textul românesc; la ritm de 110 cuvinte pe minut (estimare, nu măsurătoare) vezi coloana „Vorbit".

| # | Minut | Acțiune (conduce) | Se vede pe ecran | Text vorbit (română) | Cuv. | Vorbit |
|---|---|---|---|---|---|---|
| 1 | 0:00 | Nimic. Harta Pechea | Harta, „Pilot: Pechea, Galați County. Screening only." | „Acesta este Land Check. Un analist de asigurări trebuie să știe ce pericole documentate pot conta într-un loc, înainte să decidă ce inspectează. Azi ne uităm la Pechea, în județul Galați." | 31 | ~17 s |
| 2 | 0:30 | Trasează cu mouse-ul linia întreruptă | Limita de acoperire | „Am început cu o singură zonă unde există dovezi publice: inundațiile din septembrie 2024 din Galați. Linia întreruptă arată unde s-a uitat satelitul. În interior avem informație, în afară nu avem, și aplicația nu le amestecă niciodată." | 37 | ~20 s |
| 3 | 1:00 | Arată cardul stratului, apoi creditul de pe hartă | Dată, senzor, sursă, credit | „Zonele albastre sunt extinderea inundației din 15 septembrie 2024, publicată de Copernicus Emergency Management Service. Este un produs real, nu o hartă de risc generată. Sunt 131 de zone cartografiate. Formele sunt ale lor. Noi doar reparăm geometriile invalide. Creditul rămâne pe hartă." | 43 | ~23 s |
| 4 | 1:40 | Clic pe zona albastră mare din stânga jos (aprox. 45,5561 N, 27,6918 E) | „Flooding observed on 2024-09-15." | „Un clic dă dovada: ce s-a văzut, când, de la ce sursă și cu ce metodă și versiune de date. Acolo unde sursa nu dă o valoare scrie «Not available». Nu completăm niciodată cu zero." | 35 | ~19 s |
| 5 | 2:15 | Clic pe linkul sursei, apoi înapoi la primul tab (opțional: se sare implicit dacă ești în urmă) | Pagina EMSR758 | „Fiecare valoare se poate urmări. Aceasta este pagina originală Copernicus." | 10 | ~5 s |
| 6 | 2:15 | Clic pe câmpul dintre Costache Negri și Pechea, departe de albastru (aprox. 45,6380 N, 27,7520 E) | „No flooding mapped in this acquisition. This does not mean the area is safe." | „Aici satelitul s-a uitat și nu a cartografiat nimic. E o imagine, la un moment dat. Nu înseamnă că locul e sigur, iar aplicația o spune." | 26 | ~14 s |
| 7 | 2:45 | Clic la est de linia întreruptă, în dreapta lui Lupele (aprox. 45,6300 N, 27,8900 E) | „No data for this area. This does not mean the area is safe." | „Iar acest loc e în afara acoperirii sursei. Lipsa datelor nu e același lucru cu lipsa inundației." | 17 | ~9 s |
| 8 | 3:15 | Bifează stratul de stabilitate a terenului, mută harta în centrul Galațiului și dă clic pe celula de la aprox. 45,4359 N, 28,0343 E (`E580800_N5031800`) | Evidența stratului „Ground stability" | „Trecem la Galați. Stratul de stabilitate a terenului arată viteza verticală măsurată din EGMS, ca mediană pe celule de 200 m, din 2020 până în 2025. Aici terenul coboară cu aproximativ 4 milimetri pe an. Valoarea e măsurată, nu clasificată: nu o transformăm într-un nivel de risc fără o sursă citată." | 51 | ~28 s |
| 9 | 3:55 | Bifează 14 și 17 septembrie, pe rând | Încă două straturi | „Fiecare strat e o observație separată, de la alt satelit: Sentinel-1 pe 14 septembrie, 108 zone, și COSMO-SkyMed Second Generation pe 17 septembrie, 237 zone. De aceea le arătăm separat." | 30 | ~16 s |
| 10 | 4:10 | **OPȚIONAL: de sărit dacă lipsește timpul.** Oprește 14 și 17 septembrie, apoi bifează stratul „Flood extent, Land Check Sentinel-1 (14 Sep 2024)" | Celule mici, albastru-verzui | „Acesta este un strat făcut de noi, tot din radar Sentinel-1, pentru aceeași dată. Nu îl dăm drept rezultat validat: pragurile nu sunt validate, iar acordul cu harta Copernicus nu este o validare independentă, pentru că și ea vine din aceeași imagine. Îl păstrăm ca strat de comparație, iar cele Copernicus rămân referința." | 53 | ~29 s |
| 11 | 4:35 | Arată rândul de jos (disclaimerul) | Disclaimerul | „Land Check grăbește triajul și își arată dovezile. Nu înlocuiește o inspecție sau o decizie de subscriere. Mulțumim." | 18 | ~10 s |

Total: 351 de cuvinte, ~191 s (3 min 11 s) de vorbit cu toți pașii, estimare la 110 cuvinte pe minut. Fără pasul 10: 298 de cuvinte, ~163 s. Fără pașii 5 și 10: 288 de cuvinte, ~157 s (2 min 37 s). Pe ceas, cu toți pașii demo-ul se termină pe la 4:55 (minutele din tabel, buget). Fără pasul 10, pasul 11 vine la 4:10 și se termină pe la 4:30. Măsurați la repetiție.

Dacă rămâi fără timp: sari peste pasul 10 (stratul Sentinel-1, opțional), apoi peste pasul 5 (linkul sursei). Pașii 8 și 10 sunt noi.

## Fiecare cifră spusă și de unde vine

| Cifră / fapt spus | Sursă | Stare |
|---|---|---|
| 15 septembrie 2024, 131 de zone | `datasets/pilot-pechea/v3/manifest.json` (`feature_count` 131, `observation_date` 2024-09-15); PRD 7.2. În aplicație: cardul stratului, „Features" | Sursa e verificată în dataset. **[VERIFIC]** că aplicația afișează 131 |
| 14 septembrie 2024, Sentinel-1, 108 zone | manifest (feature_count 108, sensor Sentinel-1); PRD 7.2 | la fel, **[VERIFIC]** pe card |
| 17 septembrie 2024, COSMO-SkyMed Second Generation, 237 zone | manifest (237, sensor COSMO-SkyMed Second Generation); PRD 7.2 | la fel, **[VERIFIC]** pe card |
| „Copernicus Emergency Management Service", EMSR758, „produs real" | manifest (`source_name`, `attribution`); PRD 7.2, 21 | sigur |
| „Noi doar reparăm geometriile invalide" | manifest (`invalid_geometries_repaired`, `area_ha_before_repair`/`after`); fără cifre rostite | sigur |
| Județul Galați | Textul din aplicație „Pilot: Pechea, Galați County" | sigur |
| Aprox. 4 mm/an (celula `E580800_N5031800`, Galați), mediană 2020–2025, EGMS | `datasets/pilot-pechea/v3/cells/ground_egms_ortho_vertical_2020_2025.csv`: median_mean_velocity_mm_yr = −4,200, 5 puncte; manifestul v3 (`meaning`, perioada 2020-12-09 – 2025-11-25). Locația 45,4359 N, 28,0343 E e centrul celulei (propusă de Raul, verificată cu conversia UTM 35N: 580898 E, 5031896 N; coordonatele inițiale din review-ul lui Ceca cădeau la ~20 m de colț) | Cifra e verificată în fișier. **[VERIFIC]** că aplicația afișează −4,2 mm/an și că punctul cade în celulă |
| Dacă ești întrebat: un punct din celulă coboară cu 17,4 mm/an | același fișier, `min_mean_velocity_mm_yr` = −17,400; limitările din manifest spun că mediana ascunde astfel de puncte | Verificat în fișier. Nu se spune nesolicitat |
| Textele citate din panou („Flooding observed on …", „No flooding mapped…", „No data for…") | `web/src/evidence.ts` | sigure în cod. **[VERIFIC]** că apar pe aplicația pornită |
| 866,7 ha (15 sept) | PRD 7.2 | **Nu e afișat în aplicație.** Se spune doar dacă ești întrebat |

**Nu spune:** nicio altă cifră (nici 17,4 mm/an, decât dacă ești întrebat). În special nu 918,4 ha (PRD 7.2 spune să nu fie afișat până nu e explicat), nu 1.078,6 ha / 427,4 ha fără să fie întrebat, nu „inundația a crescut/scăzut între date" (senzori și rezoluții diferite), nimic despre N-of-M sau inundația din 2016 (#86 e în hold).

## Ce lipsește sau nu pot confirma

1. **Aplicația rulată.** Raul a verificat pe `dev` la 73ec843 (v1) cifrele 131, 108 și 237, textele din panou și locurile de clic. De atunci `dev` are v2 (#67) și apoi v3 (#88, cu cele opt straturi de vegetație de vară și stratul Sentinel-1 din octombrie 2016). În #88, locurile de clic de la pașii 4, 6, 7 și 8 au fost verificate pe v3, prin API și în aplicația pornită local: pasul 4 „Flooding observed on 2024-09-15.", pasul 6 „No flooding mapped in this acquisition…", pasul 7 „No data for this area…" (fără rândul „Land use: not assessed"), pasul 8 −4,2 mm/an în `E580800_N5031800`. Coordonatele de la pașii 4, 6 și 7 sunt **aproximative**: alese din date (pasul 4 în zona de 141 ha, la ~240 m de margine; pasul 6 la ~3,8 km de orice zonă CEMS; pasul 7 la ~1,6 km la est de acoperirea tuturor straturilor), nu din poziția satelor, pe care nu am putut-o verifica. Alex confirmă (#87). Rămâne de repetat pe aplicația deployată, după #74, #75 și #85 (aspect, autentificare, tile-uri de la zoom 8).
2. **Starea #52 (testul căii de demo).** Nu pot citi issue-urile #52 și #54 prin API (doar git). #54 depinde de el: confirmă că e închis și că adresa deployată e cea din demo.
3. **Stratul S1 propriu (#69).** Alex a decis să-l arătăm, ca pas opțional (pasul 10). Fără cifre din el: pragurile nu sunt validate, iar acordul cu CEMS First Estimate nu e validare independentă (aceeași imagine Sentinel-1; manifestul `pechea-s1-flood/v1`). Titlul exact al stratului și că apare în listă după #67 sunt **[VERIFIC]**.
4. **Limba.** Alex a decis să existe ambele variante complete (română mai sus, engleză la secțiunea „English version"). Textele din aplicație rămân în engleză și în varianta română.
5. **Repetiții.** Cerința „repetat de două persoane" nu e îndeplinită până nu completați tabelul de mai jos cu timpi reali.
6. **Release.** Demo pe 11 decembrie, freeze pe 10 (PRD).

## English version (complete)

Same steps, times and sources as the Romanian table above. Everything marked [VERIFY] must be checked in the running app at the first rehearsal.

**Before you start**

- [ ] Browser full screen, zoom 100 %. The left panel says `dataset pilot-pechea v3` and there is **no purple SAMPLE DATA banner**. [VERIFY]
- [ ] Only "Flood extent, delineation (15 Sep 2024)" is switched on.
- [ ] Click a blue area once, then **Clear selection**. The panel says "Select a mapped area to see its evidence."
- [ ] The Copernicus EMSR758 page is open in a second tab; the fallback (#56) in a third.
- [ ] Sign in with a fresh invite code if the app asks (#74/#75). [VERIFY after merge]
- [ ] The team Sentinel-1 layer (#69) is off at the start; switch it on at step 10, with no number from it. The ground stability layer is off at the start; switch it on at step 8. The eight "Summer vegetation (NDVI)" layers (2018-2025) and "Flood extent, Land Check Sentinel-1 (14 Oct 2016)" stay off for the whole demo.
- [ ] One person speaks, one drives the mouse.

| # | Time | Do (driver) | Everyone sees | Say (English) |
|---|---|---|---|---|
| 1 | 0:00 | Nothing. The map of Pechea | "Pilot: Pechea, Galați County. Screening only." | "This is Land Check. An insurance analyst needs to know which documented hazards may matter at a place, before deciding what to inspect. Today we look at Pechea, in Galați County." |
| 2 | 0:30 | Trace the dashed line with the mouse | The coverage boundary | "We started with one zone where public evidence exists: the September 2024 Galați floods. The dashed line shows where the satellite looked. Inside it we have information. Outside it we have none, and the app never mixes the two up." |
| 3 | 1:00 | Point to the layer card, then the credit on the map | Date, sensor, source, credit | "The blue areas are the flood extent of 15 September 2024, published by Copernicus Emergency Management Service. It is a real product, not a generated risk map. There are 131 mapped areas. The shapes are theirs, and we only repair invalid geometry. The credit stays on the map." |
| 4 | 1:40 | Click the large blue area at the bottom left (about 45.5561 N, 27.6918 E) | "Flooding observed on 2024-09-15." | "One click gives the evidence: what was seen, when, by which source, and with which method and dataset version. Where the source gives no value, it says Not available. We never fill in a zero." |
| 5 | 2:15 | Click the source link, then return to the first tab (optional: skipped by default if you are behind) | The EMSR758 page | "Every value can be traced. This is the original Copernicus page." |
| 6 | 2:15 | Click the field between Costache Negri and Pechea, away from the blue (about 45.6380 N, 27.7520 E) | "No flooding mapped in this acquisition. This does not mean the area is safe." | "Here the satellite looked and nothing was mapped. That is one image at one moment. It does not mean this place is safe, and the app says so." |
| 7 | 2:45 | Click east of the dashed line, right of Lupele (about 45.6300 N, 27.8900 E) | "No data for this area. This does not mean the area is safe." | "And this place is outside the source's coverage. No data is not the same as no flood." |
| 8 | 3:15 | Switch on the ground stability layer, move to central Galați and click the cell at about 45.4359 N, 28.0343 E (`E580800_N5031800`) | The "Ground stability" evidence | "Now Galați. The ground stability layer shows the vertical movement measured by EGMS, as the median of each 200 m cell, from 2020 to 2025. Here the ground sinks by about 4 millimetres a year. It's a measured value, not a class: we don't turn it into a risk level without a cited source." |
| 9 | 3:55 | Switch on 14 and 17 September, one at a time | Two more layers | "Each layer is a separate observation from a different satellite: Sentinel-1 on 14 September, 108 areas, and COSMO-SkyMed Second Generation on 17 September, 237 areas. That is why we show them separately." |
| 10 | 4:10 | **OPTIONAL: skip if time is short.** Switch off 14 and 17 September, then switch on "Flood extent, Land Check Sentinel-1 (14 Sep 2024)" | Small cells, teal | "This is a layer we made ourselves, also from Sentinel-1 radar, for the same date. We do not present it as validated: the thresholds are not validated, and agreement with the Copernicus map is not independent validation, because that map comes from the same image. We keep it as a comparison layer, and the Copernicus layers stay the reference." |
| 11 | 4:35 | Point to the line at the bottom (the disclaimer) | The disclaimer | "Land Check speeds up screening and shows its evidence. It does not replace an inspection or an underwriting decision. Thank you." |

If you run out of time, skip step 10 (the Sentinel-1 layer, optional), then step 5 (the source link). Without step 10 the closing (step 11) starts at 4:10 instead of 4:35. Steps 8 and 10 are new.

**Numbers you may say (English):** about 4 mm/year in the Galați cell (step 8), 131, 108 and 237 areas, with dates 15, 14 and 17 September 2024. Sources are the same as in the Romanian table. 866.7 ha only if asked (PRD 7.2, not shown in the app). Never 918.4 ha, never "the flood grew or shrank", nothing about N-of-M or 2016.

**If something goes wrong**

| Problem | Do |
|---|---|
| Background map is blank | Keep going. Zones, clicks and evidence still work |
| "Evidence could not be loaded. Try again." | Click **Try again** once, then say "this is how the app shows an error" and go to the fallback |
| Wrong area selected | **Clear selection** |
| Source page does not open | Use the open tab, or skip step 5 |
| Purple SAMPLE DATA banner | Stop and use the fallback. Never present sample data as a result |
| Site does not open | Local app, then recording or screenshots (#56) |

**Likely questions**

| Question | Answer |
|---|---|
| Is this a risk score? | No. We show documented evidence, with no class, score or probability. |
| So an empty area is safe? | No. It means one image did not show flooding there. |
| How accurate is it? | These are Copernicus rapid-mapping results. Radar can miss shallow water, water under vegetation and water between buildings. The limits are listed next to every result. |
| Does it cover the whole county? | No. The flood layer covers the Pechea area inside the dashed line. |
| Can it decide on a policy? | No. It is screening, not an engineering survey, legal determination or underwriting decision. |
| Is the data free to use? | The sources allow reuse with credit, and no non-commercial clause was found (PRD D-03; I did not re-read it). |

## Dacă ceva merge prost (din #61, adaptat la textele din cod)

| Problemă | Ce faci |
|---|---|
| Harta de fundal e goală | Continui. Zonele, clicurile și dovezile merg |
| „Evidence could not be loaded. Try again." | **Try again** o dată. Apoi „așa arată aplicația o eroare" și treci la fallback |
| Zonă greșită selectată | **Clear selection** |
| Pagina sursă nu se deschide | Tabul deja deschis sau sari pasul 5 |
| Apare bannerul SAMPLE DATA | Oprește-te, folosește fallback-ul. Niciodată date de probă prezentate ca rezultat |
| Site-ul nu se deschide | Aplicația locală, apoi înregistrarea/capturile (#56) (ordinea din PRD 21) |

## Întrebări probabile (răspunsuri din PRD/aplicație)

| Întrebare | Răspuns |
|---|---|
| E un scor de risc? | Nu. Arătăm dovezi documentate, fără clasă, scor sau probabilitate. |
| Zona goală e sigură? | Nu. O imagine nu a arătat inundație acolo. |
| Cât de exact? | Rezultate Copernicus de cartografiere rapidă. Radarul poate rata apa puțin adâncă, apa sub vegetație sau între clădiri. Limitele sunt lângă fiecare rezultat. |
| Acoperă tot județul? | Nu. Stratul de inundații acoperă zona Pechea din linia întreruptă. |
| Poate decide o poliță? | Nu. E screening, nu expertiză tehnică, determinare juridică sau decizie de subscriere. |
| Datele sunt libere? | Sursele permit reutilizarea cu credit; nu am găsit clauză necomercială (PRD D-03, nu l-am recitit eu). |

## Repetiții (completați doar cu timpi reali)

| Data | Vorbește | Conduce | Timp | Note |
|---|---|---|---|---|
| | | | | |
| | | | | |
