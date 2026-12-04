# Data sources, licences and required notices

Covers everything under `datasets/pechea-landuse/`. These notices apply to the data only, not to
the code in this repository.

## Copernicus Sentinel-2 L2A, summer NDVI 2018-2025 (`v1/`)

Contains modified Copernicus Sentinel data [2018-2025], processed through the Copernicus Data
Space Ecosystem.

Changes by Land Check: SCL classes 0, 1, 3, 8, 9, 10 and 11 masked, NDVI computed per image,
median over June to August per year, resampled to 20 m in EPSG:32635, averaged per 200 m grid
cell and grouped into three vegetation classes (`docs/landuse/README.md`).

Terms: Copernicus Sentinel data are free and open under the Copernicus data policy
(Regulation (EU) No 1159/2013). Copernicus Data Space Ecosystem terms:
https://dataspace.copernicus.eu/terms-and-conditions

## ESA WorldCover 2021 (comparison only, nothing committed)

Used only for the agreement table in `docs/landuse/worldcover_2021_comparison.md`. No WorldCover
data is stored in this repository.

© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by
ESA WorldCover consortium. Licence: CC BY 4.0 (https://esa-worldcover.org).

To confirm in review: the exact notice wording on both terms pages.
