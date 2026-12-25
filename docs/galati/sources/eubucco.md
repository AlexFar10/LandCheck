# EUBUCCO (European Building Stock Characteristics)

| Field | Value |
|---|---|
| Card id | `eubucco` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `not-verified` |
| Provider | EUBUCCO project (AI4UP group, eubucco.com). Zenodo record 7225259 |
| Product and version | EUBUCCO v0.1 (beta, 2022-10-20). The download page lists only the `v0.1` version option |
| Covers Galați County | not confirmed. Romania is among the 27 EU countries and Switzerland covered (Zenodo description). The Romanian file and its county extent were not identified. The eubucco.com download page is a JavaScript picker, not readable as a file list |
| Access | eubucco.com/data (per-region downloads, NUTS-based, no login seen). Zenodo: https://zenodo.org/records/7225259 (single `eubucco-v0_1.zip`, 103,259,192,974 bytes, about 103 GB) and `link_to_data.txt` |
| Format and CRS | The Zenodo changelog says the format changed from `.csv` in v0.1. The current format, CRS and attributes were not checked |
| Resolution or scale | Individual building footprints, about 206 million buildings across the EU and Switzerland. Attributes: building type (45%), height (74%), construction year (24%) |
| Time | Source-dependent. v0.1 from 2022. v1.0 was planned for 2022 (not seen in this check) |
| Size for the county | not measured |
| Licence | Zenodo record licence field: `other-closed` (Zenodo metadata). Description: "The majority of the data (95+%) is licensed under Open Data Commons Open Database License 1.0 (ODbL). ... One input dataset has a share-alike requirement but which is not ODbL, namely Prague, licensed under CC-BY-SA ... One input dataset had a non-commercial use requirement, namely Abruzzo, licensed under CC-BY-NC." Each file's licence is in its file name |
| Commercial-facing use | unclear per country. The majority (ODbL) allows it. Files with CC-BY-NC (Abruzzo, Italy) do not. The Romanian file's licence is not known |
| Derived data in a public repo | unclear. ODbL share-alike applies to the majority. Any `OTHER-LICENSE` file has its own terms |
| Attribution text | Not read. The Zenodo description was read only for the licence split; the attribution wording was not located |

## What it would add to Land Check

- The same role as `ms-building-footprints`: footprints for exposure context, with height and building type where present.
- Layer kind: grid layer (measurement) on `galati-utm35n-200m-v1`. Building type and height could give a per-cell mean height or count by type.
- `classification` null. `measurement` = building count, or mean height in `m`. `observation_date` = the EUBUCCO version date (2022) or the input source date.
- What it must NOT be read as: missing type or height is not "low-rise" or "safe". Height is measured for 74% of buildings only.

## Licence quotes

> "The majority of the data (95+%) is licensed under Open Data Commons Open Database License 1.0 (ODbL). Two datasets are available on this repository under different licenses. Their license is added to their respective file names." (https://zenodo.org/records/7225259, description)

## Unknowns

- The licence of the Romanian file(s) and which Romanian source they come from (the file name carries the licence; the Romanian file name was not read).
- Whether Galați County is inside the Romanian file (a clip to the county is needed).
- Whether a newer version (v1.0 or later) exists. The v0.1 Zenodo record is the only one found.
- Whether the file names on eubucco.com are the same as in the Zenodo zip. The zip (103 GB) cannot be inspected within scout limits.
- Who can answer: the EUBUCCO authors via eubucco.com contact, or the team's data lead.

## Evidence

- https://zenodo.org/api/records/7225259: licence "other-closed", files `eubucco-v0_1.zip` (103,259,192,974 bytes), description with licence split (read 2026-12-24).
- https://eubucco.com/data/: JavaScript download picker, version `v0.1` only, no Romania entry in the static HTML (read 2026-12-24).
