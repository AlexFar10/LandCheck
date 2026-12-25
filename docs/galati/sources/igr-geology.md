# Geological maps of Romania (IGR) and EGDI / OneGeology services

| Field | Value |
|---|---|
| Card id | `igr-geology` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `needs-permission` |
| Provider | Geological Institute of Romania (IGR); metadata in EGDI (Czech Geological Survey for EuroGeoSurveys) |
| Product and version | Geological map of Romania at 1:1,000,000 (OneGeology-Europe, 2013 service), 1:200,000 (`GEO_200k_RO`, vectorised from paper sheets of 1960-1969) and 1:50,000 |
| Covers Galați County | yes for the 1:1M and 1:200k records (bounding box 20.271, 43.603, 29.693, 48.226 covers the county envelope). 1:50,000: IGR lists the map but the Galați sheets are not confirmed |
| Access | 1:1M: ArcGIS Server WMS, address in the EGDI record `https://metadata.europe-geology.eu/record/basic/528ca638-8a78-4205-8949-01c00a01080d` (the listed `harti.igr.ro` host did not answer on 2026-12-24). 1:200k and 1:50k: no open service found; IGR download service `https://geoportal.igr.ro/downloadservice` says "the application for a license type is required", sent to office@igr.ro. Login: none, but a signed licence |
| Format and CRS | 1:200k: ESRI geodatabase. 1:1M: WMS. CRS not confirmed |
| Resolution or scale | 1:1,000,000; 1:200,000; 1:50,000 |
| Time | 1:200k: sheets 1960-1969 (EGDI record dated 1969). 1:1M: 2013 service |
| Size for the county | not measured |
| Licence | IGR download page: licence types "free, academic, and commercial"; a licence is signed and an amount paid "according to IGR tariffs" (no figures given). The 1:1M WMS record carries a non-commercial clause (below) |
| Commercial-facing use | 1:1M: not allowed. 1:200k: "Charges applied: yes, agreement needed". 1:50k: needs a commercial licence |
| Derived data in a public repo | not allowed or unclear: no open terms for any scale |
| Attribution text | none given |

## What it would add to Land Check

- Context: lithology and superficial deposits (loess, alluvium) that drive slope instability and settlement in Galați. It is not a hazard.
- Layer kind: the source's own polygons as published; lithology classes as `classification`, no measurement.
- It must NOT be read as a hazard or as detailed local geology: IGR says the 1:200k map is "mainly for scientific and educational purposes".

## Licence quotes

> "The 1:1M geological map data is available for free download for your personal, teaching, research or non-commercial use. Your use of any information provided by the Geological Survey of Romania (IGR) is at your own risk." (BGS-hosted record of the IGR service, `https://hosted-metadata.bgs.ac.uk/geonetwork/srv/api/records/2a6d514414cc937fd8acea4b50aafd1dca0b44af`)
> 1:200k, EGDI record `https://metadata.europe-geology.eu/record/basic/52925264-7aa8-4ac1-94fe-01c00a01080d`: "This map has been produced at the regional scale, mainly for scientific and educational purposes, and cannot be used when very detailed geological information is needed. ... Charges applied: yes, agreement needed".
> 1:1M WMS record: "Charges applied: no. Other conditions: yes" (conditions not stated).

## Unknowns

- Price and terms of the commercial licence, and whether derived layers may be published. Ask IGR (office@igr.ro).
- Whether the 1:50k sheets covering Galați County are digitised.
- Whether the EGDI/OneGeology WMS for 1:1M is up (host did not answer).

## Evidence

- EGDI records above: scope, bounding box, constraints (read 2026-12-24).
- `https://geoportal.igr.ro` and `/downloadservice`: product list, licence types, application route, no WMS/WFS named (read 2026-12-24).
