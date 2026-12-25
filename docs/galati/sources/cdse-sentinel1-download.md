# Copernicus Data Space Ecosystem: Sentinel-1 GRD download (OData and S3)

| Field | Value |
|---|---|
| Card id | `cdse-sentinel1-download` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable-with-conditions` (condition: a free CDSE account to download; search needs none) |
| Provider | ESA and T-Systems, Copernicus Data Space Ecosystem |
| Product and version | Sentinel-1 IW GRDH (product type `IW_GRDH_1S`), collection `SENTINEL-1` |
| Covers Galați County | yes. 45 products in November 2026 intersect the envelope 27.15-28.30 E, 45.30-46.25 N (query below). The query uses intersection with the envelope, so some scenes cover only part of it. The share each scene covers was not measured |
| Access | Search without login: `https://catalogue.dataspace.copernicus.eu/odata/v1/Products`. Download: `https://download.dataspace.copernicus.eu/odata/v1/Products(<Id>)/$value` or S3 `https://eodata.dataspace.copernicus.eu`, bucket `eodata`. An unauthenticated GET of a product returned HTTP 401. Login needed: yes (OAuth token from `identity.dataspace.copernicus.eu`, or S3 keys generated in the account). Not tested: no account created |
| Format and CRS | SAFE product (names end `.SAFE`; the package format was not inspected). GRD is not terrain-corrected, so calibration and terrain correction would be needed, as Earth Engine did for `pechea-s1-flood` |
| Resolution or scale | not measured (no file inspected). `docs/S1_FLOOD_METHOD.md` uses 10 m exports |
| Time | Archive start not checked. About 6-day spacing per relative orbit in November 2026 (see table) |
| Size for the county | One scene: 1,774,341,090 to 1,790,556,739 bytes (about 1.8 GB), measured as `ContentLength` of the 45 catalogue records, mean 1.78 GB. Several scenes per orbit are needed to cover the envelope |
| Licence | Copernicus Sentinel Data Legal Notice |
| Commercial-facing use | allowed (quote below) |
| Derived data in a public repo | allowed (quote below) |
| Attribution text | "Copernicus Sentinel data [Year]"; for modified data "Contains modified Copernicus Sentinel data [Year]" |

## Relative orbits over the envelope (from the catalogue, November 2026)

Query (no login), filter: collection `SENTINEL-1`, `productType` = `IW_GRDH_1S`, `OData.CSC.Intersects` with the envelope polygon, ContentDate from 2026-11-01 to 2026-12-01, `$expand=Attributes`. 45 records, fewer than the page size of 100, so the list is complete for that month.

| Relative orbit | Direction | Records | Satellites seen | Dates seen (Nov 2026) |
|---|---|---:|---|---|
| 36 | descending | 10 | S1C, S1D | 5, 11, 17, 23, 29 |
| 109 | descending | 10 | S1C, S1D | 4, 10, 16, 22, 28 |
| 58 | ascending | 10 | S1C, S1D | 6, 12, 18, 24, 30 |
| 131 | ascending | 10 | S1C, S1D | 5, 11, 17, 23, 29 |
| 160 | ascending | 5 | S1C, S1D | 1, 7, 13, 19, 25 |

- Orbit 109 descending is the one used for the Pechea September 2024 event (`docs/S1_FLOOD_METHOD.md`). Orbit 131 is the second orbit named there.
- Records come in pairs (two consecutive frames of one pass), except orbit 160 (one frame per date).
- Only S1C and S1D appear in this month. Which satellite carried a given orbit in earlier years (for example the S1A scenes of 2024) is not covered by this query.
- Orbit numbers come from the catalogue attribute `relativeOrbitNumber`.

## Account and quotas

- A token or S3 keys are needed to download. The OData page says: "For downloading products you need an authorization token as only authorized users are allowed to download data products."
- Limits for S3, OData and STAC (Quotas page): 20 MB/s per connection, 4 concurrent connections, 12 TB per month (rolling 30 days; beyond it "the maximum bandwidth drops to 1MB/s and the number of concurrent connections drops to 1"). One scene is 1.8 GB, so these limits do not constrain a county-wide set.
- Direct download of GRD gives data without processing. Terrain correction and calibration must then be run locally (for example ESA SNAP) or in openEO. That workload is not estimated here.

## What it would add to Land Check

- Raw material for a team-made flood layer for the whole county, built under the Sentinel legal notice and not on a non-commercial Earth Engine account (D-17).
- Layer kind: detection (flood extent) or measurement (backscatter change in dB), grid layer on `galati-utm35n-200m-v1`.
- Must NOT be read as "no flood" when no radar scene exists on an event date.

## Licence quotes

> "EU law grants free access to Copernicus Sentinel Data and Service Information for the purpose of the following use in so far as it is lawful: (a) reproduction; (b) distribution; (c) communication to the public; (d) adaptation, modification and combination with other data and information" (https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice)

> "Where the Copernicus Sentinel Data and Service Information have been adapted or modified, the user shall provide the following notice: 'Contains modified Copernicus Sentinel data [Year]'" (same)

## Unknowns

- How much of the envelope each scene covers, and the minimum number of scenes per date. Needs footprint intersection with the real county boundary.
- Whether S1A is still delivering data to the catalogue (only S1C and S1D appeared in November 2026).
- Download not tested (needs an account). A person must create the free account.

## Evidence

- `https://catalogue.dataspace.copernicus.eu/odata/v1/Products` with the filter above: 45 records, orbits, direction, `ContentLength`. Local copy: `landcheck-data/scout/cdse-sentinel1-download/p.json` (read 2026-12-24).
- `https://download.dataspace.copernicus.eu/odata/v1/Products(<Id>)/$value`: HTTP 401 without a token (read 2026-12-24).
- https://documentation.dataspace.copernicus.eu/APIs/OData.html and https://documentation.dataspace.copernicus.eu/APIs/S3.html: token and S3 key requirement (read 2026-12-24).
- https://documentation.dataspace.copernicus.eu/Quotas.html: S3, OData, STAC limits (read 2026-12-24).
