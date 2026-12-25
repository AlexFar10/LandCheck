# European Seismic Hazard Model 2020 (ESHM20), EFEHR

| Field | Value |
|---|---|
| Card id | `efehr-eshm20` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable-with-conditions` |
| Provider | EFEHR (European Facilities for Earthquake Hazard and Risk), Swiss Seismological Service, ETH Zurich, with INGV, GFZ, ISTerre and others |
| Product and version | ESHM20, EFEHR Technical Report 001, DOI 10.12686/a15. Open version on GitLab (a separate GEM-modified version v2020.2.0 exists and was not checked) |
| Covers Galați County | yes. The REST API returned ESHM20 hazard-map points for both Galați city and Tecuci (values below). Model scope: "This model covers the entire Euro-Mediterranean region" (GitLab README) |
| Access | **REST API, no login, GET only:** base `https://efehr-services.ethz.ch/hazard/api/v1` (documented at `https://hazard.efehr.org/en/web-services/hazard-map-data/` and `efehr-services.ethz.ch/hazard/api/docs`). Point query used: `/maps?lat=..&lon=..&modelid=81&imt=PGA&poe=0.002103&timespan=1&soiltype=rock_vs30_800ms-1&aggregationtype=arithmetic&aggregationlevel=0.5`. Area query `/maps/area?lat_min=..&lon_min=..&lat_max=..&lon_max=..` and `format=nrml` also documented. WMS: `https://efehr-services.ethz.ch/hazard/ows?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetCapabilities` (layer names like `hmap3606`, not queried). The old API (efehrappsrvr) was decommissioned on 30 September 2026, which is why it timed out. Curve and spectra endpoints exist (`/curves/...`). The GitLab repository `efehr/eshm20` (1,383 files) holds **inputs only** (shapefiles, OpenQuake XML, 1,198 PNG plots, report PDF 39,952,106 bytes): it has no hazard-map or hazard-curve data files. hazard.efehr.org verified once its missing intermediate certificate (Let's Encrypt YE2, from the certificate's CA Issuers address) was appended to the CA bundle, no verification bypass. Server note: the point query for annual probability 0.000399999 returned HTTP 500 after 60 s on two tries, and one query was slow (5 to 10 s) |
| Format and CRS | Inputs: ESRI shapefiles (`input_shapefiles`, DOI 10.12686/eshm20-main-datasets) and OpenQuake NRML XML (`oq_computational`, DOI 10.12686/eshm20-oq-input). Map/curve outputs: services above. Output file format and CRS not confirmed |
| Resolution or scale | Grid 0.1 degree in latitude (doc: "a 0.1° grid"). Longitude spacing in the response examples is about 0.1° as well (points at 27.9821339 and 27.3821339 were returned) |
| Time | Model published 2021 (report year per citation). Hazard is a long-term probabilistic estimate, not an observation. Update cycle not stated |
| Size for the county | Not measured |
| Licence | CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ |
| Commercial-facing use | allowed: "Share — copy and redistribute the material in any medium or format for any purpose, even commercially." (GitLab README) |
| Derived data in a public repo | allowed with credit: "Adapt — remix, transform, and build upon the material for any purpose, even commercially." (same README) |
| Attribution text | "Danciu L., Nandan S., Reyes C., Basili R., Weatherill G., Beauval C., Rovida A., Vilanova S., Sesetyan K., Bard P-Y., Cotton F., Wiemer S., Giardini D. (2021) - The 2020 update of the European Seismic Hazard Model: Model Overview, https://doi.org/10.12686/a15, EFEHR Technical Report 001." Also "The use of any of these files without proper citation violates the CC-BY 4.0 license" |

## Values read (ESHM20, model id 81)

