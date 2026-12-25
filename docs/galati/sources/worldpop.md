# WorldPop Romania 100 m population (2020)

| Field | Value |
|---|---|
| Card id | `worldpop` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `not-verified` |
| Provider | WorldPop |
| Product and version | Global 2000–2020, Romania (ROU), 2020. Files: `rou_ppp_2020.tif` and `rou_ppp_2020_UNadj.tif` (the UN-adjusted version). Metadata: `rou_ppp_2020_metadata.html` |
| Covers Galați County | yes, by construction: it is a national raster for Romania (ROU). The county extent was not checked against the raster (not downloaded: over the 20 MB limit) |
| Access | HTTP, no login: https://data.worldpop.org/GIS/Population/Global_2000_2020/2020/ROU/rou_ppp_2020.tif and `..._UNadj.tif`. Directory: https://data.worldpop.org/GIS/Population/Global_2000_2020/2020/ROU/ |
| Format and CRS | GeoTIFF. CRS and transform not read (not downloaded). Expected WGS84 at 100 m, to confirm with `gdalinfo` on a downloaded copy |
| Resolution or scale | 100 m per the brief. The metadata text read did not state the cell size, so this is not confirmed |
| Time | Year 2020. Modelled estimate (dasymetric disaggregation of census data, per metadata text read) |
| Size for the county | Whole country, HEAD measured: `rou_ppp_2020.tif` 185,115,498 bytes (about 185 MB); `rou_ppp_2020_UNadj.tif` 165,216,610 bytes (about 165 MB). County share not measured |
| Licence | not confirmed. The WorldPop licence page (https://www.worldpop.org/data/licence) returned HTTP 404 in this check. The metadata HTML read did not show a licence string |
| Commercial-facing use | not confirmed |
| Derived data in a public repo | not confirmed |
| Attribution text | not confirmed. The metadata has a citation block (not read in full) |

## What it would add to Land Check

- Population per 100 m cell as context for consequence (people exposed to a flood or hazard zone). It describes people, not hazard.
- Layer kind: grid measurement layer on `galati-utm35n-200m-v1` (zonal sum per cell, resampled from 100 m to 200 m with a method note: summing counts preserves totals).
- `classification` null. `measurement` = population count, `unit` a new unit string such as `people` (must be added to LAYER_FORMAT Section 3 first).
- What it must NOT be read as: a low count is not "no exposure". The 2020 estimate is modelled.

## Licence quotes

None read in this check.

## Unknowns

- Licence terms. Read the WorldPop data licence (page location changed, 404) and the metadata file's licence line.
- Which of the two Romanian rasters is preferred (constrained or UN-adjusted, unadjusted).
- Whether the county boundary sits inside the raster (the raster is national, so yes, but confirm with `gdalinfo` after a download in a separate step with the team's approval of the size).

## Evidence

- https://data.worldpop.org/GIS/Population/Global_2000_2020/2020/ROU/: directory listing (read 2026-12-24).
- HEAD on `rou_ppp_2020.tif` (185,115,498 bytes) and `rou_ppp_2020_UNadj.tif` (165,216,610 bytes), both HTTP 200 (read 2026-12-24).
- https://data.worldpop.org/GIS/Population/Global_2000_2020/2020/ROU/rou_ppp_2020_metadata.html: method text only (read 2026-12-24).
- https://www.worldpop.org/data/licence: HTTP 404 (read 2026-12-24).
