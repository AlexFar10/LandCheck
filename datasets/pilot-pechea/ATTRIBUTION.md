# Data sources, licences and required notices

Covers everything under `datasets/pilot-pechea/`. Licence terms were read on 2026-12-01. These notices apply to the data only, not to the code in this repository.

## Copernicus EMS flood extents (`v1/` to `v4/`)

- Copernicus Emergency Management Service (© 2024 European Union), [EMSR758] Pechea (AOI03): First Estimate Product
- Copernicus Emergency Management Service (© 2024 European Union), [EMSR758] Pechea (AOI03): Delineation
- Copernicus Emergency Management Service (© 2024 European Union), [EMSR758] Pechea (AOI03): Delineation Monitoring 1

Contains modified Copernicus Service information [2024]. Changes by Land Check: invalid geometries repaired, coordinates snapped, attributes reduced to the shared layer format.

Terms: https://mapping.emergency.copernicus.eu/terms-and-conditions/

## Land Check Sentinel-1 flood extent, 14 September 2024 (`v2/` to `v4/`, `layers/flood_s1_pechea_20240914.geojson`)

Land Check processing of Copernicus Sentinel-1 data (© European Union, ESA), accessed through Google Earth Engine. Permanent water removed with JRC Global Surface Water v1.5 (© European Commission JRC), credited in full in the JRC section below.

Contains modified Copernicus Sentinel data [2024].

Scenes: `S1A_IW_GRDH_1SDV_20240902T042150_20240902T042215_055481_06C4C3_060D` (before) and `S1A_IW_GRDH_1SDV_20240914T042150_20240914T042215_055656_06CBAD_DE46` (event).

Changes by Land Check: VV band only, cut to the Pechea area, Lee speckle filter, water mapped by change detection against 2 September 2024 (event below -18 dB and a drop of at least 3 dB), permanent water (JRC occurrence of 50% or more) and patches under 0.5 ha removed, then the share of water per 200 m grid cell computed, with cells under 50% valid radar data left out. Method and unvalidated thresholds: `docs/S1_FLOOD_METHOD.md`.

`v3/` and `v4/` take this layer from `datasets/pechea-s1-flood/v3/` with its 10 m raster (`rasters/flood_s1_pechea_20240914.tif`). Changes by Land Check for the raster: the same water mask the cells are counted from, stored as water mapped or no water mapped, with pixels in cells the layer leaves out set to nodata.

## Land Check Sentinel-1 flood extent, 14 October 2016 (`v3/` and `v4/`, `layers/flood_s1_pechea_20161014.geojson`)

`v3/` copies it from `datasets/pechea-s1-flood-2016/v1/`, `v4/` from `datasets/pechea-s1-flood-2016/v2/`. Land Check processing of Copernicus Sentinel-1 data (© European Union, ESA), accessed through Google Earth Engine. Permanent water removed with JRC Global Surface Water v1.5 (© European Commission JRC), credited in full in the JRC section below.

Contains modified Copernicus Sentinel data [2016].

Scenes: `S1A_IW_GRDH_1SDV_20161002T042113_20161002T042138_013306_015354_534D` (before) and `S1A_IW_GRDH_1SDV_20161014T042113_20161014T042138_013481_0158DA_20CE` (event).

Changes by Land Check: the same processing and unvalidated thresholds as the September 2024 layer, with 2 October 2016 as the before scene. No reference map exists for this event.

`v4/` adds its 10 m raster (`v4/rasters/flood_s1_pechea_20161014.tif`), made the same way as the September 2024 raster: the water mask the cells are counted from, stored as water mapped or no water mapped, with pixels in cells the layer leaves out set to nodata.

## EGMS Ortho ground motion, 2020-2025 (`ground/`, `v2/` to `v4/`)

Generated using European Union's Copernicus Land Monitoring Service information; https://doi.org/10.2909/4a14a29b-7db7-40e4-81ad-df3aa8dfbc6f (vertical) and https://doi.org/10.2909/4778163b-23bb-4403-af70-7accbc56e7d3 (east-west).

Changes by Land Check: cut to the pilot zone, vertical and east-west joined by point, coordinates converted to WGS84, time series removed.

Changes by Land Check for the ground stability layer in `v2/` to `v4/` (`layers/ground_egms_ortho_vertical_2020_2025.geojson` and `cells/`): vertical component only, the median of the point velocities per 200 m grid cell, cells with fewer than `min_points` (2) points left out, limited to Galați city (WGS84 box 27.9436, 45.3913, 28.2114, 45.6086).

## Copernicus Sentinel-2 L2A, summer NDVI 2018-2025 (`v3/` and `v4/`, `layers/landuse_ndvi_summer_*_v1.geojson`)

Copied from `datasets/pechea-landuse/v1/`. Notices from `datasets/pechea-landuse/ATTRIBUTION.md`:

Contains modified Copernicus Sentinel data [2018-2025], processed through the Copernicus Data
Space Ecosystem.

