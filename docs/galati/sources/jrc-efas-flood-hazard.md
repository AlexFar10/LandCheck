# JRC European river flood hazard maps (CEMS-EFAS)

| Field | Value |
|---|---|
| Card id | `jrc-efas-flood-hazard` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `not-verified` (the JRC download server was unavailable during the check) |
| Provider | European Commission, Joint Research Centre, for CEMS EFAS |
| Product and version | "River flood hazard maps for Europe and the Mediterranean Basin region" (Dottori et al. 2022, ESSD 14, 1549). Version not confirmed: a third-party handbook says v3, released March 2024. |
| Covers Galați County | Expected yes (extent "most of geographical Europe and all the river basins entering the Mediterranean and Black Seas"), but not confirmed with a tile list or a raster. |
| Access | Documented path: `https://jeodpp.jrc.ec.europa.eu/ftp/public/JRC-OpenData/CEMS-EFAS/flood_hazard/` (also `.../ftp/jrc-opendata/CEMS-EFAS/flood_hazard/`). Every request to jeodpp.jrc.ec.europa.eu and data.jrc.ec.europa.eu redirected on 2026-12-24 to "Temporary unavailability of services ... until 4 January". Dataset DOI: https://doi.org/10.2905/1D128B6C-A4EE-4858-9E34-6210707F3C81. A third party reports file names `Europe_RP{10,20,50,75,100,200,500}_filled_depth.tif`; this is unconfirmed. No login expected for the FTP. |
| Format and CRS | GeoTIFF flood depth. CRS reported as EPSG:4326 by a third-party handbook; not confirmed. |
| Resolution or scale | The ESSD paper says 100 m. A third-party handbook says 3 arc-seconds (about 30 to 75 m in Europe). The two disagree; likely version-dependent. |
| Time | Return periods: 10, 20, 50, 100, 200, 500 years in the ESSD paper; the handbook also lists 30, 40 and 75. Static maps, not observations. |
| Size for the county | Not measured. A search-engine summary of the directory listing reported single Europe-wide rasters of about 260 to 334 MB each, README.txt 4.3 KB dated 2026-10-21. Not verified from the listing. |
| Licence | Not confirmed for this dataset. See quotes. |
| Commercial-facing use | Unclear for the dataset README; the CEMS-FLOODS licence allows it with attribution. |
| Derived data in a public repo | Same: unclear for the README; CEMS-FLOODS allows adaptation and distribution with a modified-data notice. |
| Attribution text | "Generated using Copernicus Emergency Management Service information [Year]" / "Contains modified Copernicus Emergency Management Service information [Year]" (CEMS-FLOODS licence); the dataset's own citation text not retrieved. |

## The 2026-12-01 note (Open Database License v1.0)

Not confirmed, and no source found says it. Nothing read today mentions ODbL for this dataset. The sources point elsewhere: the general CEMS-FLOODS licence (rev. 1) applies to EFAS and GloFAS data, and a search summary of the README said "no restrictions on use". A person must read `README.txt` and the parent `copyright.txt` once the JRC server is back (4 January) before the note is kept or removed.

## What it would add to Land Check

- Hazard: modelled river flood depth by return period, county-wide, for a screening score.
- Layer kind: a grid layer on `galati-utm35n-200m-v1` from the resampled raster (measurement of depth in metres per return period).
- A zone would carry `classification` (depth class) and `measurement` (maximum depth, metres) for each return period.
- Must NOT be read as: a cell with no depth is not safe. The maps cover rivers with basins above 150 km2 only and ignore flash floods and defences.

## Licence quotes

> "users are granted free access to the data of CEMS EFAS & GloFAS" and recipients must be told the source (CEMS-FLOODS licence (rev. 1), https://ewds.climate.copernicus.eu/licences/cems-floods; read through a page summary, not word for word). The summary also reported that some restricted data needs registration and that commercial use is not addressed explicitly.

## Unknowns

- Directory listing, file names, version and sizes (JRC server down until 4 January).
- README licence line and whether ODbL appears anywhere.
- Native resolution and CRS of the current version.

## Evidence

- Redirects to https://joint-research-centre.ec.europa.eu/temporary-unavailability-services_en from every JRC URL (curl, 2026-12-24): "This service is temporarily unavailable until 4 January."
- https://essd.copernicus.org/articles/14/1549/2022/: 100 m, return periods, DOI.
- https://handbook.climaax.eu/notebooks/workflows/FLOODS/02_River_flooding/Hazard_assessment_FLOOD_RIVER.html (third party): file names, v3, 3 arc-seconds.
- https://ewds.climate.copernicus.eu/licences/cems-floods: licence.
