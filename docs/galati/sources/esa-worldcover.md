# ESA WorldCover 10 m (2020 v100 and 2021 v200)

| Field | Value |
|---|---|
| Card id | `esa-worldcover` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `usable` |
| Provider | ESA WorldCover project (consortium); distributed on the AWS Open Data bucket `esa-worldcover` (eu-central-1) |
| Product and version | WorldCover 2020 map, algorithm v100. WorldCover 2021 map, algorithm v200. Map layer only (InputQuality layer not measured) |
| Covers Galați County | yes. The county envelope 27.15-28.30 E, 45.30-46.25 N lies inside one 3x3 degree tile, N45E027 (45-48 N, 27-30 E). No other tile is needed, because N42E024 ends at 27 E. Evidence: tile grid from the tile naming convention; both tiles return HTTP 200 on HEAD. The EOCube STAC search over the envelope returned no WorldCover items, so do not use EOCube for this product |
| Access | HTTPS, no login. 2020: https://esa-worldcover.s3.eu-central-1.amazonaws.com/v100/2020/map/ESA_WorldCover_10m_2020_v100_N45E027_Map.tif . 2021: https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N45E027_Map.tif . Also `aws s3 ... --no-sign-request` on s3://esa-worldcover/v100/2020/map and s3://esa-worldcover/v200/2021/map (from the product page). Login needed: no (for the AWS bucket). Terrascope viewer and Terrascope Python client need login, so avoid them |
| Format and CRS | Cloud Optimized GeoTIFF, one 3x3 degree tile per file, EPSG:4326 (WGS84 geographic). Reproject to EPSG:32635 for analysis |
| Resolution or scale | 10 m (about 0.000089 degrees). 11 land-cover classes |
| Time | 2020 (v100) and 2021 (v200), both reference years. Overall accuracy stated by ESA: 74.4% (v100), 76.7% (v200). The two versions use different algorithms, so changes between them mix real change with method change (ESA product page). No update cycle beyond these two years |
| Size for the county | HEAD measured for the one tile, which is the full county extent. 2020 v100 N45E027: 88,698,382 bytes (about 89 MB). 2021 v200 N45E027: 78,839,197 bytes (about 79 MB). Both are over the 20 MB scout limit when first measured. The first card version had wrong sizes (78,839,197 and 80,262,337); corrected by HEAD on 2026-12-25, which also matches the size pinned when the files were downloaded. Clipping to the envelope is needed before any commit |
| Licence | Creative Commons Attribution 4.0 International (CC BY 4.0). Product page: https://esa-worldcover.org/en/data-access |
| Commercial-facing use | allowed. Quote: "The ESA WorldCover product is provided free of charge, without restriction of use. For the full license information see the Creative Commons Attribution 4.0 International License." |
| Derived data in a public repo | allowed, with attribution. CC BY 4.0 allows redistribution and derivatives. Derived GeoJSON or rasters must keep the attribution text below. Quote from the licence section: "Publications, models and data products that make use of these datasets must include proper acknowledgement, including citing the datasets and the journal article". Unclear: whether the required citation of the journal article applies to committed derivatives; the product page says a reference publication is in progress |
| Attribution text | Verbatim from the product page: "© ESA WorldCover project [year] / Contains modified Copernicus Sentinel data ([year]) processed by ESA WorldCover consortium", with year 2020 or 2021 |

## What it would add to Land Check

- Context layer for land cover (built-up, cropland, tree cover, water, bare land) that the flood and ground-motion layers can be read against.
- Layer kind: grid layer on `galati-utm35n-200m-v1`, with a majority or share-of-class per cell (LAYER_FORMAT Section 4, measurement layer). Detection rules do not apply.
- `classification`: the WorldCover class name, verbatim (for example "Built-up"). `measurement`: class share per cell in %. `unit`: `%`. `coverage_status`: `observed` where the tile has valid data.
- Must NOT be read as: a property-level land use, a legal land-use or zoning fact, or a flood or hazard result. The 2020 and 2021 maps are not directly comparable (different algorithms).

## Licence quotes

> "The ESA WorldCover product is provided free of charge, without restriction of use. For the full license information see the Creative Commons Attribution 4.0 International License." (https://esa-worldcover.org/en/data-access, read 2026-12-24)

> "If you are using the data as a layer in a published map, please include the following attribution text: © ESA WorldCover project [year] / Contains modified Copernicus Sentinel data ([year]) processed by ESA WorldCover consortium" (same page)

## Unknowns

- Whether the journal-article citation (not yet published per the product page) must be added to committed derivatives. Ask the ESA WorldCover project if it matters for the public repo.
- The InputQuality layer (three-band quality indicators) was not checked. It is a separate file per tile.

## Evidence

- https://esa-worldcover.s3.eu-central-1.amazonaws.com/v100/2020/map/ESA_WorldCover_10m_2020_v100_N45E027_Map.tif: HTTP 200, 88,698,382 bytes (HEAD 2026-12-25, corrected)
- https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N45E027_Map.tif: HTTP 200, 78,839,197 bytes (HEAD 2026-12-25, corrected)
- https://esa-worldcover.org/en/data-access: licence, attribution, access routes, version notes (read 2026-12-24)
