# Copernicus EMS Rapid Mapping activations over Galați County

| Field | Value |
|---|---|
| Card id | `cems-rapid-mapping-galati` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable-with-conditions` (attribution; the exact citation wording was not retrieved) |
| Provider | European Commission, Copernicus Emergency Management Service (CEMS), Rapid Mapping component |
| Product and version | Per-AOI zip packages: FEP (first estimate), DEL (delineation), DEL_MONITn (monitoring), GRA (grading). Only EMSR758 delivers vector products inside the county envelope. |
| Covers Galați County | Partly. One activation (EMSR758, 4 AOIs, September 2024) intersects the envelope. Only AOI03 Pechea has delivered products. For 2012 to 2022 activations this scout could not enumerate the AOIs (see Unknowns). |
| Access | Activation JSON, no login: `https://rapidmapping.emergency.copernicus.eu/backend/dashboard-api/public-activations/?code=EMSR758` and the list `.../public-activations-info/?limit=500` (272 activations, EMSR656 onward). Package download: `https://rapidmapping.emergency.copernicus.eu/backend/<EMSR>/<AOI>/<PRODUCT>/<file>.zip` (HTTP 302 to a signed S3 URL, no login). Web view: `https://mapping.emergency.copernicus.eu/activations/EMSR758` |
| Format and CRS | Zip with vector layers and map PDFs. CRS not inspected in this task (nothing downloaded). |
| Resolution or scale | Vector delineation (not a grid) |
| Time | EMSR758: event 2024-09-14, activation 2024-09-14 13:44. Products delivered 2024-09-14 to 2024-09-18. Closed. |
| Size for the county | EMSR758 AOI03 packages, measured with a ranged GET (Content-Range): FEP 2,222,132 B; DEL 5,301,056 B; DEL_MONIT01 8,088,771 B. These match PRD section 7.3. |
| Licence | CEMS On-Demand Mapping Terms and Conditions: https://mapping.emergency.copernicus.eu/terms-and-conditions/ (last modified 07/06/2023) |
| Commercial-facing use | Allowed in effect, not stated in so many words. The terms grant free access for reproduction, distribution, communication to the public and adaptation, with no non-commercial clause. Some data is "restricted" and needs registration. |
| Derived data in a public repo | Allowed in effect (reproduction, distribution, adaptation, combination), with source notice. |
| Attribution text | The terms say recipients must be told the source "by using the following the Citation Guidelines". The guidelines page (`/about/citations-guidelines/`) returned no usable text. The sibling CEMS-FLOODS licence uses "Generated using Copernicus Emergency Management Service information [Year]" and, for adapted data, "Contains modified Copernicus Emergency Management Service information [Year]". Use that wording until the Rapid Mapping guideline is confirmed. |

## What it would add to Land Check

- Hazard: observed flood extent and, for EMSR758 AOI03, flood depth from the September 2024 Siret and Pechea event.
- Layer kind: the source's own polygons kept as published, a detection layer (LAYER_FORMAT Section 4). The pilot already uses AOI03.
- A zone would carry `classification` (for example observed flood) and, for the depth layer, a `measurement` with unit metres. Confirm field names in the layer spec.
- Must NOT be read as: no polygon is not "safe". AOIs 01, 02 and 04 have no product, and the delineation of AOI03 is limited to the delivered AOI and image date.

## Activations intersecting the county envelope (27.15 to 28.30 E, 45.30 to 46.25 N)

Method: the JSON for all 272 public activations (EMSR656 to EMSR940, 2023-03 to 2026-12) was fetched and each AOI extent was tested for intersection with the envelope. Only EMSR758 intersects. EMSR758 is "Flood in Galati and Vaslui counties, Romania".

