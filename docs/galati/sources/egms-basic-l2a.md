# EGMS Basic (Level 2A)

| Field | Value |
|---|---|
| Card id | `egms-basic-l2a` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `not-verified` |
| Provider | European Ground Motion Service (EGMS), under Copernicus Land Monitoring Service (CLMS) |
| Product and version | EGMS Basic (Level 2A), line of sight (ascending and descending geometries, per secondary search snippets), referenced to a virtual reference point (not to GNSS), releases 2020-2024 and 2020-2025 listed on the Explorer |
| Covers Galați County | not confirmed. No tile list or coverage map was read |
| Access | Explorer: https://egms.land.copernicus.eu/ (level selector "BASIC (Level 2A)"). Login needed: **yes**, EU Login for search and download. API: "affected" per the Explorer page. Bulk download: not confirmed. No account was created or used |
| Format and CRS | not confirmed (Product Description v3 not readable, HTTP 503 on 2026-12-24) |
| Resolution or scale | Measurement points. Point density: not confirmed |
| Time | Same releases as Ortho (2020-2024, 2020-2025 listed). CLMS product page: "updated annually" |
| Size for the county | **not measured** (needs login) |
| Licence | Copernicus Land Monitoring Service data policy, https://land.copernicus.eu/en/data-policy, assumed the same as for Ortho. Not confirmed per product |
| Commercial-facing use | allowed on the policy text read, but **unclear for this product** (product licence page not read) |
| Derived data in a public repo | allowed on the policy text read, with the modification notice. Same caveat |
| Attribution text | As the Ortho card, to confirm for this product: "Generated using European Union's Copernicus Land Monitoring Service information;" plus relevant DOI links |

## What it would add to Land Check

- Over Ortho: the raw line-of-sight displacement, before the GNSS calibration (Calibrated) and before the vertical and east-west split (Ortho). Basic is the least processed EGMS product; it is precise, but its reference is a virtual point, so its absolute values are less reliable than Calibrated or Ortho (WebSearch snippet, not read in full).
- For buildings: one line-of-sight component per geometry. The same caveat as Calibrated applies: LOS is not settlement. Basic adds no vertical value on its own.
- Galați city: not confirmed. The Ortho product already gives the vertical and east-west values for the city (pilot data). Basic is not needed for the pilot method and would add processing steps (combining two geometries) that the team has not planned.
- Layer kind if used: grid layer on `galati-utm35n-200m-v1`. The values are LOS displacement in mm, not vertical velocity. Must NOT be shown as vertical movement. No-point cells are `no_coverage`.

## Licence quotes

> Not read for this product. See the Ortho card for the CLMS policy quotes (https://land.copernicus.eu/en/data-policy, read 2026-12-24).

## Unknowns

- Tile scheme, CRS, file format, point density and file sizes. Who could answer: the EGMS technical library, when it returns (HTTP 503 on 2026-12-24).
- Whether the product has terms that differ from Ortho.
- Whether a bulk download or API exists. Same unknown as Ortho.
- Whether a release newer than 2020-2025 exists. Not announced in the pages read.

## Evidence

- https://egms.land.copernicus.eu/ (curl, read 2026-12-24): level list "BASIC (Level 2A) CALIBRATED (Level 2B) ORTHO (Level 3)"; login text; API "affected" notice.
- https://land.copernicus.eu/en/products/european-ground-motion-service (WebFetch, read 2026-12-24): "You can only view and download the data in the EGMS Explorer".
- https://library.land.copernicus.eu/products/products_EGMS_product_description_2023.html and .../European_Ground_Motion_Service_Product_Description_v3.html: HTTP 503 on 2026-12-24. Not read.
- WebSearch 2026-12-24 (snippets, not full pages): Basic is the satellite line-of-sight product with geolocation and quality annotation, referenced to a virtual reference point, delivered as ascending and descending datasets.