Product: hazard map, intensity measure `PGA` (unit g, "defined for the B/C boundary Vs30=760m/s" per the imts endpoint), soil type `rock_vs30_800ms-1`, annual probability of exceedance 0.002103 with timespan 1 year (the platform's example text equates it to 10% in 50 years, return period about 475 years), aggregation arithmetic mean (`aggregation_level` 0.5). Read 2026-12-24. The API returns the nearest grid point. No interpolation. Distances are great-circle distances from the target to the returned point, computed here.

| Site | Target | Grid point returned | Distance | PGA value (g) |
|---|---|---|---|---|
| Galați city | 28.03 E, 45.44 N | 27.9821339 E, 45.4 N | 5.81 km | 0.33889502 |
| Tecuci | 27.43 E, 45.85 N | 27.3821339 E, 45.8 N | 6.68 km | 0.49333748 |

Saved responses: `landcheck-data/scout/efehr-eshm20/galati_pga_0.002103.json` and `tecuci_pga_0.002103.json`. Other available annual probabilities for PGA: 0.00019999, 0.000399999, 0.0010249, 0.00989, 0.02 (timespan 1). Intensity measures: PGA and SA at 0.05 to 5.00 s (17 in all). Only the one soil type `rock_vs30_800ms-1` is listed. Fractiles: arithmetic mean, and ordinal 0.05, 0.16, 0.5, 0.84, 0.95. A 2% in 50 years value (annual 0.000399999) could not be read, because the server returned HTTP 500 on two tries. The two values are 6 to 7 km away from the target points, so they describe the 0.1 degree grid cell neighbourhood, not the exact point.

## What it would add to Land Check

- Hazard type: a new one, for example `seismic_hazard`. It describes ground shaking hazard on reference rock, not damage or risk.
- Products confirmed from the API: PGA and 16 spectral accelerations (0.05 to 5 s) at six annual probabilities (0.00019999 to 0.02), hazard curves and uniform hazard spectra services. README: "The main results are: hazard maps, hazard curves, uniform hazard spectra and disaggregation of ground shaking hazard levels".
- The ESRM20 repository states its hazard inputs differ from the ESHM20 map inputs, which are "on 800 m/s reference rock (using a classical PSHA approach)". So the map values are for rock. Site amplification is not part of the ESHM20 hazard maps. Site response data sits on the risk side (see card `esrm20`, Vs30 site model files).
- Layer kind: a grid layer on `galati-utm35n-200m-v1`, a **measurement** layer. Each cell would be sampled from the map. `classification` = null (no documented method for Low/Medium/High, AGENTS.md rule 3), `measurement` = the value read, `unit` = a new unit string such as `g` (to be added to LAYER_FORMAT Section 3). Product name, return period and spectral period must go into `method_version`.
- Must NOT be read as: a building-level or site-level shaking estimate, a damage or loss estimate, or a statement that a low value means "no earthquake risk". Galați lies near the Vrancea source (see card `earthquake-catalogue`), whose deep events are felt over a wide area.

## Licence quotes

> "Licence: creativecommons cc-by 4.0 ... You are free to: Share — copy and redistribute the material in any medium or format for any purpose, even commercially. Adapt — remix, transform, and build upon the material for any purpose, even commercially." Attribution: "You must give appropriate credit, provide a link to the license, and indicate if changes were made." (GitLab README, `efehr/eshm20`)

> "The authors of ESHM20 have tried to make the information in this product as accurate as possible. However, they do not guarantee that the information herein is totally accurate or complete. Therefore, you should not solely rely on this information when making a commercial decision." (same README and LICENSE file)

## Unknowns

- The 2% in 50 years PGA map value could not be read (HTTP 500). Retry later or ask the EFEHR office.
- The Tecuci PGA (0.49 g) is much higher than Galați (0.34 g) at 40 to 50 km apart. This is the source's value. A person with seismic knowledge should confirm it is plausible, and the product note "B/C boundary Vs30=760m/s" versus soil code `rock_vs30_800ms-1` should be clarified with EFEHR.
- Licence page `https://hazard.efehr.org/en/licenses-copyright/` (read 2026-12-24) says ESHM20 is CC BY, and only ESHM13 and EMME14 are CC BY-SA 3.0, so the metadata field `DC.license` CC BY-SA 4.0 in the README header looks like an error. Still worth confirming with EFEHR. Original note: the README page header metadata contains `DC.license` "Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0)" while its `DCTERMS.license` URI and every visible licence statement say CC BY 4.0. The visible text says CC BY 4.0. Ask `efehr.hazard@sed.ethz.ch` to confirm that share-alike does not apply, because it would affect the public repository.
- Bulk download: no bulk file was found, only the API and WMS. Large area queries were not tested.
- The report PDF (about 40 MB) was not downloaded because of the 20 MB limit.
- The platform licence page answers the share-alike question for ESHM20 (below).

## Licence page quote

> "All produces of the 2020 European Seismic Hazard Model are licensed under the Creative Commons Attribution 4.0 International License (CC BY). With this license you are free to share (copy and redistribute the material in any medium or format) and adapt (remix, transform, and build upon the material for any purpose, even commercially) provided you give appropriate credit (please make use of the citation provided for each work), provide a link to the license, and indicate if changes were made." Also: "citing or referring to the European models, as SHARE or SERA models is not correct and it violates the licence of these models." and "For all figures and maps the following notice applies and/or is included within the files: Copyright © 2020, ETH Zurich" (`https://hazard.efehr.org/en/licenses-copyright/`). The API pages add: "Data are published under CC BY 4.0 (DOI 10.12686/a15)".

## Evidence

- https://gitlab.seismo.ethz.ch/efehr/eshm20/-/raw/master/README.md: scope, services, citation, licence text (read 2026-12-24).
- https://gitlab.seismo.ethz.ch/efehr/eshm20/-/raw/master/LICENSE: CC BY 4.0 and disclaimer (read 2026-12-24).
- GitLab API tree of `efehr/eshm20`: folders `additional_materials`, `documentation`, `input_shapefiles`, `oq_computational`. HEAD on the report PDF returned 39,952,106 bytes.
- https://doi.org/10.12686/a15 redirects to hazard.efehr.org overview page; `doi.org/10.12686/eshm20-output` redirects to hazard.efehr.org (platform home).
- The old services efehrmaps.ethz.ch and efehrappsrvr.ethz.ch failed from this server, consistent with the old API being decommissioned.
- https://zenodo.org/api/records?q=ESHM20: returned related papers and the reference smoothed-seismicity PDF (DOI 10.5281/zenodo.16900636, CC BY 4.0), not the hazard maps themselves.
- https://hazard.efehr.org/en/web-services/hazard-map-data/ and /hazard-curve-data/: API description, old API decommissioned 30 September 2026 (read 2026-12-24, after completing the TLS chain with the intermediate from the certificate's CA Issuers address).
- https://efehr-services.ethz.ch/hazard/api/v1/models/81/imts, `/poe?imt=PGA`, `/soiltypes`, `/fractiles` and `/maps`: values above.
- GitLab API recursive tree of `efehr/eshm20`: 1,383 files, no hazard output files.
