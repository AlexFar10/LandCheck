# ANM daily gridded climate data (precipitation, minimum and maximum temperature)

| Field | Value |
|---|---|
| Card id | `anm-gridded-climate` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable` |
| Provider | Administrația Națională de Meteorologie (ANM), Secția de Climatologie. Dataset author on data.gov.ro: Alexandru Dumitrescu; maintainer: Vasile Crăciunescu |
| Product and version | "Date meteorologice zilnice gridate" (Daily gridded meteorological data). One NetCDF file per variable and year. Dataset record created 2025-03-03, last modified 2026-06-16 |
| Covers Galați County | yes. Measured with `gdalinfo` on the 2024 files. Precipitation grid: 1300 x 621 cells, 18.23 to 31.23 E and 43.04 to 49.25 N. Temperature grids: 1016 x 497 cells, 20.01 to 30.17 E and 43.37 to 48.34 N. Both contain the whole Galați envelope (27.15 to 28.30 E, 45.30 to 46.25 N). Whether every cell inside the county holds data (not NaN) was not checked |
| Access | HTTP download, no login. Dataset page: https://data.gov.ro/dataset/date-meteorologice-zilnice-gridate . Files: `https://opendata.meteoromania.ro/data/daily/precip/daily_precip_<YYYY>.nc`, `https://opendata.meteoromania.ro/data/daily/tmin/daily_tmin_synop_<YYYY>.nc`, `https://opendata.meteoromania.ro/data/daily/tmax/daily_tmax_synop_<YYYY>.nc`. Directory listings on the host return 403, so use the URL pattern above |
| Format and CRS | NetCDF (HDF5 based), one band per day. Axes are `lat`/`lon` in degrees. No projected CRS is declared in the metadata GDAL printed; WGS84 geographic is assumed, not confirmed. Fill value NaN |
| Resolution or scale | 0.01 degree (about 1 km). The interpolation method is not described on the pages read |
| Time | Daily, 1961 to 2026 (the 2026 files were modified 2026-12-23 and 2026-12-24, so the current year is extended daily). The day definition and the grid change at 2023, so they differ between old and new files: see "Day definitions and grids" below. The county build reads 1961 to 2025 |
| Size for the county | Whole-country files, measured with HEAD. Precipitation: 1961 15,988,259 B; 2000 14,223,080 B; 2023 27,813,050 B; 2024 25,490,373 B; 2025 32,212,340 B; 2026 (partial year) 33,161,349 B. Minimum temperature: 2024 41,061,040 B; 2025 40,507,426 B. Maximum temperature: 2024 50,984,404 B; 2025 51,010,811 B. The 2024 file was read remotely with `gdalinfo` (not downloaded in full, over the 20 MB limit) |
| Licence | CC BY 4.0, as set on the data.gov.ro record (`license_id` CC-BY-4.0): https://creativecommons.org/licenses/by/4.0/ |
| Commercial-facing use | allowed. CC BY 4.0 has no non-commercial term |
| Derived data in a public repo | allowed with credit and an indication of changes (CC BY 4.0) |
| Attribution text | ANM asks for none on the pages read. The files carry `source=copyright: MeteoRomania` and `institution=Administratia Nationala de Meteorologie, Sectia de Climatologie`. Suggested, not official: "Sursa: Administrația Națională de Meteorologie (ANM), Date meteorologice zilnice gridate, CC BY 4.0" |

## Day definitions and grids, before and after 2023

Read from the NetCDF files on 2026-12-24 during the county build. The day definition is the `title` attribute of each file. The first card reading (06 to 06 UTC for rain, 18 to 06 UTC for minimum and 06 to 18 UTC for maximum temperature) was taken on the 2024 files only and holds from 2023, not before. Grid sizes are columns x rows, and the first value is the centre of the first cell (the edges are 0.005 degree further out).

| Variable | Years | Day (from the file title) | Grid | First cell centre (E, N) |
|---|---|---|---|---|
| Precipitation | 1961 to 2022 | "Daily precipitation amounts 18 - 18 UTC" | 972 x 483, 20.13 to 29.85 E, 43.53 to 48.36 N, centres on x.xx5 | 20.135, 48.355 |
| Precipitation | 2023 to 2025 | 06 UTC of the previous day to 06 UTC of the date (06 - 06) | 1300 x 621 | 18.2329, 49.2427 |
| Maximum temperature | 1961 to 2022 | 18 - 18 UTC | 972 x 483 | 20.135, 48.355 |
| Maximum temperature | 2023 to 2025 | 06 - 18 UTC | 1016 x 497 | 20.0178, 48.3389 |
| Minimum temperature | 1961 to 2022 | 18 - 18 UTC | 972 x 483 | 20.135, 48.355 |
| Minimum temperature | 2023 to 2025 | 18 - 06 UTC | 1016 x 497 | 20.0178, 48.3389 |

