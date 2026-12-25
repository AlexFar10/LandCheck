# Global Wind Atlas (app version 4.0; DTU v3 dataset)

| Field | Value |
|---|---|
| Card id | `global-wind-atlas` |
| Checked | 2026-12-24 by the haiku scout (updated from the app's own pages and script) |
| Verdict | `usable-with-conditions` |
| Provider | Technical University of Denmark (DTU), which "owns and maintains" the GWA App (Terms of Use). Developed with the World Bank (ESMAP funding) and others |
| Product and version | The live app is "Global Wind Atlas version 4.0" (Credits page of the app). The v3 datasets are on DTU Data (v3 at about 250 m, heights 10 to 200 m, per DTU release notes). Both are described on DTU Data |
| Covers Galați County | yes in principle. The app is global and its download menu offers "Download GIS files for all layers, for any area of interest". Not yet run for the county window (no extract made) |
| Access | App: https://globalwindatlas.info/ . Download section: "GIS files & API access" (route `/download/gis-files`). The app's code references GeoTIFF tile templates (`.tif`). Login: no login is mentioned in the Terms of Use or the download section text read from the bundle. Not tested in a browser. DTU data record: https://data.dtu.dk/articles/dataset/Global_Wind_Atlas_v3/9420803 (HTTP 403 to the scout, not read) |
| Format and CRS | GeoTIFF (app code and third-party text). CRS not confirmed |
| Resolution or scale | About 250 m for the v3 datasets (DTU dataset record). The app code says its RIX and orography layers were updated to 250 m |
| Time | Climatology (no single observation date). Update cycle not confirmed |
| Size for the county | not measured. DTU's generalized-wind-climates v3 record lists 65.15 GB for the full download (global) |
| Licence | "The Works are licensed under the Creative Commons Attribution 4.0 International license, CC BY 4.0, except where expressly stated that another license applies." (GWA App Terms of Use, in the app's own bundle) |
| Commercial-facing use | allowed under CC BY 4.0, with attribution. The Terms of Use say: "You are encouraged to use the GWA App and the Works to benefit yourself and others in creative ways." |
| Derived data in a public repo | allowed under CC BY 4.0, with attribution. The Terms of Use give no redistribution limit beyond attribution |
| Attribution text | Terms of Use, Attribution section: (1) the peer-reviewed reference, "Neil N. Davis, Jake Badger, Andrea N. Hahmann, Brian O. Hansen, Niels G. Mortensen, Mark Kelly, Xiaoli G. Larsén, Bjarke T. Olsen, Rogier Floors, Gil Lizcano, Pau Casso, Oriol Lacave, Albert Bosch, Ides Bauwens, Oliver James Knight, Albertine Potter van Loon, Rachel Fox, Tigran Parvanyan, Søren Bo Krohn Hansen, Duncan Heathfield, Marko Onninen, Ray Drummond; The Global Wind Atlas: A high-resolution dataset of climatologies and associated web-based application; Bulletin of the American Meteorological Society, Volume 104: Issue 8, Pages E1507-E1525, August 2023, DOI: https://doi.org/10.1175/BAMS-D-21-0075.1". (2) The partnership text: "[Data/information/map] obtained from the Global Wind Atlas version 4.0, a free, web-based application developed, owned and operate[d] by the Technical University of Denmark (DTU)" (text cut at the scout's read; the full wording is in the bundle at globalwindatlas.info/mapframe.bundle.js) |

## What it would add to Land Check

- Hazard: wind exposure. Mean wind speed and power density at hub heights (a climatology). Context for wind damage, not a hazard event.
- Layer kind: a grid layer on `galati-utm35n-200m-v1` (resampled from 250 m; resampling adds no information). Measurement layer (LAYER_FORMAT Section 4).
- Zone fields: `classification` null (no documented wind-hazard method); `measurement` mean wind speed; `unit` `m/s` (not yet in LAYER_FORMAT Section 3; add it there first); `observation_date` null, or the model period.
- Must NOT be read as: a measured site wind, a design wind speed for a building, or a claim of wind-damage risk. It is a modelled climatology.

## Licence quotes

> "You are encouraged to use the GWA App and the Works to benefit yourself and others in creative ways. The Works are licensed under the Creative Commons Attribution 4.0 International license, CC BY 4.0, except where expressly stated that another license applies." (GWA App Terms of Use, read 2026-12-24 from https://globalwindatlas.info/mapframe.bundle.js, the app's own script; the page section is "Terms Of Use", route `/about/TermsOfUse`)

> "By using the Works, you agree to provide attribution in accordance with the licensing conditions outlined above." (same Terms of Use)

> "The GWA App is owned and maintained by the Technical University of Denmark (\"DTU\")." (same)

Secondary, from the same bundle: the Global Atlas of Siting Parameters dataset "is a free dataset accessible via globalwindatlas.info ... License: CC-BY-4.0." (Credits page). The World Bank maps carry a separate licence (CC BY 4.0 IGO) and are not covered by this card.

## Unknowns

- Whether the GIS download needs a login, and the exact GeoTIFF file list and size for the county window. Needs a browser run of the download page, with no account created.
- Whether the v3 DTU datasets carry the same CC BY 4.0 licence as the app. The app terms cover "the Works" on the app; the DTU record licence field was not readable.
- Whether v3 or v4 is the team's choice. The live app is v4.0; the card's product line covers both.
- Whether the rule "except where expressly stated that another license applies" hides an exception for any layer. Not found in the text read.

## Evidence

- https://globalwindatlas.info/ (curl, 2026-12-24): single-page application shell, 24 KB; scripts loaded from `/mapframe.bundle.js` (4.2 MB).
- https://globalwindatlas.info/mapframe.bundle.js (curl, 2026-12-24): contains the Terms of Use text, the Attribution section, the Credits page and the download feature list. Not saved to the repo. Kept in landcheck-data/scout/global-wind-atlas/bundle.js.
- https://data.dtu.dk/articles/dataset/Global_Wind_Atlas_v3/9420803 (HTTP 403 via WebFetch and curl, 2026-12-24): not readable.
- Web search (2026-12-24): World Bank catalogue, GEE community catalog, DTU release notes (250 m, heights).
