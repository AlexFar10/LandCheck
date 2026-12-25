# OpenStreetMap boundaries of Județul Galați and its UATs

| Field | Value |
|---|---|
| Card id | `osm-admin-boundaries` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable-with-conditions` |
| Provider | OpenStreetMap contributors, database licensed by the OpenStreetMap Foundation |
| Product and version | County relation `2260192` (version 38, timestamp 2026-12-18). Live crowd-sourced data, no release |
| Covers Galați County | yes. Relation 2260192 has tags `admin_level=4`, `boundary=administrative`, `place=county`, `name=Galați`, `ref:nuts=RO224`, `ISO3166-2=RO-GL`, `wikidata=Q188796`. Members: 80 outer ways, 1 admin_centre node and 65 relations with role `subarea`. All 65 subareas are `admin_level=8`: 61 communes (`place:ro=comună`), 2 municipalities and 2 towns (`oraș`), the same 65 as the SIRUTA list. Municipality of Galați is relation `10487103` (`wikidata=Q170996`). Other UAT relation ids are in the member list: https://api.openstreetmap.org/api/0.6/relation/2260192.json |
| Access | Public, no login. Nominatim: `https://nominatim.openstreetmap.org/search?q=Galați County, Romania&format=jsonv2` (confirmed with the generic User-Agent; first hit relation 2260192). OSM API 0.6: `https://api.openstreetmap.org/api/0.6/relation/2260192.json`, full geometry via `/relation/2260192/full` (not downloaded). Overpass was tried once: HTTP 502 at that moment, not confirmed. Planet/Geofabrik extracts also exist (not checked) |
| Format and CRS | OSM XML/JSON, WGS84 (lon, lat). Polygon assembly from ways is needed |
| Resolution or scale | Vertex-level; the UAT relations carry `source=ANCPI 3rd order set data.gov.ro` (64) and `source=ANCPI 3rd order set form data.gov.ro` (1), so the UAT geometry is traced from the ANCPI set. The county relation has no `source` tag |
| Time | Continuous editing. Latest edit of the county relation 2026-12-18 |
| Size for the county | Not measured (geometry not downloaded) |
| Licence | Open Database Licence (ODbL) 1.0, https://opendatacommons.org/licenses/odbl/1-0/ ; documentation CC BY-SA 2.0 |
| Commercial-facing use | allowed (ODbL, with credit) |
| Derived data in a public repo | allowed only under ODbL if it is a Derivative Database. A clipped boundary stored as data is such a database, so the published file must be offered under ODbL with the OSM credit |
| Attribution text | "OpenStreetMap" plus a statement that the data is under the ODbL; accepted forms: "© OpenStreetMap contributors", "Map data from OpenStreetMap", linked to https://www.openstreetmap.org/copyright |

## What it would add to Land Check

- Context only: a county and UAT outline that is easy to fetch. The 65 subareas also give a UAT list with `wikidata` ids.
- Layer kind: polygons as published after assembly; no `classification`, `measurement` or `unit`.
- It must NOT be read as the official boundary: it is a volunteer copy and can change at any edit. Here the UAT polygons trace ANCPI's set, which is itself CC BY 4.0 and available directly (cards `ancpi-inspire-au`, `datagovro-admin-limits`). OSM adds no information over those and adds a share-alike duty.

## What the ODbL requires (produced work vs derivative database)

> OSMF Produced Work guideline: "The published result of your project is either a Produced Worked or a Derivative Database within the meaning of the ODbL. If the published result of your project is intended for the extraction of the original data, then it is a database and not a Produced Work. Otherwise it is a Produced Work. However, if you publish a produced work, the underlying database has to be published as well (or alternations to the original database as is the case of derived databases), according to section 4.6 of ODbL. We can clearly define things that are USUALLY Produced Works: .PNG, JPG, .PDF, SVG images and any raster image; a map in a physically printed work. Database dumps are usually not Produced Works" (https://osmfoundation.org/wiki/Licence/Community_Guidelines/Produced_Work_-_Guideline, status "Endorsed by the OSMF board 2014-06-06").

> ODbL 4.4: "Any Derivative Database that You Publicly Use must be only under the terms of: i. This License; ii. A later version of this License similar in spirit to this License; or iii. A compatible license." and "b. ... Extraction or Re-utilisation of the whole or a Substantial part of the Contents into a new database is a Derivative Database and must comply with Section 4.4."

> ODbL 4.6: "If You Publicly Use a Derivative Database or a Produced Work from a Derivative Database, You must also offer to recipients of the Derivative Database or Produced Work a copy in a machine readable form of: a. The entire Derivative Database; or b. A file containing all of the alterations made to the Database or the method of making the alterations..." (https://opendatacommons.org/licenses/odbl/1-0/)

> OSMF Substantial guideline: extraction of "Less than 100 Features" is regarded as not Substantial, provided "the extraction is one-off and not repeated over time for the same or a similar project"; "Note also that we regard repeated small extractions as one big extraction!" (https://osmfoundation.org/wiki/Licence/Community_Guidelines/Substantial_-_Guideline)

> OSM copyright page: "If you alter or build upon our data, you may distribute the result only under the same license." (https://www.openstreetmap.org/copyright)

> OSMF attribution guidelines: "Attribution must be to 'OpenStreetMap'." and "Attribution is only necessary when a Produced Work is used Publicly." (https://osmfoundation.org/wiki/Licence/Attribution_Guidelines)

Reading for Land Check (the scout's reading, not legal advice):

- A rendered map image with the clip applied inside the app is a Produced Work: credit is needed, and the database is not necessarily handed over by this alone.
- A committed boundary file (GeoJSON, mask polygon) in the public repository is a database made from OSM. It would be a Derivative Database, so it would have to carry ODbL terms and the credit.
- Whether a single county outline (1 feature) or 65 UATs (under 100 features, one-off) falls under the "not Substantial" guideline is the OSMF's rule of thumb. The page itself says it is a guideline and that repeated extraction adds up; a lawyer should confirm before relying on it.
- The "Collective Database Guideline" page on osmfoundation.org is empty ("There is currently no text in this page").

## Unknowns

- Legal reading of "Substantial" for a one-off 1 to 65 feature extraction: ask the team's legal adviser or the OSMF Licensing Working Group.
- Whether the UAT geometry in OSM, traced from ANCPI data, has any extra effect. Both are open (ANCPI CC BY 4.0; OSM ODbL), so no conflict was found, but the OSM relations of ANCPI traces were not checked against the 2025 ANCPI update.
- Geometry quality and any gaps were not downloaded or tested.
- Overpass endpoint was unavailable (HTTP 502).

## Evidence

- Nominatim search (`Galați County, Romania`): relation 2260192 with `ref:nuts=RO224`; `Galați, Romania`: relation 10487103, admin_level 8 (read 2026-12-24).
- OSM API relation 2260192 and a batch fetch of its 65 subarea relations: tags, `source` and member counts (read 2026-12-24).
- https://osmfoundation.org/wiki/Licence/Community_Guidelines/Produced_Work_-_Guideline, https://osmfoundation.org/wiki/Licence/Community_Guidelines/Substantial_-_Guideline, https://osmfoundation.org/wiki/Licence/Attribution_Guidelines, https://www.openstreetmap.org/copyright, https://opendatacommons.org/licenses/odbl/1-0/ (read 2026-12-24).
