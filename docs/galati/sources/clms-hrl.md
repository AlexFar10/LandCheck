# CLMS High Resolution Layers (imperviousness, tree cover density, water and wetness)

| Field | Value |
|---|---|
| Card id | `clms-hrl` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `not-verified` (the product pages could not be read; the EEA record says download needs authentication, which conflicts with open access and needs a person to check) |
| Provider | European Environment Agency, Copernicus Land Monitoring Service (CLMS) |
| Product and version | Imperviousness Density 2018 (raster 10 m and 100 m, 3-yearly). Imperviousness Classified Change 2015-2018 (raster 20 m). Imperviousness 2021 or newer: not found in the search. Water and Wetness 2018 (raster 100 m; permanent and temporary water, wetness classes, Water and Wetness Probability Index). Tree Cover Density 2018: not found; the search returned TCD 2015 only (published March 2018, 100 m) |
| Covers Galați County | Europe-wide products (imperviousness: Europe; water and wetness: EEA38 plus UK). Coverage of the county is not measured. Evidence: product descriptions only (EEA catalogue records, search summary) |
| Access | land.copernicus.eu product pages: https://land.copernicus.eu/api/en/products/high-resolution-layer-imperviousness/imperviousness-density-2018 : HTTP 403 to the scout's fetch. The EEA catalogue record for the imperviousness 2018 product states the download "requires authentication". Water and wetness: data.marine.copernicus.eu lists EXT_CLMS_HRL-WATER-AND-WETNESS (not checked). Login needed: unconfirmed; the EEA record suggests yes for at least the imperviousness download |
| Format and CRS | Raster GeoTIFF, ETRS89-LAEA (EPSG:3035), presumed from CLMS HRL convention (not confirmed on the pages read) |
| Resolution or scale | Imperviousness 10 m and 100 m; classified change 20 m; water and wetness 100 m; TCD 2015 100 m |
| Time | Imperviousness 2018 (reference 2018), classified change 2015-2018. Water and wetness 2018. TCD 2018 not found. Update cycle: the HRL series is three-yearly (CLMS convention, not re-read) |
| Size for the county | Not measured. No HEAD request was possible (download URLs not visible; product pages 403/404) |
| Licence | Copernicus data policy (CLMS). Same wording as CORINE: free and open access on conditions (credit, statement of changes) |
| Commercial-facing use | allowed with credit, per the CLMS data policy wording. Not checked against the HRL product page |
| Derived data in a public repo | allowed with credit and statement of changes, per the CLMS policy. Not confirmed for redistribution of derived files |
| Attribution text | As for CLMS: "This publication has been prepared using European Union's Copernicus Land Monitoring Service information;" and "Generated using European Union's Copernicus Land Monitoring Service information;" |

## What it would add to Land Check

- Imperviousness: the share of sealed surface per cell, which is a direct flood and runoff context and a better urban-density measure than CLC.
- Water and wetness: wet or permanent water and wetness per cell, useful for the wetland reading and as a check on the S1 flood mask.
- TCD: tree cover per cell, for vegetation context (not yet found for 2018).
- Layer kind: grid layer on `galati-utm35n-200m-v1` (measurement, share %), not a detection layer.
- `classification`: null (or the HRL class name verbatim for water and wetness). `measurement`: imperviousness % or TCD %. `unit`: `%`.
- Must NOT be read as: a flood result, a property-level fact, or a legal zoning. Imperviousness is a 2018 snapshot.

## Licence quotes

> "full, open and free access ... on the conditions that" (CLMS data policy, https://land.copernicus.eu/en/data-policy, read 2026-12-24)

## Unknowns

- Whether the imperviousness 2018 and water-and-wetness downloads need EU Login. The EEA record (search summary) says "requires authentication". Check in a browser.
- Tree Cover Density 2018: no product page found. Check the land.copernicus.eu HRL catalogue directly.
- Imperviousness 2021 and newer (IMD 2021): not located.
- Resolution, format and download URLs were not read from the product pages (403 and 404 from the scout host).

## Evidence

- https://land.copernicus.eu/api/en/products/high-resolution-layer-imperviousness/imperviousness-density-2018: HTTP 403 (read 2026-12-24)
- https://land.copernicus.eu/en/products/high-resolution-layers (and /imperviousness, /tree-cover-density, /water-and-wetness): HTTP 404 (read 2026-12-24)
- Search result summary for the EEA catalogue record for imperviousness 2018 (not fetched directly; snippet only)