Changes by Land Check: SCL classes 0, 1, 3, 8, 9, 10 and 11 masked, NDVI computed per image,
median over June to August per year, resampled to 20 m in EPSG:32635, averaged per 200 m grid
cell and grouped into three vegetation classes (`docs/landuse/README.md`).

Terms: Copernicus Sentinel data are free and open under the Copernicus data policy
(Regulation (EU) No 1159/2013). Copernicus Data Space Ecosystem terms:
https://dataspace.copernicus.eu/terms-and-conditions

## ESA WorldCover 2021 (comparison only, nothing committed)

Used only for the agreement table in `docs/landuse/worldcover_2021_comparison.md`, which checks
the summer vegetation classes. No WorldCover data is stored in this repository.

© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by
ESA WorldCover consortium. Licence: CC BY 4.0 (https://esa-worldcover.org).

To confirm in review (carried over from `datasets/pechea-landuse/ATTRIBUTION.md`): the exact
notice wording on both terms pages.

## Pilot dataset v3 (`v3/`)

Changes by Land Check for the v3 layers: the 14 layers were copied with `merge_datasets` from
`pilot-pechea/v2` (three CEMS flood extents and the EGMS ground layer), `pechea-s1-flood/v3` (the
September 2024 Sentinel-1 flood layer and its raster), `pechea-s1-flood-2016/v1` (the October 2016
Sentinel-1 flood layer) and `pechea-landuse/v1` (eight summer vegetation layers, 2018-2025). Geometry,
values, legends, limitations and the rest of each layer's metadata are unchanged. Only each
zone's `dataset_version` (now `v3`) and each layer's `provenance.copied_from` (the source dataset
and its manifest SHA-256) were added or changed. Each layer's coverage area in `coverage.geojson`
is copied unchanged. The notices above for each source still apply to its layers in `v3/`.

## Copernicus DEM GLO-30 (`context/pechea_dem_relief.tif`)

Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.

Changes by Land Check: clipped and reprojected to EPSG:32635. Anyone who redistributes this file must keep these two notices.

## JRC Global Surface Water v1.5 (`context/pechea_jrc_occurrence_v1_5_eocube.tif`)

Source: EC JRC/Google. Jean-Francois Pekel, Andrew Cottam, Noel Gorelick, Alan S. Belward, High-resolution mapping of global surface water and its long-term changes. Nature 540, 418-422 (2016). https://doi.org/10.1038/nature20584

Changes by Land Check: clipped and reprojected to EPSG:32635. Accessed through EOCube.

## ANM daily precipitation grid (`context/ploaie_grid_pechea_sep2024.csv`)

© Administrația Națională de Meteorologie, "Date meteorologice zilnice gridate", CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), https://data.gov.ro/dataset/date-meteorologice-zilnice-gridate. Accessed through EOCube.

Changes by Land Check: cut to the pilot area and September 2024, converted to CSV. Each value covers 06:00 UTC on the previous day to 06:00 UTC on the date shown.

## No endorsement

Land Check is not endorsed by the European Union, ESA, the data providers or ANM.

## Pilot dataset v4 (`v4/`)

`v4/` is the same merge as `v3/`, with `pechea-s1-flood-2016/v2` in place of `pechea-s1-flood-2016/v1` (#127). The October 2016 layer gains its 10 m raster, and its legend entries are marked with `coverage_status` so the map can colour its cells. Its cells, values and texts are unchanged. The other 13 layers, `coverage.geojson` and `cells/` are as in `v3/`, except each zone's `dataset_version` (now `v4`) and each layer's `provenance.copied_from`. The notices above for each source still apply to its layers in `v4/`.

## ANAR flood-hazard zones, 1% probability, cycle II (`v5/`, `layers/flood_anar_hazard_1pct_cycle2.geojson`)

Sursa: Administrația Națională "Apele Române", set de date «Descărcare Set de Date Hazard 1% - ciclul II», licențiat sub CC BY 4.0.

Datele aparțin Administrației Naționale "Apele Române" – http://www.rowater.ro/default.aspx

Source: ANAR Open Data, https://www.arcgis.com/home/item.html?id=80fd62722b334815aec9a889ef2e9f01 (`NZ_HazardArea_1_Ciclul2.zip`, SHA-256 in `datasets/pechea-anar-flood/v1/manifest.json`). `v5/` copies the layer from `datasets/pechea-anar-flood/v1/`.

Changes by Land Check: polygons that touch the pilot area read from the geodatabase, invalid geometries repaired, cut to the pilot area, the overlaps between the polygons merged into one shape per separate area, the outline simplified to 1 m (in EPSG:32635, topology kept), coordinates snapped, attributes reduced to the shared layer format. The source feature ids are kept in the manifest.

Licence: ANAR's letter of December 2026 states CC BY 4.0 (free use, including public display, with the source credited). The terms on the dataset's own portal page are older: reproduction for non-commercial purposes only, commercial use needs ANAR's written consent, and the second line above is required. Both lines are kept. The two disagree, so they must be looked at again before insurers use the app after the demo (PRD D-09).
