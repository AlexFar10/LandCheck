# Copernicus Data Space Ecosystem (CDSE) openEO

| Field | Value |
|---|---|
| Card id | `cdse-openeo` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable-with-conditions` |
| Provider | ESA and T-Systems, Copernicus Data Space Ecosystem |
| Product and version | openEO API, backend `openeo.dataspace.copernicus.eu`, collection `SENTINEL2_L2A` (as used in `docs/landuse/export_ndvi_cdse.py`) |
| Covers Galați County | not confirmed for openEO itself. The Sentinel-1 catalogue does cover the envelope (card `cdse-sentinel1-download`). Sentinel-2 L2A coverage of the envelope was not queried |
| Access | `https://openeo.dataspace.copernicus.eu`, OIDC login with a free CDSE account (the openEO docs say "users must log in with a CDSE account"). Not tested: no account created |
| Format and CRS | Output chosen by the job (the repo script writes GeoTIFF in EPSG:32635 at 20 m) |
| Resolution or scale | Set by the job |
| Time | Sentinel archive, updated continuously |
| Size for the county | Not measured. The envelope is about 1.15 x 0.95 degrees (the grid's envelope). No credit figure exists, see below |
| Licence | Sentinel data: Legal Notice on the use of Copernicus Sentinel Data. Service: openEO Federation Terms and Conditions (https://dataspace.copernicus.eu/node/1240) |
| Commercial-facing use | allowed for Sentinel data and its adaptations (quote below). The openEO terms have no clause on the outputs. Not confirmed by a person |
| Derived data in a public repo | allowed for Sentinel data ("adaptation, modification and combination", "distribution"), with the modified-data notice |
| Attribution text | "Contains modified Copernicus Sentinel data [Year]" for adapted data; "Copernicus Sentinel data [Year]" for unmodified |

## Free-tier quota (D-17 question)

- **Credits per month:** 10,000 for a "Copernicus General user", given "automatically on the first of every month". The page marks this as a boost: "(¹)Boost of monthly openEO Credits to 10,000". The Quotas table footnote 15 says "Temporary Boost of monthly openEO Credits to 10 000". The page does not say when the boost ends, so the base amount after the boost is unknown.
- **Higher tiers:** "Collaborative Ground Segment users or Copernicus Service users ... receive a total of 20,000 credits per month". Extra credits can be bought through CREODIAS.
- **Concurrency:** "Synchronous requests are limited to 2 concurrent requests" and "Batch jobs are limited to 2 concurrent jobs". Quotas table: 12 requests per minute for execution requests (footnote 13: 1 request per 5 seconds).
- **Job limits:** the pages give no maximum job size, area or duration. "Size of retrieved data" and job-resource increases are covered on separate pages that I did not read.
- **How credits are counted:** by CPU (cores per second), memory (GB per second), storage (GB per day), data access to specific layers (for example Sentinel Hub or commercial), and third-party "added value" services. Fixed costs: "synchronous requests, which currently have a fixed cost of 7 credits per request" and "Startup & storage cost of batch jobs is currently two credits". Conversion factors "[are] subject to change, as [they are] determined by the backend".
- **Refunds:** failed jobs can be refunded "for all types of credits except for the free tier credits, which are not refundable".

## Credit estimates

- **(a) Summer NDVI, June to August, one year, county envelope, 20 m:** no estimate. The credit page gives no formula and no per-area or per-pixel rate, and says cost "is not trivial to determine without running the job".
- **(b) Sentinel-1 GRD sigma0 VV, two dates, envelope, 10 m:** no estimate, same reason.
- The only worked figure is 8.2 credits for a Sentinel-2 NDWI batch job over 10 hectares (3.9 memory + 2.3 CPU + 2 fixed). That is one data point at a different area, process and time range, and I do not extrapolate it.
- The page's own method: run a small area first (10 ha), then 50 ha, up to "100x100 km", and extrapolate. It says "The relative cost most likely decreases for increasing job sizes". A person with an account must do this test run. The Pechea script runs one year in "5-15 minutes" per its docstring, but no credit use was recorded in the repo.

## What it would add to Land Check

- A commercial-safe place to process Sentinel-1 and Sentinel-2 for the whole county (replacing the Earth Engine runs behind D-17, `pechea-s1-flood` v1).
- Layer kind: grid layer on `galati-utm35n-200m-v1` (NDVI classes, measurement), or flood extent (detection), as for Pechea.
- Must NOT be read as a risk level. Credit cost and job limits are unknown, so a county run may need several months of free credits or a paid pack.

## Licence quotes

> "The access and use of Copernicus Sentinel data ... is available on a free, full and open basis through the Copernicus Data Space Ecosystem and shall be governed by the Legal Notice on the use of Copernicus Sentinel Data and Service" (https://dataspace.copernicus.eu/node/10)

> "EU law grants free access to Copernicus Sentinel Data and Service Information for the purpose of the following use in so far as it is lawful: (a) reproduction; (b) distribution; (c) communication to the public; (d) adaptation, modification and combination with other data and information; (e) any combination of points (a) to (d)." (Legal notice, https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice)

> "Where the Copernicus Sentinel Data and Service Information have been adapted or modified, the user shall provide the following notice: 'Contains modified Copernicus Sentinel data [Year]'" (same notice)

> "Any other contents of the Copernicus Data Space Ecosystem portal are intended for non-commercial use." (https://dataspace.copernicus.eu/node/10). This applies to portal contents other than Sentinel data. Whether it could reach openEO job outputs is not stated anywhere I read.

> "no legal entity, organization, or individual should bypass data limitations ... by creating multiple user accounts" (openEO Federation T&C, section 7). Do not open several accounts to get more credits.

## Unknowns

- Credit cost of (a) and (b). Only a test run by a person with an account can give it.
- Whether the 10,000 credits stay after the "temporary boost", and what the base amount is. Ask CDSE support: https://helpcenter.dataspace.copernicus.eu/hc/en-gb/requests/new
- Written confirmation that openEO job outputs follow the Sentinel Legal Notice (the T&C pages are silent). Same support form.
- Job size limits for a county-wide job (not read).

## Evidence

- https://documentation.dataspace.copernicus.eu/APIs/openEO/credit_usage.html: free tier, credit factors, 8.2 credit example, estimation advice, refund rule (read 2026-12-24).
- https://documentation.dataspace.copernicus.eu/APIs/openEO/openEO.html: "Free tier limitations", 2 concurrent requests and 2 concurrent batch jobs (read 2026-12-24).
- https://documentation.dataspace.copernicus.eu/Quotas.html: table, "Credits per month 10 000", footnotes 11, 13, 15 (read 2026-12-24).
- https://dataspace.copernicus.eu/node/10 and https://dataspace.copernicus.eu/node/1240: general and openEO federation terms (read 2026-12-24).
- https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice: legal notice PDF (read 2026-12-24).
- `docs/landuse/export_ndvi_cdse.py`, `docs/landuse/README.md`: existing Pechea NDVI script, 20 m, EPSG:32635; PRD D-17.
