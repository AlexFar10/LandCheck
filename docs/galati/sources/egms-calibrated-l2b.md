# EGMS Calibrated (Level 2B)

| Field | Value |
|---|---|
| Card id | `egms-calibrated-l2b` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `not-verified` |
| Provider | European Ground Motion Service (EGMS), under Copernicus Land Monitoring Service (CLMS) |
| Product and version | EGMS Calibrated (Level 2B), line of sight (ascending and descending geometries, per secondary search snippets), releases 2020-2024 and 2020-2025 listed on the Explorer |
| Covers Galați County | not confirmed. No tile list or coverage map was read. The Explorer needs a login to show coverage |
| Access | Explorer: https://egms.land.copernicus.eu/ (level selector "CALIBRATED (Level 2B)"). Login needed: **yes**, EU Login for search and download (same site as the Ortho product). API: "affected" per the Explorer page. Bulk download: not confirmed. No account was created or used |
| Format and CRS | not confirmed. Expected as tiles per geometry like the Ortho product, but the Product Description (v3) was not readable (HTTP 503 on 2026-12-24) |
| Resolution or scale | Measurement points, not a raster. Point density: not confirmed |
| Time | Same releases as Ortho (2020-2024, 2020-2025 listed). Update cycle: the CLMS product page says the product "is updated annually" |
| Size for the county | **not measured** (needs login) |
| Licence | Copernicus Land Monitoring Service data policy, https://land.copernicus.eu/en/data-policy, assumed to be the same as for the Ortho product. Not confirmed per product |
| Commercial-facing use | allowed on the policy text read (see the Ortho card), but **unclear for this product**: the product's own licence page was not read |
| Derived data in a public repo | allowed on the policy text read, with the modification notice. Same caveat as above |
| Attribution text | Same as the Ortho card, to confirm for this product: "Generated using European Union's Copernicus Land Monitoring Service information;" plus relevant DOI links |

## What it would add to Land Check

- Over Ortho: the line-of-sight displacement per geometry, tied to GNSS as the calibration step (according to the WebSearch snippet, not read in full). It is the input the Ortho product is built from, so it is a different view of the same ground motion, not a new hazard.
- For buildings: one line-of-sight component per geometry, not vertical motion. A building's slope in the satellite look direction is not its settlement. Ortho gives vertical and east-west velocity directly, so Ortho is the better fit for the app's measurement layer.
- Galați city: not confirmed whether Calibrated has more points there than Ortho. Ortho already covers the city via the N26 tiles (pilot data). Calibrated is not needed for the pilot's method.
- Layer kind if used: grid layer on `galati-utm35n-200m-v1`, as for Ortho. Its `measurement`/`unit` would be mm/year along one geometry. It must NOT be read as vertical movement, and no-point cells are `no_coverage`, not "stable".

## Licence quotes

> Not read for this product. See the Ortho card for the CLMS policy quotes (https://land.copernicus.eu/en/data-policy, read 2026-12-24).

## Unknowns

- Tile scheme, CRS, file format, point density, and file sizes: the Product Description (v3) and the EGMS product description (2023) were not readable. The library site returned HTTP 503. Who could answer: the EGMS technical library, when it is back.
- Whether a licence or attribution text differs for L2b. Not read.
- Whether a bulk download or API exists. Same unknown as the Ortho card.
- Whether a release newer than 2020-2025 exists. Not announced in the pages read.

## Evidence

- https://egms.land.copernicus.eu/ (curl, read 2026-12-24): level list "BASIC (Level 2A) CALIBRATED (Level 2B) ORTHO (Level 3)"; login text; API "affected" notice.
- https://land.copernicus.eu/en/products/european-ground-motion-service (WebFetch, read 2026-12-24): "You can only view and download the data in the EGMS Explorer".
- https://library.land.copernicus.eu/products/products_EGMS_product_description_2023.html and .../European_Ground_Motion_Service_Product_Description_v3.html: HTTP 503 on 2026-12-24. Not read.
- WebSearch 2026-12-24 (snippets, not full pages): Calibrated is the Basic product tied to a GNSS-derived model, delivered as ascending and descending datasets.
