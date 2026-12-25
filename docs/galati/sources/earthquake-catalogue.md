# Earthquake catalogues for Galați and 150 km around it

| Field | Value |
|---|---|
| Card id | `earthquake-catalogue` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable-with-conditions` |
| Provider | INFP (ROMPLUS), EMSC, ISC, USGS (ComCat) |
| Product and version | See table below |
| Covers Galați County | yes for all four (area queries returned events around the county). Search centre used: 27.725 E, 45.775 N (centre of the envelope), radius 150 km |
| Access | Table below. All open, no login |
| Format and CRS | CSV, GeoJSON, QuakeML or text. Epicentres in WGS84 lon/lat |
| Resolution or scale | Point events. Locations are epicentres with uncertainties |
| Time | Varies, see table |
| Size for the county | See table |
| Licence | See table |
| Commercial-facing use | ROMPLUS: allowed (CC BY 4.0). USGS: allowed (public domain for USGS-authored data). EMSC: allowed per the FDSN service page (CC BY 4.0). ISC: unclear |
| Derived data in a public repo | Same as above |
| Attribution text | See table |

## The four catalogues

| Catalogue | Period seen | Events in 150 km (this check) | Licence | How to get them |
|---|---|---|---|---|
| INFP ROMPLUS (Mendeley Data, DOI 10.17632/tdfb4fgghy.2, published 2022-11-17) | 984 to 2022 | 16,941 rows (all magnitudes, Mw column), of which 941 with Mw >= 4. Counted by great-circle distance from the CSV | CC BY 4.0: "You can share, copy and modify this dataset so long as you give appropriate credit, provide a link to the CC BY license, and indicate if changes were made" | Download `romplus_984-311102022.csv` (3,537,920 bytes) from `https://data.mendeley.com/public-files/datasets/tdfb4fgghy/files/083adfc2-a4b6-44d2-b4e9-23a80393a5e3/file_downloaded`. Filter locally by distance. Newer events: INFP web page `https://www.infp.ro/romplus/index.php` (not used). Stated magnitude scale: single Mw |
| EMSC (FDSN event web service) | 1998 to now in this query | 3,003 events with M >= 3 | The service page says data are "distributed under the Creative Commons Attribution 4.0 International (CC BY 4.0) license". The linked terms page was not readable | `https://www.seismicportal.eu/fdsnws/event/1/query?format=json&lat=45.775&lon=27.725&maxradius=1.35&start=1900-01-01&minmag=3&limit=20000` (maxradius in degrees, 1.35 deg is about 150 km). Max 20000 events per request. Response was 1,616,842 bytes. The count is a fixed query result from 2026-12-24 |
| ISC Bulletin (FDSN event service) | 1900s to recent, depends on query | Not counted in full. A test query for 2000 to 2005, M >= 3, returned events from contributor BUC | No licence found. Only: "Data retrieved from the ISC Bulletin should always be cited. This includes use by academic or commercial organisations, as well as by individuals." The related ISC-CEL list is restricted to sponsors and may not be redistributed | `https://www.isc.ac.uk/fdsnws/event/1/query?format=text&latitude=45.775&longitude=27.725&maxradius=1.35&minmagnitude=3&starttime=2000-01-01&endtime=2005-12-31` (pipe-separated text). Citation: "International Seismological Centre (2026), On-line Bulletin, https://doi.org/10.31905/D808B830" |
| USGS ComCat (FDSN event service) | 1900 to now | 650 events with M >= 3 | "USGS-authored or produced data and information are considered to be in the U.S. Public Domain." Not all content is USGS-authored, and ComCat also carries contributed records (some events are from `iscgemsup`, the ISC-GEM supplement) whose terms were not checked | `https://earthquake.usgs.gov/fdsnws/event/1/query?format=csv&latitude=45.775&longitude=27.725&maxradiuskm=150&starttime=1900-01-01&minmagnitude=3&orderby=time`. Credit: "U.S. Geological Survey" |

The USGS test query used centre 45.78 N, 27.7 E. The counts above are from the queries run on 2026-12-24 and are not exact for the final centre and radius.

## What it would add to Land Check

- Hazard type: seismic context, the history of earthquakes. Not a hazard score.
- Layer kind: a source point layer, or counts per grid cell on `galati-utm35n-200m-v1`. A detection layer would be misleading, because the catalogue is complete only above a magnitude that varies with time. A cell with no events is not "no earthquakes".
- `measurement` could be the maximum magnitude or event count in a cell, `unit` a new string (for example `Mw`). `classification` null.
- Must NOT be read as: a hazard estimate, a recurrence probability, or "safe" where no event is listed. The large events near Galați are deep (about 130 km), from the Vrancea source: USGS lists a 5.3 mww event at 126.7 km depth on 2026-11-18. Catalogues differ in magnitude scale (ROMPLUS uses Mw only, others use mixed types) and must not be merged without a documented method and duplicate removal.

## Licence quotes

> "You can share, copy and modify this dataset so long as you give appropriate credit, provide a link to the CC BY license, and indicate if changes were made, but you may not do so in a way that suggests the rights holder has endorsed you or your use of the dataset." (Mendeley Data licence description, ROMPLUS record)

> "distributed under the Creative Commons Attribution 4.0 International (CC BY 4.0) license" (EMSC, `https://www.seismicportal.eu/fdsn-wsevent.html`, as extracted by the fetch tool)

> "Data retrieved from the ISC Bulletin should always be cited. This includes use by academic or commercial organisations, as well as by individuals." (`https://www.isc.ac.uk/iscbulletin/citing.php`)

> "USGS-authored or produced data and information are considered to be in the U.S. Public Domain." (`https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits`, as extracted by the fetch tool)

## Unknowns

- ISC Bulletin licence for redistribution: not found. Ask the ISC (see https://isc.ac.uk contact page) before publishing ISC rows in the public repository.
- EMSC terms-of-use page was not readable (the guessed addresses returned 404). The CC BY 4.0 statement comes from the FDSN service page only. Confirm with EMSC that it covers the catalogue content for commercial reuse.
- Whether USGS ComCat records contributed by other networks carry their own terms.
- Whether ROMPLUS 2023 to 2026 events can be downloaded from the INFP page (that page was not opened).
- Catalogue completeness magnitude for the area (not assessed).
- Which events are duplicates across the four catalogues.
- The EMSC and USGS counts depend on the exact centre and radius, which were approximations.

## Evidence

- https://data.mendeley.com/public-api/datasets/tdfb4fgghy: title, DOI, licence CC BY 4.0, two files (read 2026-12-24). CSV downloaded to `landcheck-data/scout/earthquake-catalogue/romplus.csv`.
- EMSC and USGS queries above: downloaded to `landcheck-data/scout/earthquake-catalogue/emsc.json` and `usgs.csv`.
- https://www.isc.ac.uk/fdsnws/event/1/query (test query returned text events).
- https://www.isc.ac.uk/iscbulletin/citing.php, https://cel.isc.ac.uk/conditions.
- https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits.
- https://www.seismicportal.eu/fdsn-wsevent.html.
