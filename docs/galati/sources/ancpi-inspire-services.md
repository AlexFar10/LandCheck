# ANCPI geoportal INSPIRE services (cadastral parcels, buildings, addresses, orthophoto)

| Field | Value |
|---|---|
| Card id | `ancpi-inspire-services` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `needs-permission` |
| Provider | Agenția Națională de Cadastru și Publicitate Imobiliară (ANCPI). Contact in the service metadata: dmpsig@ancpi.ro |
| Product and version | INSPIRE view services (WMS) and a demonstration-zone download service (ATOM) on geoportal.ancpi.ro, fed from e-Terra (cadastre) and RENNS (street register). The geoportal's front page now reads "Geoportalul ANCPI este în reconstrucție" |
| Covers Galați County | parcels and buildings: yes for the pilot area of the city. A `GetMap` for a 300 x 200 m window in Galați city (45.430 to 45.433 N, 28.040 to 28.045 E) returned drawn parcel boundaries with parcel numbers (CP.CadastralParcel) and a building layer image. Coverage of the whole county was not tested. Addresses: not tested. Orthophoto: not found (see below). The WMS bounding box in the capabilities is the whole world |
| Access | No login. WMS 1.3.0 `GetCapabilities`: https://geoportal.ancpi.ro/inspireview/rest/services/CP/CP_View/MapServer/exts/InspireView/service?SERVICE=WMS&REQUEST=GetCapabilities (parcels, layers `CP.CadastralParcel`, `CP.CadastralBoundary`, `CP.CadastralZoning`); the same pattern with `BU/BU_View` (layers `BU.Building`, `BU.BuildingPart`) and `AD/AD_View` (`AD.Address`). Download: ATOM feeds at https://geoportal.ancpi.ro/inspiredownload/rest/directories/arcgisforinspire/<CP|BU|AD>/<CP|BU|AD>_Download_MapServer/Main_ATOM_<CP|BU|AD>.xml , a sample for a demonstration zone only. View service folders present: AD, AU, BU, CP, GG, GN, HY, RS, TN, US, Utilities. No OI (orthoimagery) service exists in that directory |
| Format and CRS | WMS images (PNG), maximum size 4096 px, CRS list includes EPSG:4326, 4258, 3035 and ETRS89 zones. Stereo 70 (EPSG:3844) was not looked for |
| Resolution or scale | Cadastral vector rendered as images. Source scale not stated |
| Time | Feeds updated 2026-12-24 and 2026-05-20. The data date inside the services is not stated |
| Size for the county | not measured (view services, no file download for the county) |
| Licence | not an open licence. The restriction text is in the service metadata (below) |
| Commercial-facing use | not allowed on the terms read: "The materials supplied may be used only for the works for which they were requested" |
| Derived data in a public repo | not allowed on the terms read: copying is to be avoided and handling is limited to a few people |
| Attribution text | none given |

## Terms, by service (verbatim)

Parcels (WMS `<Fees>`, English): "According to the use agreement. The materials supplied may be used only for the works for which they were requested. The data shall be handled within the institution by a limited number of persons, avoiding unjustified copying." `<AccessConstraints>`: "Limitations on public access: intellectual property rights - Article 13(1)(e) of Directive 2007/2/EC".

Buildings: the same, plus "Requests are submitted at the office of the relevant OCPI." (the county land registry office).

Addresses: `<Fees>` "Not for sale. Available in the RENNS viewing application."

Download service (ATOM `<rights>`, parcels, Romanian): "Fișierul de descărcare este un eșantion pentru o zonă demonstrativă. Condiții pentru setul complet: Conform angajamentului de utilizare.Materialele livrate se vor folosi numai pentru lucrările pentru care au fost solicitate. Manipularea acestor date se va face în cadrul instituţiei de un număr restrâns de persoane, evitându-se copierea nejustificată a acestora." Translation: "The download file is a sample for a demonstration zone. Conditions for the full set: according to the use undertaking. Delivered materials shall be used only for the works for which they were requested. These data shall be handled within the institution by a limited number of persons, avoiding unjustified copying." For buildings the same plus "Solicitare adresată la sediul fiecarui OCPI" ("request addressed to the office of each OCPI"). For addresses: "Nu se comercializează. Disponibile în aplicaţia de vizualizare RENNS" ("Not sold. Available in the RENNS viewing application").

Contrast: the Administrative units service of the same geoportal states CC BY 4.0 (card `ancpi-inspire-au`). The parcel, building and address services do not.

## Orthophoto and third-party display

- The orthophoto WMS is not available in the INSPIRE view directory (an `OI/OI_View` request returns "Service OI/OI_View/MapServer not found"). A third-party note lists orthophoto map services under `/maps/rest/services/Ortofoto/` (2005 to 2019 and later years), but that path returned HTTP 404 on 2026-12-24, and the geoportal front page says it is being rebuilt: "Lucrăm la republicarea serviciilor și funcționalităților sale. Accesul pentru publicul larg va fi anunțat în curând." ("We are republishing its services and functions. Access for the general public will be announced soon.")
- An INSPIRE catalogue record found by search describes the 1:5,000 colour orthophoto with the same "use agreement" wording (secondary, not read directly).
- Answer to "may the orthophoto WMS be shown in a third-party app?": no permission is given anywhere that was read. The only terms found (for parcels, buildings, orthophoto metadata) limit use to the work for which the data were requested, and the orthophoto service itself is not reachable. Treat it as not allowed until ANCPI says so in writing.

## What it would add to Land Check

- Context: parcels, building footprints and addresses to place a risk point on a parcel and to read building counts. It would be the best base for a parcel-level view.
- Layer kind: the source's own vector geometry, not a grid. Context layer, no hazard measurement. Only a WMS image is public, so the vectors are not available for analysis or for committing.
- It must NOT be read as a legal cadastre or a complete building register. Not all parcels are registered in e-Terra, and boundaries can be indicative. The public download is only a sample for a demonstration zone.

## Unknowns

- A written permission from ANCPI (dmpsig@ancpi.ro; for buildings, the OCPI Galați office) to (a) show the WMS in a commercial third-party app, (b) store derived data in a public repository. The question has not been put to ANCPI.
- Whether the orthophoto service comes back after the rebuild, and its terms.
- Whether the services cover the whole county (only one city window was tested).
- Whether a licensed bulk extract of parcels and buildings can be bought or granted (e-Terra, through the OCPI).

## Evidence

- WMS capabilities for CP, BU, AD (read 2026-12-24): titles, layers, `<Fees>`, `<AccessConstraints>`, CRS list, contact. Saved in landcheck-data/scout/ancpi-inspire-services/.
- ATOM feeds for CP, BU, AD (read 2026-12-24): `<rights>` text and the "eșantion zonă demonstrativă" titles.
- `GetMap` CP and BU over Galați city: HTTP 200, 600 x 400 PNG with parcels, numbers and building shapes (2026-12-24).
- https://geoportal.ancpi.ro/ : "Geoportalul ANCPI este în reconstrucție" (read 2026-12-24).
- https://geoportal.ancpi.ro/inspireview/rest/services (JSON): folder list without OI (read 2026-12-24).
- https://github.com/tangojo/ancpi-wrapper-cli/blob/main/ancpi-gis-endpoints.md : third-party list of ANCPI endpoints, including `/maps/rest/services/Ortofoto` (unofficial, endpoint now 404).
