# ERA5-Land (hourly and monthly)

| Field | Value |
|---|---|
| Card id | `era5-land` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `usable-with-conditions` |
| Provider | ECMWF, under the Copernicus Climate Change Service (C3S), distributed on the Climate Data Store (CDS) |
| Product and version | ERA5-Land reanalysis, hourly and monthly-averaged. Dataset pages: `reanalysis-era5-land` (hourly) and the monthly variant (its own DOI, see Unknowns) |
| Covers Galați County | not confirmed as a bbox on the fetched page. The product is a global land reanalysis, so the RO224 envelope (27.15–28.30° E, 45.30–46.25° N) is inside its domain. A grid-cell check on download is still needed |
| Access | Dataset page: https://cds.climate.copernicus.eu/datasets/reanalysis-era5-land . Download goes through the CDS web form or the CDS API (`cdsapi`). Login needed: the CDS header shows "Login - Register". Whether the download itself requires login was not confirmed from the fetched text |
| Format and CRS | Grid is regular lat-lon (WGS84). Download as NetCDF or GRIB per the CDS form (format list not read from the fetched page) |
| Resolution or scale | 0.1° × 0.1° (about 9 km native), hourly temporal resolution |
| Time | "January 1950 to present" (dataset page). Update cycle: "Daily" (dataset page). One source (EQC text) gives 1981 as the start of the hourly data; the page says 1950, so use the page and check on download |
| Size for the county | not measured (CDS requests are built by variable, time and area; no fixed file size) |
| Licence | "CC-BY licence" (dataset page, quoted below). Underlying terms: "Licence to use Copernicus Products" (see Licence quotes) |
| Commercial-facing use | allowed, with attribution. Quote: "Access to Copernicus Products is given for any purpose in so far as it is lawful." (Licence to use Copernicus Products, cl. 4.2) |
| Derived data in a public repo | allowed, with attribution. The licence lists "reproduction; distribution; communication to the public" (cl. 4.2). The derived grid values committed to a repo must carry the attribution |
| Attribution text | Copernicus licence cl. 5.1: "All users of Copernicus Products must provide clear and visible attribution to the Copernicus programme." The ERA5-Land citation and DOI are on the dataset page (not read in full). Publications must also carry: "neither the European Commission nor ECMWF is responsible for any use that may be made" of the information (cl. 5.1.3) |

## What it would add to Land Check

- Context for heat, drought and rainfall deficit. It is a model reanalysis, not an observation.
- Layer kind: a grid layer on `galati-utm35n-200m-v1` built from a 0.1° source, so each cell is a resampled value. It is a measurement layer (LAYER_FORMAT Section 4). Resampling does not add information (AGENTS.md geospatial rules).
- Zone fields: `classification` null (no documented method for risk classes); `measurement` the source value; `unit` for example `mm/year` or `%`, set per variable; `observation_date` the period of the aggregate.
- Must NOT be read as: an observed weather station value, or a risk class. A 9 km cell covers much of the county, so cell values are regional.

## Licence quotes

> "CC-BY licence." (ERA5-Land dataset page, Licence section): https://cds.climate.copernicus.eu/datasets/reanalysis-era5-land?tab=overview

> "This Licence is free of charge, worldwide, non-exclusive, royalty free and perpetual." (cl. 4.1)
> "Access to Copernicus Products is given for any purpose in so far as it is lawful." (cl. 4.2)
> "All users of Copernicus Products must provide clear and visible attribution to the Copernicus programme." (cl. 5.1)
> Source: https://cds.climate.copernicus.eu/licences/licence-to-use-copernicus-products (page titled "rev. 12", footer "Version 1.2 (November 2019)")

Secondary (not from the provider pages): a University of Bonn data file and the ECMWF/Copernicus EQC pages describe the licence as CC BY 4.0. Those are not quoted here because the provider pages above do not state it in those words.

## Unknowns

- Whether the CDS download needs a login. The CDS account is free, but the card does not confirm it from a fetched page. Someone with a CDS account must check on first download.
- The DOI and the exact licence text of the monthly-averaged product. The EQC text gives a separate DOI; the dataset page was not read for it.
- Exact hourly start year: 1950 (dataset page) against 1981 (EQC text).
- Full text of the "Licence to use Copernicus Products": the fetched page calls itself rev. 12 and footer says version 1.2 (November 2019). The two labels were not reconciled.

## Evidence

- https://cds.climate.copernicus.eu/datasets/reanalysis-era5-land (read 2026-12-24): resolution 0.1°, native 9 km, hourly, 1950 to present, daily update, "CC-BY licence", header "Login - Register".
- https://cds.climate.copernicus.eu/licences/licence-to-use-copernicus-products (read 2026-12-24): clauses 4.1, 4.2, 5.1, 5.1.3 as quoted.
- Web search (2026-12-24) on ERA5-Land licence: several secondary sources state CC BY 4.0 (Bonn data file, EQC, ESSD preprint). Not used as the primary licence source.
