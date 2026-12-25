# OpenStreetMap, Geofabrik Romania extract

| Field | Value |
|---|---|
| Card id | `osm-geofabrik-romania` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `usable-with-conditions` |
| Provider | Geofabrik GmbH (extract). Data from OpenStreetMap contributors, licensed by the OpenStreetMap Foundation (OSMF) |
| Product and version | Romania extract `romania-latest.osm.pbf`, rolling "latest" file |
| Covers Galați County | yes. The extract is the whole of Romania, so it contains the county. Evidence: the Geofabrik country page lists the Romania extract (https://download.geofabrik.de/europe/romania/index.html). Not a county clip |
| Access | HTTP download, no login: https://download.geofabrik.de/europe/romania-latest.osm.pbf (MD5: https://download.geofabrik.de/europe/romania-latest.osm.pbf.md5). Country page: https://download.geofabrik.de/europe/romania.html. Other formats on the same page: `romania-latest-free.shp.zip` (676 MB) and `romania-latest-free.gpkg.zip` (695 MB) |
| Format and CRS | OSM PBF (protobuf). OSM data is WGS84 (EPSG:4326). Needs an OSM reader (for example osmium or ogr2ogr with the OSM driver) |
| Resolution or scale | Vector features at the scale of the mapping. Not a single fixed scale |
| Time | Snapshot. HEAD on 2026-12-24 gave `Last-Modified: Thu, 24 Dec 2026 00:20:15 GMT`. The country page says the file "contains all OSM data up to 17 hours ago" at the time of the check. The update cycle was not stated on the page read |
| Size for the county | Measured with HEAD for the whole country: 336,403,881 bytes (about 321 MB). The county share was not measured. Not downloaded (over the 20 MB scout limit) |
| Licence | Open Database License (ODbL) 1.0 for the data: https://opendatacommons.org/licenses/odbl/1-0/ . OSM documentation: CC BY-SA 2.0 (https://www.openstreetmap.org/copyright) |
| Commercial-facing use | allowed. Quote (OSM copyright page): "You are free to copy, distribute, transmit and adapt our data, as long as you credit OpenStreetMap and its contributors." No non-commercial term appears in the ODbL 1.0 text read |
| Derived data in a public repo | allowed with conditions. A derived database that is publicly used must stay under ODbL (share-alike). Quote (ODbL 1.0, section 4.4 a): "Any Derivative Database that You Publicly Use must be only under the terms of: i. This License; ii. A later version of this License similar in spirit to this License; or iii. A compatible license." A committed GeoJSON of extracted features is a Derivative Database. A rendered image or map output is a Produced Work and needs attribution, not share-alike |
| Attribution text | Notice: "© OpenStreetMap contributors", with a statement that the data is available under the Open Database License, and a link to https://www.openstreetmap.org/copyright (the OSM copyright page asks for both: "Provide credit to OpenStreetMap by displaying our attribution notice. Make clear that the data is available under the Open Database License."). Exact wording to be taken from the OSMF attribution guidelines before publishing |

## What it would add to Land Check

- Context layers only: roads, rivers and water bodies, land use, and building points or polygons where no other footprint source is used. Possibly the basis for a hazard proximity context (for example distance to a river or road).
- Layer kind: source features kept as published, or a grid layer on `galati-utm35n-200m-v1` (for example road length or building count per cell). Both are measurements of mapped features, not of hazards.
- `classification` would be null. `measurement` and `unit` would be a count or length (`m`, `ha`), with the OSM snapshot date as `observation_date`.
- What it must NOT be read as: "no mapped feature" is not "no hazard" and not "safe". OSM completeness varies by area. Do not present OSM absence as `not_observed`.

## Licence quotes

> "You are free to copy, distribute, transmit and adapt our data, as long as you credit OpenStreetMap and its contributors." (https://www.openstreetmap.org/copyright, first sentence of the summary. The read was cut before the rest of the summary; re-check the full text before quoting more.)

> "Any Derivative Database that You Publicly Use must be only under the terms of: i. This License; ii. A later version of this License similar in spirit to this License; or iii. A compatible license." (ODbL 1.0 section 4.4 a, https://opendatacommons.org/licenses/odbl/1-0/)

> "Attribution must be presented to anyone who uses, views, accesses, interacts with, or is otherwise exposed to the map or produced work." (OSMF Attribution Guidelines, https://osmfoundation.org/wiki/Licence/Attribution_Guidelines)

> "Attribution is only necessary when a Produced Work is used Publicly (as defined by the ODbL). This guideline does not concern internal uses." (same page)

## Unknowns

- Whether the public repository's committed files count as a Derivative Database (substantial extraction) or as a Produced Work. The team's lawyer or the OSMF licence working group decides this. The OSMF Produced Work guideline (https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) gives the general rule.
- The exact update frequency of the Geofabrik extract (only the timestamps were read).
- OSMF licence page body (https://osmfoundation.org/wiki/Licence) returned only the wiki footer in this check. The ODbL text and the attribution guidelines were read from their own pages.

## Evidence

- https://download.geofabrik.de/europe/romania-latest.osm.pbf: HEAD 200, 336,403,881 bytes, Last-Modified 2026-12-24 00:20:15 GMT (read 2026-12-24).
- https://download.geofabrik.de/europe/romania/index.html: lists the PBF (321 MB), shp.zip (676 MB), gpkg.zip (695 MB) (read 2026-12-24).
- https://www.openstreetmap.org/copyright: ODbL summary and attribution (read 2026-12-24).
- https://opendatacommons.org/licenses/odbl/1-0/: section 4.4 Share alike (read 2026-12-24).
- https://osmfoundation.org/wiki/Licence/Attribution_Guidelines: produced-work and database guidelines (read 2026-12-24).
