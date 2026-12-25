# JRC Global Surface Water (latest v1.5 on Google Cloud, and EOCube v1.5)

| Field | Value |
|---|---|
| Card id | `jrc-gsw` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `usable` (credit required: "Source: EC JRC/Google" and the Nature 2016 citation) |
| Provider | European Commission Joint Research Centre (JRC) with Google (Pekel et al., Nature 540, 418-422, 2016). EOCube (UVT) hosts a copy |
| Product and version | Latest: Global Surface Water v1.5 (Data Users Guide v5, "download2024/VER1-5"), with data 1984-2024. v1.4 (2021) is deprecated per the download page. The download page points to the v1.5 files on the `water-world` bucket of storage.googleapis.com. The `global-surface-water` bucket on the same host holds v1.4 (2021) and is not the latest. Because the task named the `global-surface-water` bucket, the card records both |
| Covers Galați County | yes. The 10x10 degree granule with top-left corner 20E, 50N (20-30 E, 40-50 N) covers the envelope fully. Evidence: granule name `*_20E_50N_*`; EOCube STAC bbox [20, 40, 30, 50] for that item; the download page's granule rule (top-left corner) |
| Access | HTTPS, no login. Aggregated GeoTIFFs on Google Cloud: https://storage.googleapis.com/water-world/download2024/VER1-5/<layer>/<layer>_20E_50N_v1_5_2024.tif for occurrence, recurrence, seasonality, transitions, extent, change. Monthly history is not on that bucket. Monthly history (2022-2024) is on the cloudferro mirror: https://s3.waw4-1.cloudferro.com/swift/v1/global-surface-water/download2024/monthlyhistory/VER1-5/<YYYY>/<YYYY_MM>/monthlyhistory_20E_50N_v1_5_<YYYY>_<MM>.tif (36 files). EOCube (no account, after rewriting s3:// to https): https://storage.svc.uvt-01.eocube.ro/jrc-gsw-v1-5/Aggregated/VER1-5/occurrence/occurrence_20E_50N_v1_5_2024.tif, and the same pattern for other layers. Login needed: no for any of these. EOCube's STAC asset hrefs are s3:// and need credentials unless rewritten |
| Format and CRS | GeoTIFF, geographic (WGS84), 0.00025 degree (about 30 m) pixels. Reproject to EPSG:32635 for analysis. Layers and what they hold: occurrence (% of valid observations with water, 1984-2024); recurrence (% of years with water); seasonality (months with water, 2016-2024 seasonality class); transitions (class changes between epochs); extent (any water 1984-2024); change (-100 to +100, 1984-1999 vs 2000-2024); monthly history (encoded per pixel, must be decoded per the users guide; no QGIS symbology file) |
| Resolution or scale | 30 m (Landsat). Monthly history not in the GCS bucket; 2022-2024 only |
| Time | Occurrence, recurrence, extent, transitions: 1984-2024 (v1.5). Seasonality and monthly history: 2022-2024 per the download page, with seasonality 2016-2021 re-processed in the YearlyHistory 2016-2021 asset. Update cycle: a new release was not checked. Note: the download page warns that the Monthly Recurrence in v1.4 and v1.5 can understate long-term monthly values where observations are sparse |
| Size for the county | HEAD measured for the 20E_50N granule. GCS water-world (v1.5): occurrence 48,496,064 bytes; recurrence 42,082,335; seasonality 19,833,470; transitions 24,486,132; extent 18,546,944; change 33,821,112. Cloudferro Aggregated mirror (same tile): occurrence 46,773,602; recurrence 18,850,019; seasonality 7,115,911; transitions 11,427,219; extent 7,683,745; change not measured. EOCube occurrence 41,799,756 bytes (GET headers). Monthly history 2022-2024 on cloudferro: months with 150,083 bytes (Nov, Dec, Jan in every year, and 2022-01) look empty (not verified); other months 5.2 to 51.5 MB. All are over 20 MB, so none was downloaded (except the users guide PDF, 1.1 MB) |
| Licence | "All data here is produced under the Copernicus Programme and is provided free of charge, without restriction of use. For the full license information see the Copernicus Regulation." (Data Users Guide v5, section "License", https://storage.googleapis.com/water-world/downloads_ancillary/DataUsersGuidev2024_v.5.pdf). EOCube STAC describes the data as "free to use under Copernicus terms with acknowledgment of EC JRC/Google and the cited publication", but its `license` field says `proprietary`. Use the Copernicus wording, not the field |
| Commercial-facing use | allowed. Quote: "provided free of charge, without restriction of use" (guide, License section) |
| Derived data in a public repo | allowed, with credit. The guide requires: "Publications, models and data products that make use of these datasets must include proper acknowledgement, including citing datasets and the journal article." Consistent with repo decision D-03 |
| Attribution text | Map layer, verbatim: "Source: EC JRC/Google". Citation, verbatim: Jean-Francois Pekel, Andrew Cottam, Noel Gorelick, Alan S. Belward, High-resolution mapping of global surface water and its long-term changes. Nature 540, 418-422 (2016). (doi:10.1038/nature20584). Repo copy: datasets/pilot-pechea/ATTRIBUTION.md |

## What it would add to Land Check

- Permanent water (occurrence >= 50%) and seasonal or temporary water: the context needed to separate permanent water from the flood extent (the repo's S1 method already uses occurrence >= 50%).
- Layer kind: grid layer on `galati-utm35n-200m-v1` (share of pixels with water, per cell), or a source raster for the PDF. Detection vs measurement: occurrence is a measurement (%), extent is a detection of "ever water".
- `classification`: null. `measurement`: occurrence % or seasonality/month share. `unit`: `%`. Monthly history needs decoding before use.
- Must NOT be read as: "no water = safe", or a flood extent. Occurrence is long-term, not for a single event date. Monthly history only covers 2022-2024.

## Licence quotes

> "All data here is produced under the Copernicus Programme and is provided free of charge, without restriction of use. For the full license information see the Copernicus Regulation." (https://storage.googleapis.com/water-world/downloads_ancillary/DataUsersGuidev2024_v.5.pdf, read 2026-12-24)

> "If you are using the data as a layer in a published map, please include the following attribution text: 'Source: EC JRC/Google'." (same guide)

## Unknowns

- Whether the `global-surface-water` bucket's `downloads2021` v1.4 files are still wanted as a fallback. Not needed for the latest.
- Monthly history months with 150,083 bytes: confirm with a decode whether they are empty (no observations) or a real 'no water' result. Do not treat as "no water" until checked.
- Whether a v1.5 monthly-recurrence correction has been released (the guide says it is foreseen).
- EOCube `license` field says `proprietary`: ask EOCube to correct the metadata.

## Evidence

- https://storage.googleapis.com/water-world/download2024/VER1-5/occurrence/occurrence_20E_50N_v1_5_2024.tif and the other layers: HEAD 200, sizes above (read 2026-12-24)
- https://global-surface-water.appspot.com/download: latest version, file pattern, monthly history paths, licence pointers (read 2026-12-24)
- https://s3.waw4-1.cloudferro.com/swift/v1/global-surface-water/?prefix=download2024/monthlyhistory/VER1-5/2022/: listing of monthly files (read 2026-12-24)
- https://stac.eocube.ro (collections jrc-gsw-v1-5-*): item bboxes, licence description (read 2026-12-24)
- Users guide copy: landcheck-data/scout/jrc-gsw/guide.pdf (1.1 MB, read with gs)