- The new grids are offset from the old ones by about 0.002 degree (rain) and a different extent (temperature), so the ANM cell that holds a point can change at 2023. A five-day window across 31 December 2022 and 1 January 2023 mixes the two grids.
- Day boundaries differ, so a day's total before 2023 is not the same quantity as after.
- The 1961 time axis is "days since 1960-12-31 18:00:00", so value 1 is 1 January 1961.
- All 65 precipitation files for 1961 to 2025 have 365 or 366 steps, unit mm, float32, NaN as fill. The temperature files (variables `daily_maximum_temp` and `daily_minimum_temp`, unit "degree Celsius") exist for 1961 to 2025 as well, 130 files.
- 28 county cells have missing days in the precipitation record and are left out of the county layers (the 1% rule). The cells with at least one missing day are listed in the build report.
- The temperature files' `description` attribute is copied from the precipitation files and is not used.

## What it would add to Land Check

- Hazard: rainfall forcing for flood and soil-moisture context (daily precipitation), plus temperature for frost or heat context.
- Layer kind: a grid layer, not the source's own cells. It must be resampled from 0.01 degree to `galati-utm35n-200m-v1`. A measurement layer (not a detection), for example annual maximum daily rainfall or the event total of 12 to 14 September 2024, unit mm.
- A zone's `classification` would be a rainfall band, `measurement` the value, `unit` `mm` (or `degC` for temperature).
- It must NOT be read as a measured point value. It is an interpolated product at about 1 km that smooths convective cells. It is not a return-period or extreme-rainfall product. The station network behind it is not described on the pages read.

## Other ANM products

- No ANM extreme-rainfall, IDF (intensity-duration-frequency) or climatology product is published as open data. The ANM organisation page on data.gov.ro lists 11 datasets and none is such a product. A 2025 paper reports that ANM supplied updated IDF curves for 68 stations to the authors, but no download was found (https://www.mdpi.com/2225-1154/14/1/7). A person would have to ask ANM.
- `climatologie-statii` "Date climatologice zilnice stații", CC BY 4.0, daily station data: API at https://api.meteogate.eu/eu-eumetnet-climate-observations/v1 and bulk CSV at https://odp.meteoromania.ro/station_data_series/climate/daily/ . Not opened in this task.
- `date-radare-meteorologice`, CC BY 4.0, HDF radar files per site (Bârnova, Bobohalma, București, Craiova, Medgidia and others), https://opendata.meteoromania.ro/radar/ . Not opened.
- `alerte-meteorologice` (warnings), CC BY 4.0. Not opened.

## Licence quotes

> license_id: CC-BY-4.0, license_url https://creativecommons.org/licenses/by/4.0/ (data.gov.ro API record for `date-meteorologice-zilnice-gridate`, read 2026-12-24).

> "NC_GLOBAL#source=copyright: MeteoRomania" (NetCDF global attribute, 2024 precipitation file).

## Unknowns

- How the grid was interpolated, from how many stations, and its validation. Ask ANM (contact is not given on the pages read; the file history names the author's address, which is not repeated here).
- Whether ANM's own site (opendata.meteoromania.ro) adds terms beyond the CC BY 4.0 on data.gov.ro. The portal home page read shows only a heading.
- Whether cells inside Galați County are all non-NaN on every day.
- Whether the temperature files' description text (copied from the precipitation file) signals other metadata errors. The `description` attribute of the 2024 minimum and maximum temperature files says "cantitatea de precipitatii", which is wrong for temperature.

## Evidence

- https://data.gov.ro/api/3/action/package_show?id=date-meteorologice-zilnice-gridate : title, licence, 3 variables x 1961 to 2026 resource list (read 2026-12-24).
- HEAD requests on the file URLs above: 200 and sizes as listed (2026-12-24).
- `gdalinfo -mdd all /vsicurl/<2024 precip URL>`: size 1300 x 621, origin 18.2279 E 49.2477 N, pixel 0.01, 366 daily bands, units mm (2026-12-24).
- `gdalinfo` on 2024 tmin and tmax: size 1016 x 497, origin 20.0128 E 48.3439 N, pixel 0.01, units degree Celsius (2026-12-24).
- https://data.gov.ro/api/3/action/package_search (organisation Administrația Națională de Meteorologie): 11 datasets, none an extreme-rainfall product (2026-12-24).
