# Data sources, licences and required notices

Covers everything under `datasets/pilot-pechea/`. Licence terms were read on 2026-12-01. These notices apply to the data only, not to the code in this repository.

## Copernicus EMS flood extents (`v1/`, `v2/`)

- Copernicus Emergency Management Service (© 2024 European Union), [EMSR758] Pechea (AOI03): First Estimate Product
- Copernicus Emergency Management Service (© 2024 European Union), [EMSR758] Pechea (AOI03): Delineation
- Copernicus Emergency Management Service (© 2024 European Union), [EMSR758] Pechea (AOI03): Delineation Monitoring 1

Contains modified Copernicus Service information [2024]. Changes by Land Check: invalid geometries repaired, coordinates snapped, attributes reduced to the shared layer format.

Terms: https://mapping.emergency.copernicus.eu/terms-and-conditions/

## Land Check Sentinel-1 flood extent, 14 September 2024 (`v2/layers/flood_s1_pechea_20240914.geojson`)

Land Check processing of Copernicus Sentinel-1 data (© European Union, ESA), accessed through Google Earth Engine. Permanent water removed with JRC Global Surface Water v1.5 (© European Commission JRC), credited in full in the JRC section below.

Contains modified Copernicus Sentinel data [2024].

Scenes: `S1A_IW_GRDH_1SDV_20240902T042150_20240902T042215_055481_06C4C3_060D` (before) and `S1A_IW_GRDH_1SDV_20240914T042150_20240914T042215_055656_06CBAD_DE46` (event).

Changes by Land Check: VV band only, cut to the Pechea area, Lee speckle filter, water mapped by change detection against 2 September 2024 (event below -18 dB and a drop of at least 3 dB), permanent water (JRC occurrence of 50% or more) and patches under 0.5 ha removed, then the share of water per 200 m grid cell computed, with cells under 50% valid radar data left out. Method and unvalidated thresholds: `docs/S1_FLOOD_METHOD.md`.

## EGMS Ortho ground motion, 2020-2025 (`ground/`, `v2/`)

Generated using European Union's Copernicus Land Monitoring Service information; https://doi.org/10.2909/4a14a29b-7db7-40e4-81ad-df3aa8dfbc6f (vertical) and https://doi.org/10.2909/4778163b-23bb-4403-af70-7accbc56e7d3 (east-west).

Changes by Land Check: cut to the pilot zone, vertical and east-west joined by point, coordinates converted to WGS84, time series removed.

Changes by Land Check for the ground stability layer in `v2/` (`v2/layers/ground_egms_ortho_vertical_2020_2025.geojson` and `v2/cells/`): vertical component only, the median of the point velocities per 200 m grid cell, cells with fewer than `min_points` (2) points left out, limited to Galați city (WGS84 box 27.9436, 45.3913, 28.2114, 45.6086).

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