| AOI | Name | Extent (lon/lat) | Products (JSON) | Download |
|---|---|---|---|---|
| 01 | Jorasti | 27.592, 45.879 to 27.966, 46.127 | DEL: "Not produced because of remote sensing limitations"; DEL_MONIT01: "Product cancelled at the request of the Authorised User". Maps count 0. | none (`downloadPath` empty) |
| 02 | Cudalbi | 27.545, 45.734 to 27.931, 45.880 | DEL and DEL_MONIT01: "Not produced because of remote sensing limitations". | none |
| 03 | Pechea | 27.616, 45.461 to 27.867, 45.738 | FEP v1 (delivered 2024-09-14 23:11 UTC); DEL v1 (2024-09-16 01:03); DEL_MONIT01 v1 (2024-09-18 01:45) | `https://rapidmapping.emergency.copernicus.eu/backend/EMSR758/AOI03/FEP_PRODUCT/EMSR758_AOI03_FEP_PRODUCT_v1.zip`, `.../AOI03/DEL_PRODUCT/EMSR758_AOI03_DEL_PRODUCT_v1.zip`, `.../AOI03/DEL_MONIT01/EMSR758_AOI03_DEL_MONIT01_v1.zip` |
| 04 | Liesti | 27.445, 45.467 to 27.624, 45.734 | DEL and DEL_MONIT01: "Not produced because of remote sensing limitations". | none |

The PRD claim is confirmed: AOI01, 02 and 04 have no delivered product. No GRA product exists in EMSR758. The activation also lists a bundle `https://rapidmapping.emergency.copernicus.eu/backend/EMSR758/EMSR758_products.zip` (not measured).

Nearby activations that do NOT intersect: EMSR710 (Crisul Repede, Stei, Dec 2023), EMSR802 (Ghimbav, Lunca Marcusului, Borosneu Mare, May 2025), both in other counties.

## Licence quotes

> "Subject to their compliance with the terms and conditions set forth herein, users are granted free access to the data of CEMS On-Demand Mapping for the following purposes and within the limits allowed under applicable law: (a) reproduction; (b) distribution; (c) communication to the public; (d) adaptation, modification and combination with other data and information"
> "Some data as produced by the CEMS On-Demand Mapping are restricted according to article 53 of Regulations (EU) No 2021/696. Access to this restricted data will be granted only to specific users and upon registration."
> "Where the user communicates to the public or distributes data of the CEMS On-Demand Mapping, he/she shall inform the recipients of the source of that data and information by using the following the Citation Guidelines"
> "Data from the CEMS On-Demand Mapping is provided for information purposes only."
> "Any independent intellectual property right generated as a result of modifying or adapting the data from the CEMS On-Demand Mapping shall be owned by the respective creator(s)."
(all from https://mapping.emergency.copernicus.eu/terms-and-conditions/)

## Unknowns

- 2012 to 2022 activations (EMSR001 to EMSR655): the public JSON API returns "Authentication credentials were not provided." for them and the old `emergency.copernicus.eu/mapping/list-of-components/` pages now return 404. Their AOIs were not enumerated. Found by web search and not shown to intersect: EMSR445 (June 2020, AOI Prut "upper Prut basin, mainly in Ukraine" and AOI Targu Jiu; extent not checked) and EMSR293 (June 2018, Botosani, Ozun, Trotus; not Galați by name). A person with a Copernicus login or the old portal list should check these two and anything else flagged Romania, Moldova or Ukraine.
- Exact Rapid Mapping citation wording (guidelines page returned nothing).
- Whether any EMSR758 product is in the "restricted" class (none looked restricted: all three packages downloaded without login).
- EMSR758 package CRS and layer list (not downloaded here).

## Evidence

- `.../public-activations/?code=EMSR758`: AOI extents, product versions, reasons, `downloadPath` (read 2026-12-24).
- `.../public-activations-info/?limit=500`: 272 activations, earliest EMSR656; country filter `?country=Romania` returned EMSR802, EMSR758 (and EMSR710 appears in the full list).
- `.../public-activations/?code=EMSR100` and other codes below 656: authentication error.
- Ranged GET on the three AOI03 zips: sizes as above.
- https://mapping.emergency.copernicus.eu/activations/EMSR445: AOI names Prut and Targu Jiu.
- https://mapping.emergency.copernicus.eu/terms-and-conditions/: licence text.
