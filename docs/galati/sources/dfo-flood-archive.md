# Dartmouth Flood Observatory: Global Flood Records (archive of large flood events)

| Field | Value |
|---|---|
| Card id | `dfo-flood-archive` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable-with-conditions` |
| Provider | DFO, Flood Observatory, University of Colorado Boulder (G. R. Brakenridge, A. Kettner) |
| Product and version | "Global Flood Records" v0.9.0 (events January 1985 to December 2023), Zenodo record published 2026-03-28. Replaces the old "Global Active Archive of Large Flood Events" pages, which now return HTTP 404 |
| Covers Galați County | partly. One event polygon after October 2014 contains Galați (point 45.44 N, 28.04 E), checked on the GeoPackage: report number 4408, 2016-10-09 to 2016-10-16, "Romania,Albania", area 57,182 km2, 1 fatality, 300 displaced, cause heavy rain, source News. The polygon is country scale (tens of thousands of km2), not a flood extent. No 2024 event: the data end in December 2023 |
| Access | Records page https://floodobservatory.colorado.edu/wiki/FloodRecords (5,513 records). Zenodo https://doi.org/10.5281/zenodo.19288170 (record API https://zenodo.org/api/records/19288171). Files: `Global_Flood_Records.gpkg` (4,489,216 bytes), `Global_Flood_Records.csv` (428,865 bytes), `LICENSE.txt`, `CITATION.cff`. No login |
| Format and CRS | GeoPackage (layer `combined_floods`, EPSG:4326) and CSV |
| Resolution or scale | One polygon per event, country or multi-country scale. Fields: ReportNumber, GlideNumber, Country, Area, BeginDate, EndDate, Source, NumberOfFatalities, NumberOfDisplaced, MainCause, Severity, FloodImpactIndex |
| Time | 1985-01 to 2023-12. 1,322 polygons with end date on or after 2014-10-01 worldwide |
| Size for the county | Measured: whole GeoPackage 4.5 MB. Galați subset: 1 event after 2014-10 |
| Licence | Conflicting statements, see Licence quotes. Records page and `LICENSE.txt`: CC0 1.0. Zenodo metadata field and the GeoPackage metadata: CC BY 4.0 |
| Commercial-facing use | allowed under either licence (CC0 or CC BY 4.0) |
| Derived data in a public repo | allowed under either licence (CC BY 4.0 needs credit) |
| Attribution text | Use the stricter one. GeoPackage metadata: "Dartmouth Flood Observatory (DFO). Global Active Archive of Large Flood Events. University of Colorado Boulder. https://floodobservatory.colorado.edu/" . Records page asks for "appropriate citation of the dataset, acknowledgment of data sources" |

## What it would add to Land Check

- Hazard: flood history. At most one record for the October 2016 event: dates, "Romania", fatalities, displaced, cause.
- Layer kind: not a map layer. Do not draw its polygon as a flood extent. A "recorded event" line in the event list only.
- Must NOT be read as: a flood footprint for the county. The polygon is 57,182 km2 and covers Romania and Albania. The September 2024 event is absent.

## Licence quotes

> "The data below is released under a Creative Commons Zero (CC0) public domain dedication, ensuring unrestricted access, reuse, and redistribution. Users of the data are strongly encouraged to follow community norms for scientific data use, including appropriate citation of the dataset, acknowledgment of data sources, and responsible application of the data in decision-making contexts." (https://floodobservatory.colorado.edu/wiki/FloodRecords)

> `LICENSE.txt` in the Zenodo record: "CC0 1.0 Universal"; `CITATION.cff`: "license: CC-0".

> Zenodo metadata: license `cc-by-4.0`. GeoPackage metadata: "License: Creative Commons Attribution 4.0 International (CC BY 4.0)".

Old terms (older pages, now 404, only seen in a search summary, not read by me): archive "without charge for scholarly research and education", GIS files "subject to copyright". Treat as superseded but not confirmed.

## Unknowns

- Which of CC0 and CC BY 4.0 is current. Both allow our use, so credit DFO and move on. Ask the contact on the DFO main page if a clean statement is wanted.
- Whether DFO adds 2024 events (the Zenodo record is v0.9.0, "January 1985 - December 2023").
- Source rights of the underlying news-derived facts: not stated.

## Evidence

- https://floodobservatory.colorado.edu/wiki/FloodRecords: CC0 statement, 5,513 records, v0.9.0 link (read 2026-12-24).
- https://zenodo.org/api/records/19288171 and `landcheck-data/scout/dfo-flood-archive/LICENSE.txt`, `CITATION.cff`: file list, CC0 text, license mismatch with Zenodo field.
- `landcheck-data/scout/dfo-flood-archive/Global_Flood_Records.gpkg`: ogrinfo with a spatial filter on the Galați envelope and a point-in-polygon test at 45.44 N, 28.04 E gave one event after 2014-10-01 (ReportNumber 4408).
- `landcheck-data/scout/dfo-flood-archive/Global_Flood_Records.csv`: Romanian rows 2014-2021 (e.g. 2016-10-09/16, 2015-10-12/13, 2018, 2019, 2021) are country-level; only 4408 intersects Galați.
- https://floodobservatory.colorado.edu/Archives/index.html and /FAQ.html: HTTP 404 (old archive pages gone).
