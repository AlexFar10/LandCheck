# P100-1 Romanian seismic design code (ag and Tc zoning)

| Field | Value |
|---|---|
| Card id | `p100-seismic-zoning` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `not-verified` |
| Provider | Ministerul Dezvoltării, Lucrărilor Publice și Administrației (MDLPA) approves the code. Technical authoring by INCD URBAN-INCERC (not confirmed on a primary page) |
| Product and version | P100-1/2013, approved by order of the minister of regional development and public administration no. 2.465/2013 (per Law 212/2022 text, see Evidence). Successor P 100-1/2025: a news report says it was approved by Order no. 1.539/2026 published 21 December 2026 in Monitorul Oficial no. 1042, mandatory from 21 December 2028. That rests on one news article and was **not checked** against Monitorul Oficial |
| Covers Galați County | not confirmed. The code covers Romania. No page showing the ag or Tc rows for Galați or Tecuci could be read |
| Access | The 2013 PDF is posted at `https://mobee.infp.ro/images/content-images/Despre-cutremure/Efectele-cutremurelor/P100-1-2013.pdf`, but that host serves a certificate for other names (geoedulab.ro), so it cannot be fetched with verification (not bypassed). Draft of the 2025 edition (EU TRIS notification 2024/0706/RO, English translation): `https://technical-regulation-information-system.ec.europa.eu/en/notification/26527/text/D/EN` (PDF, 2,760,967 bytes, downloaded and read with the local PDF text tool). No login |
| Format and CRS | PDF. Maps are printed figures. A GIS or digital version of the ag and Tc maps was **not found**. No CRS |
| Resolution or scale | 2013 code gives ag and Tc per locality in an annex and as national maps (per web summaries, not read first-hand). Unconfirmed |
| Time | 2013 edition in force at 2026-12-24. 2025 edition approved 21 December 2026 per news report, mandatory in 2028 |
| Size for the county | Not measured |
| Licence | No licence statement found. Possible exclusion from copyright under Law 8/1996 art. 9 (see below) |
| Commercial-facing use | unclear. See legal note |
| Derived data in a public repo | unclear. See legal note |
| Attribution text | None required found. Suggested neutral credit: "Cod de proiectare seismică P100-1/2013, MDRAP" |

## What it would add to Land Check

- Hazard type: a design-code zone, not a measured hazard. It tells what ground acceleration (ag) and corner period (Tc) the code uses for design in a locality.
- Layer kind: if values exist per locality, a source polygon layer is not possible (the code lists points or localities, not polygons). A digital zoning would have to be built by hand from the printed map, which is a derived work with the risk of error.
- `classification` would be the code's own category if any (for example an ag class), `measurement` the ag value, `unit` `g` (new unit string).
- Must NOT be read as the site seismic hazard at a property, nor as the building's compliance with the code.

## Values for Galați and Tecuci

**Not confirmed. No ag or Tc for Galați or Tecuci was found in any official text read.**

- The 2025 draft (English translation from the TRIS notification, 268 pages, text extracted) says ag-type values live in Annex A: "values T C for the horizontal components of ground movement for checks at SLU and SLS are provided in Annex A". The notified file contains chapters 1 to 11 only. Annex A and the zoning maps are **not in the extracted text** (searches for "Galați", "Tecuci" found only the line below, and the text ends with chapter 11). So the draft does not give them either as table or map within what was read.
- The only place Galați appears is the importance-and-exposure zoning in the draft (paragraph 3.1, items (ii) and (jj)): "Zone 2, which includes all territorial administrative units in the counties of Argeș, Bacău, Botoșani, Brăila, Bucharest, Buzău, Călărași, Constanța, Covasna, Dâmbovița, Dolj, Galați, Giurgiu, Gorj, Harghita, Ialomița, Iași, Ilfov, Mehedinți, Neamț, Olt, Prahova, Suceava, Teleorman, Tulcea, Vâlcea, Vaslui, Vrancea." It is used to choose importance and exposure factors in Table 3.1. It is not an ag or Tc value. Tecuci is a town in Galați County, so it falls under this same zone, but it has no row of its own in what was read.
- Draft edition, not an in-force text. The 2013 text could not be fetched (certificate mismatch on the only copy found), so no 2013 Annex A row was read.

