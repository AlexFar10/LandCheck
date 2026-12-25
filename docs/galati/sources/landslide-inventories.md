# Landslide inventories (NASA Global Landslide Catalog and Covurlui/Galați inventories)

| Field | Value |
|---|---|
| Card id | `landslide-inventories` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `not-verified` |
| Provider | NASA GSFC (COOLR, includes the Global Landslide Catalog); researchers of the Moldavian Plateau (Niculiță and others); RO-RISK project (Bălteanu et al.) |
| Product and version | NASA GLC / COOLR (report-based and event-based layers). Moldavian Plateau regional inventory (book chapter doi 10.1007/978-3-319-32589-7_12). RO-RISK sample susceptibility raster (Mendeley doi 10.17632/43w5b8sng7.1) |
| Covers Galați County | NASA: not confirmed. Romanian or Galați records were not counted (the data.gov CSV link and the NASA map service address both returned 404). Moldavian Plateau: the inventory covers the plateau (24,263 polygons, 24,803 km2 per a search excerpt) but no data download was found. Mendeley raster: the page names the Moldavian Plateau and does not mention Galați or Covurlui |
| Access | NASA: the viewer linked from `https://gpm.nasa.gov/applications/landslides/coolr`; the data.gov export `Global_Landslide_Catalog_Export_rows.csv` (a 2016 snapshot) returned 404. Mendeley: `https://data.mendeley.com/datasets/43w5b8sng7`, no file list shown |
| Format and CRS | NASA: points, CSV/shapefile/geodatabase per a search excerpt. Mendeley: raster, CRS and resolution not stated |
| Resolution or scale | GLC: points with a stated location accuracy. Mendeley: not stated |
| Time | GLC: compiled since 2007, rainfall-triggered only, about 11,000 reports worldwide (search excerpt). Data.gov snapshot: 7 March 2016 |
| Size for the county | not measured |
| Licence | NASA GLC: no licence field on the data.gov listing ("No license information was provided" per search excerpt); "Exporting GLC data requires agreeing to the Terms and Conditions" (text not found). Mendeley sample: "CC0 1.0" |
| Commercial-facing use | NASA: unclear. Mendeley sample: allowed (CC0) |
| Derived data in a public repo | NASA: unclear. Mendeley sample: allowed (CC0) |
| Attribution text | NASA asks to cite Kirschbaum et al. 2010 (Natural Hazards 52(3), 561-575, doi 10.1007/s11069-009-9401-4) and Kirschbaum et al. 2015 (Geomorphology, doi 10.1016/j.geomorph.2015.03.016) |

## What it would add to Land Check

- Hazard evidence: where landslides have been reported or mapped.
- Layer kind: detection (points or polygons as published). A report-based point is a news-sourced event, not a survey.
- It must NOT be read as complete. GLC records are media-reported, rainfall-triggered, and sparse in rural Romania. "No point" is not "no landslide". The Mendeley file is a "sample (unprocessed)" susceptibility map, not an inventory.

## Licence quotes

> "Sample (unprocessed) of the landslide susceptibility map of Romania corresponding to AU3c (the Moldavian Plateau)", licence "CC0 1.0" (`https://data.mendeley.com/datasets/43w5b8sng7`).
> NASA (data.gov listing, `https://catalog.data.gov/dataset/global-landslide-catalog-export`): "Exporting GLC data requires agreeing to the Terms and Conditions" (text not shown; no licence field).

## Unknowns

- Number of GLC/COOLR records in the county envelope and their licence. A person should open the NASA Landslide Viewer and count them.
- Whether the Moldavian Plateau inventory (Niculiță) is available as data. Ask the authors (University of Iasi).
- Which files the Mendeley dataset holds and whether its extent includes Galați.
- No open inventory specific to the Covurlui Plateau was found. A 2023 paper on gullies of the Covurlui Plateau (5868 gully head-cuts) is about gullies, not landslides; its data availability was not checked.

## Evidence

- `https://gpm.nasa.gov/applications/landslides/coolr`: COOLR description, GLC inside it (read 2026-12-24).
- `https://catalog.data.gov/dataset/global-landslide-catalog-export`: no licence field, citation (read 2026-12-24).
- `https://data.mendeley.com/datasets/43w5b8sng7`: CC0, authors, no file list (read 2026-12-24).
