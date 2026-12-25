# GloFAS global river flood hazard maps (JRC)

| Field | Value |
|---|---|
| Card id | `glofas-flood-hazard` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable-with-conditions` (attribution; the JRC server was down, so the README, sizes and tile list are unchecked) |
| Provider | European Commission JRC, for CEMS GloFAS |
| Product and version | "Global river flood hazard maps", v2.1 (Earth Engine id `JRC/CEMS_GLOFAS/FloodHazard/v2_1`), citation Baugh, Colonese, D'Angelo, Dottori, Neal, Prudhomme, Salamon (2024), European Commission JRC. A search summary of the README says version 2.1.2. |
| Covers Galați County | Yes by extent: "The extent comprises the entire world with the exception of Greenland and Antarctica" (Earth Engine catalogue, quoting the JRC metadata). No tile list seen. |
| Access | `https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/CEMS-GLOFAS/flood_hazard/` (a search summary of its README says 542 files, one folder per return period, a raw depth map and a categorised version per tile). Dataset page example: https://data.jrc.ec.europa.eu/dataset/jrc-floods-floodmapgl_rp50y-tif. Both were unreachable on 2026-12-24 ("temporarily unavailable until 4 January"). Earth Engine also hosts it (login needed there, not an option for Land Check). A search result suggests one JRC catalogue record says "Only some users can access the resource"; not verified. |
| Format and CRS | GeoTIFF tiles; CRS not confirmed |
| Resolution or scale | 90 m (3 arc-seconds) in v2.1, per the Earth Engine catalogue |
| Time | Seven return periods: 10, 20, 50, 75, 100, 200, 500 years. Static modelled maps. |
| Size for the county | Not measured |
| Licence | Earth Engine catalogue quotes the JRC terms; the CEMS-FLOODS licence (rev. 1) also covers GloFAS data |
| Commercial-facing use | Allowed on the quoted JRC terms |
| Derived data in a public repo | Allowed on the quoted JRC terms; CEMS-FLOODS requires the source notice |
| Attribution text | Citation above; or "Generated using Copernicus Emergency Management Service information [Year]" / "Contains modified Copernicus Emergency Management Service information [Year]" (CEMS-FLOODS licence) |

## What it would add to Land Check

- Hazard: modelled river flood depth by return period. At 90 m it is coarser than the EFAS maps, so it is a fallback or a cross-check for the county.
- Layer kind: a grid layer on `galati-utm35n-200m-v1` from the resampled raster, measurement of depth in metres.
- A zone would carry `classification` (depth class) and `measurement` (depth in metres) per return period.
- Must NOT be read as: a cell with no depth is not safe. Global model, small basins excluded, no defences, no local rivers or flash floods.

## Licence quotes

> "The JRC datasets are available without restriction on use or distribution." (terms line shown on https://developers.google.com/earth-engine/datasets/catalog/JRC_CEMS_GLOFAS_FloodHazard_v2_1 as the dataset's terms of use; Google's page, not the JRC's)

> "users are granted free access to the data of CEMS EFAS & GloFAS" (CEMS-FLOODS licence (rev. 1), https://ewds.climate.copernicus.eu/licences/cems-floods; read through a page summary, not word for word)

## Unknowns

- The README at the JRC server, the file list and sizes, tile name for the county (JRC down until 4 January).
- Whether the "restricted access" remark on one JRC catalogue record applies to this dataset.
- Whether a metadata-level ODbL statement exists (the 2026-12-01 note named ODbL for EFAS; nothing seen for GloFAS).

## Evidence

- https://developers.google.com/earth-engine/datasets/catalog/JRC_CEMS_GLOFAS_FloodHazard_v2_1: version, 90 m, return periods, coverage, terms, citation.
- Redirect to the JRC "temporary unavailability" page for all jeodpp and data.jrc URLs (curl, 2026-12-24).
- Search summary of `.../CEMS-GLOFAS/flood_hazard/README.txt`: 542 files, version 2.1.2 (secondary, unverified).
