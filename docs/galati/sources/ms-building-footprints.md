# Microsoft Global ML Building Footprints

| Field | Value |
|---|---|
| Card id | `ms-building-footprints` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `needs-permission` |
| Provider | Microsoft (Bing Maps team), GitHub repository microsoft/GlobalMLBuildingFootprints |
| Product and version | Global ML Building Footprints, dataset-links.csv updated 12 November 2026 (repository changelog entry 2026-11-12) |
| Covers Galați County | yes, as far as the tile index shows. Romania has 107 tiles at quadkey level 9. Nine of them cover the analysis envelope (27.15–28.30° E, 45.30–46.25° N, sampled at 0.05°). Evidence: the dataset-links.csv table. Tile boundaries extend beyond the county, so the county needs a clip. Imagery years for the Romanian tiles were not checked |
| Access | Index: https://bfppub.blob.core.windows.net/%24web/2026-11-12/dataset-links.csv (no login). Tiles are listed in the `Url` column, under `https://bfppub.z5.web.core.windows.net/2026-11-12/global-buildings.geojsonl/RegionName=Romania/quadkey=<key>/...csv.gz`. The README says hosting moved from `minedbuildings.z5.web.core.windows.net` to `bfppub.blob.core.windows.net` on 2026-07-24; the old index still exists but is not updated |
| Format and CRS | Files are named `.csv.gz` but contain GeoJSON lines (per the README). Geometry is WGS84. Attributes include `height` and `confidence`, which are `null` where not measured (changelog 2026-11-12). Buildings under 10 m² were removed in that release |
| Resolution or scale | Building polygons from satellite imagery. Imagery 2014–2024 (README introduction) and Vexcel 2025–2026 for some areas |
| Time | Multi-year imagery. Update cycle: releases on several dates in 2026 (changelog). Per-tile imagery year not checked |
| Size for the county | Index sizes for the 9 tiles sum to about 101 MB (compressed). Two tiles measured with HEAD: quadkey 120320312 = 17,863,049 bytes; quadkey 120321222 = 6,241,634 bytes. Full county not measured by download |
| Licence | Repository LICENSE: "Data in this repository has been licensed by Microsoft under CLDA Permissive 2.0." (CDLA Permissive 2.0: https://cdla.dev/permissive-2-0/). Overture's attribution page says the same data is "Licensed by Microsoft under the Open Database License". The two statements conflict |
| Commercial-facing use | unclear. CDLA Permissive 2.0 would allow it, but the Overture statement says ODbL (share-alike). Quote the repository LICENSE as above |
| Derived data in a public repo | unclear. Under CDLA Permissive 2.0 it would be allowed with attribution. Under ODbL it would need share-alike. Needs Microsoft's confirmation |
| Attribution text | Not confirmed. The repository README does not state a credit line in the parts read. Ask Microsoft |

## What it would add to Land Check

- Building footprints as a context layer: exposure context (how many buildings a flood or landslide zone touches). It describes where buildings are, not any hazard.
- Layer kind: a grid layer on `galati-utm35n-200m-v1` (count and footprint area of buildings per cell). Source polygons are not kept as published here, so use a measurement layer.
- `classification` null. `measurement` would be building count (no unit) or area in `m²` (the unit string list in LAYER_FORMAT Section 3 has `ha` and `m`; `m²` would need adding). `observation_date` = imagery year range, not the dataset date.
- What it must NOT be read as: a building missing from the footprint set is not "no exposure". Footprint completeness varies, and the Romanian imagery date is unknown.

## Licence quotes

> "Data in this repository has been licensed by Microsoft under CLDA Permissive 2.0." (https://raw.githubusercontent.com/microsoft/GlobalMLBuildingFootprints/main/LICENSE and README)

> "Global ML Building Footprints. Licensed by Microsoft under the Open Database License." (Overture Maps attribution page, https://docs.overturemaps.org/attribution/, Buildings section)

## Unknowns

- Which licence applies: CDLA Permissive 2.0 (repository) or ODbL (Overture's attribution text). Ask Microsoft via the GitHub repository issues tracker (https://github.com/microsoft/GlobalMLBuildingFootprints/issues) for a written confirmation.
- Imagery year per Romanian tile, and whether the 2026-11-12 release changed the Romanian tiles.
- Whether the county needs a clip per tile. Only the tile list was read; no tile was read in full.
- No Romanian tile file was opened. The two tiles were only measured with HEAD, which is why the county content is unchecked.

## Evidence

- https://github.com/microsoft/GlobalMLBuildingFootprints: README and changelog (read 2026-12-24).
- https://raw.githubusercontent.com/microsoft/GlobalMLBuildingFootprints/main/LICENSE: CDLA Permissive 2.0 statement (read 2026-12-24).
- https://bfppub.blob.core.windows.net/%24web/2026-11-12/dataset-links.csv: 30,345 rows, 107 Romania rows. Nine level-9 quadkeys match the Galați envelope: 120320312, 120320313, 120320330, 120320331, 120320332, 120320333, 120321202, 120321220, 120321222 (read 2026-12-24; scratch script in landcheck-data/scout-scripts/ms_tiles.py).
- HEAD of tile 120320312: 17,863,049 bytes; tile 120321222: 6,241,634 bytes (read 2026-12-24).
- https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv: HEAD 200, older index dated 2026-02-25 (superseded).
