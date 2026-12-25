# EGMS Ortho (Level 3), vertical (U) and east-west (E)

| Field | Value |
|---|---|
| Card id | `egms-ortho-l3` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `usable-with-conditions` |
| Provider | European Ground Motion Service (EGMS), run under Copernicus Land Monitoring Service (CLMS); data pages on egms.land.copernicus.eu and land.copernicus.eu |
| Product and version | EGMS Ortho (Level 3), vertical (U) and east-west (E) components, 100 km tiles, releases 2020-2024 and 2020-2025 listed on the Explorer. The pilot uses release 2020-2025, version 1 |
| Covers Galați County | partly confirmed. The county envelope (27.15–28.30° E, 45.30–46.25° N) falls in four 100 km tiles: E56N26, E57N26, E56N27, E57N27 (see below). The pilot downloaded E56N26 and E57N26, so those two exist for the release. E56N27 and E57N27 are not confirmed: no tile list was read, and the Explorer needs a login to show tile coverage. Whether each tile holds measurement points everywhere in the county is not confirmed |
| Access | Explorer: https://egms.land.copernicus.eu/ (the page loads without login). Login page: https://egms.land.copernicus.eu/login. Login needed: **yes**, an EU Login account for search and for product download. The page says: "You are not logged in. You must log in before performing a search." and "Log in with EU Login to access search of the product archive." API: the Explorer page says "The EGMS API is also affected, but product downloads are still possible from the EGMS Explorer if you are logged in." Bulk download: **not confirmed**. The CLMS product page says: "You can only view and download the data in the EGMS Explorer (external site). Only the latest two product releases are available in the EGMS Explorer." No account was created or used for this card |
| Format and CRS | One zip per tile and component, holding a CSV (points), a TIFF and an XML (per `docs/GUIDE_DOWNLOAD_PECHEA_DATA.md` Step 7 and the header of `landcheck/ingest/egms_cells.py`). Coordinates: EPSG:3035 (per the ingest code). Column layout as read by the ingest code |
| Resolution or scale | Point cells at 100 m spacing (per the ingest code's `EGMS_CELL_M = 100`). Measurements are point-wise, not a raster |
| Time | Release 2020-2025: acquisitions from the Sentinel-1 archive over that period (the pilot's file has dates 9 Dec 2020 to 25 Nov 2025, per the guide). The CLMS product page says "The product is updated annually". No update date was found |
| Size for the county | **not measured** (download needs a login). The guide gives about 450 MB for the four zips of two tiles (U and E); the ingest code docstring gives about 230 MB for the two vertical CSVs. Neither is a HEAD measurement |
| Licence | Copernicus Land Monitoring Service data policy, https://land.copernicus.eu/en/data-policy. The EGMS Explorer page also says "The service contains modified Copernicus Sentinel data (2021)" and links to the Sentinel data legal notice |
| Commercial-facing use | **allowed on the wording read**, with conditions. The policy says the products "are made available on a principle of full, open and free access, as established by the Commission Delegated Regulation (EU) No 1159/2013 of 12 July 2013." No text on the page restricts commercial use or resale (checked by searching the page text). Conditions are listed under Licence quotes |
| Derived data in a public repo | **allowed on the wording read, with the notices below.** The policy says: "Where the Copernicus Land Monitoring Service products and services have been adapted or modified by the user, the user shall clearly state this." Publishing a modified (cut, aggregated) layer in a public repo is therefore allowed if it is marked as modified and credited. Whether the EGMS Explorer's own terms add anything is not confirmed |
| Attribution text | As the CLMS page asks for a derivative layer: "Generated using European Union's Copernicus Land Monitoring Service information;" followed by the relevant DOI links. The repo's DOIs from `datasets/pilot-pechea/ATTRIBUTION.md`: https://doi.org/10.2909/4a14a29b-7db7-40e4-81ad-df3aa8dfbc6f (vertical) and https://doi.org/10.2909/4778163b-23bb-4403-af70-7accbc56e7d3 (east-west). The vertical DOI is confirmed in DataCite's record ("Ortho – Vertical Component 2016-present (vector), Europe, yearly", publisher Copernicus Land Monitoring Service, read 2026-12-25). The landing pages return HTTP 503 on 2026-12-24 |

## What it would add to Land Check

- Ground movement (subsidence or uplift) at about 100 m point spacing, as vertical velocity (U) and east-west velocity (E). It describes motion of the ground under buildings, not damage.
- Layer kind: **grid layer** on `galati-utm35n-200m-v1`, as the pilot does (`landcheck/ingest/egms_cells.py`: per 200 m cell, the median `mean_velocity` in mm/year). The source's own points are not a polygon layer.
- `classification`: null until a documented velocity class with a source exists (AGENTS.md rule 3). `measurement` = median vertical velocity per cell in mm/year. `unit` = `mm/year`. `coverage_status` on cells with too few points: `no_coverage`, never `not_observed`, since this is a measurement layer (LAYER_FORMAT Section 4).
- What it must NOT be read as: a cell with no points is not "stable". Motion over 2020-2025 is not a forecast. The ground-stability layer has no classification yet, so its values must not be shown as Low, Medium or High.

## Licence quotes

> "The Copernicus land monitoring products and services are made available on a principle of full, open and free access, as established by the Commission Delegated Regulation (EU) No 1159/2013 of 12 July 2013. Free, full and open access to the products and services of the Copernicus Land Monitoring Service is made on the conditions that: When distributing or communicating Copernicus Land Monitoring Service products and services (data, software scripts, web services, user and methodological documentation and similar) to the public, users shall inform the public of the source of these products and services. Where the Copernicus Land Monitoring Service products and services have been adapted or modified by the user, the user shall clearly state this. Users shall make sure not to convey the impression to the public that the user's activities are officially endorsed by the European Union. Important: the user has all intellectual property rights to the products he/she has created based on the Copernicus Land Monitoring Service products and services."
> Source: https://land.copernicus.eu/en/data-policy (read by curl, 2026-12-24)

> "Generated using European Union's Copernicus Land Monitoring Service information;" plus relevant DOI links, if applicable (added products or derivative works).
> Source: https://land.copernicus.eu/en/data-policy#for-added-products-or-derivative-works

> "The service contains modified Copernicus Sentinel data (2021)"
> Source: https://egms.land.copernicus.eu/ (Terms and conditions section, read 2026-12-24)

## Unknowns

- Whether E56N27 and E57N27 exist for release 2020-2025 and hold points over the county's north edge. Needs a tile list from the Explorer after login (a person with an account must check, or the provider must confirm).
- Whether a bulk download or working API exists. The Explorer page says the API is "affected" with authentication issues.
- Whether there is a newer release than 2020-2025. None was announced in the pages read. The product page says "updated annually", so a release after 2025 may exist. Not confirmed.
- Whether the EGMS Explorer or the EEA catalogue (the DOI records) adds terms beyond the CLMS policy. The EEA DOI landing pages returned HTTP 503 on 2026-12-24.
- Settled on 2026-12-25: `landcheck/ingest/egms_cells.py` now writes the credit that the CLMS policy asks for, with the DOI and what Land Check changed. The pilot's layer keeps its older wording until the county layer replaces it.
- Whether a login is acceptable for the team's data pipeline: the terms do not say whether scripted download is allowed. A person should check.

## Evidence

- https://egms.land.copernicus.eu/ (curl, HTTP 200, read 2026-12-24): release list "2020-2024 2020-2025", login text, API "affected" notice, "Terms and conditions" line.
- https://land.copernicus.eu/en/products/european-ground-motion-service (WebFetch, read 2026-12-24, truncated): "You can only view and download the data in the EGMS Explorer"; "Only the latest two product releases are available in the EGMS Explorer"; "The product is updated annually".
- https://land.copernicus.eu/en/data-policy (curl, read 2026-12-24): full text of the free-access conditions and attribution wording.
- https://land.copernicus.eu/en/news/european-ground-motion-service-releases-second-update-with-enhanced-features (curl, 25.10.2023): reference period 2018-2022; "downloads are available for both the 2015-2021 and 2018-2022 updates".
- https://land.copernicus.eu/en/news/european-ground-motion-service-releases-latest-product-update (curl, 29.10.2024): reference period 2019-2023, "approximately 13 billion measurement points".
- Transform of the four envelope corners to EPSG:3035 (gdaltransform, 2026-12-24): (27.15, 45.30) to E 5654741 N 2619752; (28.30, 45.30) to E 5742171 N 2641093; (27.15, 46.25) to E 5631603 N 2723027; (28.30, 46.25) to E 5717501 N 2744066. Tile = lower-left corner in 100 km units: E56N26, E57N26, E56N27, E57N27.
- `landcheck/ingest/egms_cells.py` docstring: the N26 tiles cover Galați city, Pechea and most of the county, not the northern edge; E56N27 and E57N27 are needed for it. Confirmed by the corner transform above.
- DOI records in `datasets/pilot-pechea/ATTRIBUTION.md`: not opened, EEA catalogue returned HTTP 503.
