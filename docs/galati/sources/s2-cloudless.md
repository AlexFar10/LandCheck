# EOX Sentinel-2 cloudless mosaics (basemap option)

| Field | Value |
|---|---|
| Card id | `s2-cloudless` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `not-usable` for the 2018-2024 mosaics as a commercial-facing basemap (non-commercial licence, share-alike). `usable` for the 2016 and 2017 mosaics under CC BY 4.0 (with attribution). A paid commercial licence exists for 2018-2024 (see Licence), but it is not a route to publish derived data in a public repo without a person's permission (`needs-permission`) |
| Provider | EOX IT Services GmbH (Austria), using Copernicus Sentinel-2 data. s2maps.eu |
| Product and version | Sentinel-2 cloudless mosaics: 2016, 2017 (CC BY 4.0), 2018, 2019, 2020, 2021, 2022, 2023, 2024 (CC BY-NC-SA 4.0). Delivered as WMTS and WMS |
| Covers Galați County | not confirmed. A global mosaic. No WMS GetCapabilities extent was checked for the envelope. The sources say global coverage (not measured) |
| Access | WMTS and WMS (EOX endpoints, linked from each year's eox.at page; the capabilities URLs were not fetched). No login for the free service. Data file downloads and tile formats were not stated on the pages read |
| Format and CRS | Tiled WMTS raster (visual RGB, not reflectance). Pages do not state a format or resolution; Sentinel-2 native 10 m is the source |
| Resolution or scale | Not stated on the pages read (Sentinel-2 source at 10 m) |
| Time | One mosaic per year: 2016 and 2017 from May 2016 to March 2017 (2017 page: imagery 2016 and 2017); 2018 to 2024 annual mosaics. Update: yearly |
| Size for the county | Not measured (WMTS, no file) |
| Licence | Per year, as quoted from the eox.at pages (read 2026-12-24): 2016: CC BY 4.0. 2017 (announced in Aug 2017, covers 2016 and 2017 imagery): CC BY 4.0, Share-Alike dropped. 2018-2019 (per the 2019 page): Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International Public License. 2018-2020 (per the 2020 page): same. 2018-2021 (2021 page): same. 2018-2022 (2022 page): same. 2018-2023 (2023 page): same. 2018-2024 (2024 page): same. The pages abbreviate this as "CC BY-NS-SA 4.0"; the correct name is CC BY-NC-SA 4.0 |
| Commercial-facing use | 2016 and 2017: allowed (CC BY 4.0). 2018-2024: not allowed under the free licence. Quote: "The EOX WMTS and EOX WMS are free and open to use for non-commercial applications given that when publishing the corresponding attribution is provided in the publication." Commercial use: "For commercial usage we offer the data under the EOX Commercial Attribution-RestrictedUse 1.1 License which is based on CC BY." |
| Derived data in a public repo | 2016 and 2017: allowed with attribution (CC BY 4.0). 2018-2024: not allowed under the free licence (non-commercial, share-alike). The commercial EOX licence may allow use in products but "you just can't transfer this license to your users"; publishing derived imagery in a public GitHub repo is not clear under it. Needs EOX's written answer |
| Attribution text | Verbatim, per year's page: "Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data [year])" (2020, 2021, 2024 pages). The 2016 and 2017 pages give "(Contains modified Copernicus Sentinel data 2016 & 2017)". Links must be shown in online use |

## What it would add to Land Check

- A visual imagery basemap behind the layers (the PRD lists Sentinel-2 as optional visual context). Not a data layer.
- Layer kind: none. It is a basemap, not a zone layer, so it does not need a `classification`, `measurement` or `unit`.
- Must NOT be read as: evidence of a flood, damage or land use. It is an image, not a measurement.

## Licence quotes

> "The 2016 version is provided for free under the Creative Commons Attribution 4.0 International Public License" (https://eox.at/2021/03/sentinel-2-cloudless-2020/ and the 2016 notes on the 2017 post)

> "the 2018 - 2024 versions under Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International Public License" (https://eox.at/2025/03/sentinel-2-cloudless-2024/, read 2026-12-24; the same wording is on the 2019-2023 pages for their ranges)

> "For commercial usage we offer the data under the EOX Commercial Attribution-RestrictedUse 1.1 License which is based on CC BY. The main change over CC BY is that EOX reserves the right to provide the data with this license." (same 2024 page)

> "You're entirely free to use it in your services and products, you just can't transfer this license to your users." (same 2024 page)

> "Sentinel-2 cloudless by EOX IT Services GmbH is now licensed under a Creative Commons Attribution 4.0 International License" (https://eox.at/2017/08/sentinel-2-global-cloudless-mosaic, read 2026-12-24)

## Unknowns

- Whether the commercial EOX licence allows a public GitHub repo to hold derived imagery. Ask cloudless@eox.at (as the EOX page says for commercial users). Do not contact on the team's behalf without their approval.
- Whether 2016 and 2017 mosaics are still served, and their WMTS layer names.
- County coverage and imagery date within the county: not checked.
- Exact licence text for the commercial EOX license (only quoted summary read).

## Evidence

- https://eox.at/2017/08/sentinel-2-global-cloudless-mosaic: CC BY 4.0 for 2016-2017, attribution (read 2026-12-24)
- https://eox.at/2021/03/sentinel-2-cloudless-2020/: 2018-2020 non-commercial, commercial licence (read 2026-12-24)
- https://eox.at/2022/05/sentinel-2-cloudless-2021/: 2018-2021 non-commercial (read 2026-12-24)
- https://eox.at/2023/10/sentinel-2-cloudless-2022/: 2018-2022 non-commercial (read 2026-12-24)
- https://eox.at/2024/08/sentinel-2-cloudless-2023/: 2018-2023 non-commercial (read 2026-12-24)
- https://eox.at/2025/03/sentinel-2-cloudless-2024/: 2018-2024 non-commercial (read 2026-12-24)
- https://eox.at/2020/03/sentinel-2-cloudless-2019/: 2018 and 2019 non-commercial, 2016 CC BY 4.0 (read 2026-12-24)