## Official check of the new code

- Official confirmation of Order 1.539/2026, Monitorul Oficial no. 1042 of 21 December 2026 and the 21 December 2028 date: **not obtained.** legislatie.just.ro search returned nothing for it (the search form returned no usable results over GET) and monitoruloficial.ro's front page had no mention. Web search restricted to official domains returned only the 2024 public consultation (e-consultare.gov.ro) and legislation that still cites the 2013 code. The only source remains the alba24 article. Treat the new code's approval and dates as **unverified**.
- Official confirmation of the 2013 order: legislatie.just.ro document 299715 (a technical regulation, `REGLEMENTARI 23/06/2025`) cites the code as "codul de proiectare P 100-1, aprobat prin Ordinul ministrului dezvoltării regionale și administrației publice nr. 2465/2013, cu modificările și completările ulterioare". So Order 2465/2013 approving P100-1 is confirmed by an official source, with later amendments.

## Legal note: Law 8/1996 art. 9

Read on legislatie.just.ro (consolidated text, republished):

> "Articolul 9 Nu pot beneficia de protecția legală a dreptului de autor următoarele: a) ideile, teoriile, conceptele, descoperirile științifice, procedeele, metodele de funcționare sau conceptele matematice ca atare și invențiile, conținute într-o operă, oricare ar fi modul de preluare, de scriere, de explicare sau de exprimare; b) textele oficiale de natură politică, legislativă, administrativă, judiciară și traducerile oficiale ale acestora; c) simbolurile oficiale ale statului, ale autorităților publice și ale organizațiilor, cum ar fi: stema, sigiliul, drapelul, emblema, blazonul, insigna, ecusonul și medalia; d) mijloacele de plată; e) știrile și informațiile de presă; f) simplele fapte și date."

Reading: art. 9 b) excludes "official texts of a legislative or administrative nature". P100-1 is approved by a ministerial order, so its text is plausibly an official administrative or legislative text. But a maps figure, a commentary volume or a version prepared and sold by a publisher is not clearly covered. Art. 9 f) ("simple facts and data") may also help for a table of ag values. This scout cannot decide it. It is a legal question: **needs a lawyer or MDLPA confirmation** before the maps are redrawn into a published layer.

## Unknowns

- ag and Tc for Galați and Tecuci (above). Needs the 2013 Annex A (or the 2025 Annex A) from MDLPA or Monitorul Oficial.
- Whether the 2025 edition keeps the 2013 maps or replaces them. The TRIS notification page says the revision changes the design seismic action over the national territory and raises the reference return period from 225 to 475 years, and that Chapters 1 to 11 and Annex A are normative. Whether Annex A holds locality tables was not confirmed.
- Whether MDLPA or URBAN-INCERC publishes a digital (GIS) zoning. None found. Contact MDLPA or INCD URBAN-INCERC.
- Whether the news report on Order 1.539/2026 is correct. Check Monitorul Oficial no. 1042.
- Whether the PDF on the INFP "mobee" host is an authorised copy.

## Evidence

- https://alba24.ro/noi-reguli-pentru-constructia-cladirilor-in-romania-a-fost-aprobat-noul-cod-de-proiectare-seismica-cand-devine-obligatoriu-1173934.html: order 1.539/2026, MO 1042, 21 Dec 2026, mandatory from 21 Dec 2028, 2013 code to be repealed (read 2026-12-24, one news source).
- https://technical-regulation-information-system.ec.europa.eu/en/notification/26527: draft P 100-1/2025 notified by Romania, received 19/12/2024, notifying ministries MEETT and MDRAP/MDLPA (read 2026-12-24).
- https://legislatie.just.ro/Public/DetaliiDocument/221527: Law 8/1996 art. 9 text.
- https://legislatie.just.ro/public/DetaliiDocument/257526 (Law 212/2022): referenced as source for order 2.465/2013 via search summary, not opened.
- https://mobee.infp.ro/...P100-1-2013.pdf: certificate name mismatch, not fetched.
