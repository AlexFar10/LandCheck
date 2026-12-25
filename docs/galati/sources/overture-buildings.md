# Overture Maps, buildings theme

| Field | Value |
|---|---|
| Card id | `overture-buildings` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `not-verified` |
| Provider | Overture Maps Foundation |
| Product and version | Overture buildings theme, release `2026-12-16.0` (the release used in the Overture docs example; the S3 listing shows it as the newest of two releases, `2026-11-18.0` and `2026-12-16.0`) |
| Covers Galați County | not confirmed. The release is global, but no Romania bounding-box check was run. Files are not spatially named, so a county check needs a DuckDB bbox query (not run: no file was downloaded) |
| Access | S3, anonymous, no login: bucket `overturemaps-us-west-2`, prefix `release/2026-12-16.0/theme=buildings/type=building/` (GeoParquet, `part-*.zstd.parquet`). Example in docs: `s3://overturemaps-us-west-2/release/<release>/theme=...`. Azure: not confirmed. The Azure blob endpoint did not answer in this check (HTTP 000). Listing: https://overturemaps-us-west-2.s3.amazonaws.com/?list-type=2&prefix=release/2026-12-16.0/theme%3Dbuildings/type%3Dbuilding/ |
| Format and CRS | GeoParquet (zstd). Geometry WGS84 (as documented on https://docs.overturemaps.org/getting-data/) |
| Resolution or scale | Building footprints, with source-dependent positional accuracy. Not stated per file |
| Time | Release versioned by date. The docs example uses `2026-12-16.0`. Update cycle not confirmed from the pages read (the docs page was last modified 2026-12-23) |
| Size for the county | Not measured for the county. Whole theme as listed: 512 objects, 277.72 GB (S3 listing, `IsTruncated=false`, read 2026-12-24) |
| Licence | Per the attribution page (https://docs.overturemaps.org/attribution/, Buildings section): "License for theme: ODbL © OpenStreetMap contributors. Available under the Open Database License." Other sources named in the same section: "Global ML Building Footprints. Licensed by Microsoft under the Open Database License." and "Google Open Buildings. Available under CC BY 4.0." and "USGS 3D Elevation Program..." |
| Commercial-facing use | Not decided here. ODbL (OSM part) allows commercial use with attribution. Google Open Buildings: CC BY 4.0. The Microsoft statement in the Overture text conflicts with the repository (see `ms-building-footprints`) |
| Derived data in a public repo | ODbL share-alike applies to a publicly used derived database that includes the OSM-derived content (ODbL section 4.4). Quote: see the ODbL text in `osm-geofabrik-romania`. Google CC BY 4.0 needs attribution |
| Attribution text | Per the Overture attribution page, "ODbL © OpenStreetMap contributors. Available under the Open Database License." and the per-source credits for Microsoft and Google (verbatim in the page). Copy from the page for the release used |

## What it would add to Land Check

- Building footprints as exposure context. Same use as `ms-building-footprints` (count and area per grid cell). It would duplicate Microsoft, so it is only useful as a second source or for cross-checking.
- Layer kind: grid layer on `galati-utm35n-200m-v1` (measurement).
- `classification` null. `measurement` count or area, `observation_date` = release date.
- What it must NOT be read as: a missing building is not "no exposure".

## Licence quotes

> "License for theme: ODbL © OpenStreetMap contributors. Available under the Open Database License." (https://docs.overturemaps.org/attribution/, Buildings section)

## Unknowns

- Romania coverage at the file level. A DuckDB query with a bbox filter on the county would confirm it (needs a download of the relevant parquet parts; these are about 500 MB each, far over the 20 MB scout limit, so a remote query is needed).
- Azure access details and whether Azure mirrors the same release.
- Which Microsoft licence applies to the buildings inside Overture (see `ms-building-footprints`).
- Whether Overture's ODbL statement applies to all buildings or only the OSM-derived part.

## Evidence

- https://docs.overturemaps.org/attribution/: Buildings licence list (read 2026-12-24).
- https://docs.overturemaps.org/getting-data/: S3 GeoParquet access and DuckDB example (read 2026-12-24).
- https://overturemaps-us-west-2.s3.amazonaws.com/?list-type=2&prefix=release/2026-12-16.0/theme%3Dbuildings/type%3Dbuilding/&max-keys=1000: 512 objects, total 277.72 GB, not truncated (read 2026-12-24).
