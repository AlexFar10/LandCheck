# HANZE v2.1 historical flood impacts in Europe, 1870-2020

| Field | Value |
|---|---|
| Card id | `hanze-v2` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable-with-conditions` |
| Provider | Dominik Paprotny (Potsdam Institute for Climate Impact Research, PIK), with Terefenko and Śledziowski for the ESSD paper |
| Product and version | HANZE database of historical flood impacts in Europe, 1870-2020, version 2.1.1 (Zenodo, published 2023-10-05). Paper: Earth System Science Data 16, 5145 (2024) |
| Covers Galați County | yes, as an event table. Region code RO224 (Galați) is in the region list (`S3_regions_codes_and_names_v2021.csv`: `RO224,Galaţi`). 9 of the 2,521 events list RO224 (see below). Footprints are whole NUTS 3 units, not flood extents |
| Access | Zenodo record https://doi.org/10.5281/zenodo.8410025 (https://zenodo.org/records/8410025). No login. Files used: `HANZE_events.csv` (476,080 bytes), `HANZE_references.csv` (175,791 bytes). Also `HANZE_floods_regions_2021.zip` (9,799,938 bytes, event table joined to NUTS 3 polygons). Online viewer: https://naturalhazards.eu |
| Format and CRS | CSV (UTF-8, comma). Region polygons in a zip (not opened) |
| Resolution or scale | One row per event; "affected regions" are NUTS 3 codes (v2010 and v2021 lists) |
| Time | 1870 to 2020 (latest Romanian end date in the table: 2020-06-26). Nothing after 2020 |
| Size for the county | Measured: whole table 476 KB. RO224 subset: 9 rows |
| Licence | Creative Commons Attribution 4.0 International (Zenodo licence field `cc-by-4.0`), https://creativecommons.org/licenses/by/4.0/ |
| Commercial-facing use | allowed (CC BY 4.0, attribution). Upstream caveat in Unknowns |
| Derived data in a public repo | allowed with credit (CC BY 4.0 allows redistribution and adaptation). Upstream caveat in Unknowns |
| Attribution text | Zenodo asks for a citation of the record. Suggested: Paprotny, D. (2023). HANZE database of historical flood impacts in Europe, 1870-2020 (v2.1.1) [Data set]. Zenodo. https://doi.org/10.5281/zenodo.8410025. Also the paper: Paprotny, D., Terefenko, P., Śledziowski, J. (2024), Earth Syst. Sci. Data 16, 5145. The exact wording the author wants is not stated beyond "Creative Commons Attribution" |

## What it would add to Land Check

- Hazard: flood history (event records), context only.
- Layer kind: not a map layer. It has no flood extent. At most a county-level "recorded events" list (dates, rivers, fatalities, people affected) shown beside the Sentinel-1 and CEMS layers, or a source for the event list that picks which Sentinel-1 dates to map. In LAYER_FORMAT terms it is neither detection nor measurement of a place.
- A record would show: start and end date, flood source (river names), fatalities, persons affected, cause, references. No `classification` or grid cells.
- Must NOT be read as: a flood extent in the county. A row that lists RO224 means the event touched the county somewhere. Rows list up to 22 NUTS 3 units. "No row" does not mean no flood: HANZE keeps only events with at least one impact figure.

## RO224 events in the table (read from `HANZE_events.csv`)

| ID | Dates | Units listed | Flood source | Fatalities | Persons affected | Notes |
|---|---|---|---|---|---|---|
| 1122 | 1970-05-10 to 1970-06-15 | 22 | Mureş, Tisza, Someş, Siret | 71 | 342,000 | |
| 1132 | 1999-06-09 to 1999-06-25 | 10 | Comisoaia, Lohan, Crasna | 7 | 6,220 | |
| 1139 | 2002-07-19 to 2002-08-03 | 10 | Danube | 8 | 15,000 | |
| 1148 | 2005-07-09 to 2005-07-28 | 8 | Olt, Siret | 23 | 58,700 | |
| 1155 | 2006-06-19 to 2006-06-26 | 6 | Ilişua | 15 | 6,260 | |
| 1160 | 2007-09-05 to 2007-09-11 | 4 | Bârlad, Tutova | 9 | 4,116 | |
| 1162 | 2010-06-21 to 2010-07-12 | 11 | Danube, Prut, Siret | 24 | 36,000 | |
| 1163 | 2013-09-12 to 2013-09-16 | 3 | (blank) | 9 | 6,901 | |
| 1168 | 2016-10-11 to 2016-10-16 | 1 (RO224 only) | Geru, Suhu | 1 | 500 | Cause: heavy rainfall. References: CRED (2023); Brakenridge (2022); FloodList (2022) |

Only ID 1168 falls in the Land Check window (after October 2014). The September 2024 event is not in HANZE (it ends in 2020).

## Licence quotes

> "Creative Commons Attribution license allows re-distribution and re-use of a licensed work on the condition that the creator is appropriately credited." Licence: Creative Commons Attribution 4.0 International, `cc-by-4.0` (Zenodo record, https://zenodo.org/records/8410025).

## Unknowns

- Upstream rights. The event references name CRED (EM-DAT, 2023), DFO (Brakenridge 2022), FloodList and others. The CC BY 4.0 licence is the author's. Whether the CRED-sourced numbers can be republished is not stated. Ask the author (Zenodo contact via the record) before copying fatality or affected-people figures into the public repo. Copying only date, region code and river names is lower risk but still not confirmed.
- The data-description paper was not read in full. The licence of the viewer https://naturalhazards.eu was not checked.
- Whether a newer HANZE version (events after 2020) exists: not confirmed.

## Evidence

- https://zenodo.org/api/records/8410025: title, version 2.1.1, licence `cc-by-4.0`, file list and sizes (read 2026-12-24).
- `landcheck-data/scout/hanze-v2/HANZE_events.csv`: 2,521 rows; rows with RO224 in either region column counted and listed above (read 2026-12-24).
- `landcheck-data/scout/hanze-v2/S3_regions_codes_and_names_v2021.csv`: `RO224,Galaţi`.
- https://essd.copernicus.org/articles/16/5145/2024/: paper (search result abstract only, not read in full).
