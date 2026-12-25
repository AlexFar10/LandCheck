# E-OBS gridded observations (ECA&D, CDS licence)

| Field | Value |
|---|---|
| Card id | `eobs` |
| Checked | 2026-12-24 by the haiku scout (updated from the CDS licence text) |
| Verdict | `usable-with-conditions` for E-OBS_EU only. The whole-Europe E-OBS product is `not-usable` for the insurance app |
| Provider | ECA&D (European Climate Assessment & Dataset), KNMI. Grids produced with the data providers, UERRA and the Copernicus Climate Change Service |
| Product and version | E-OBS (whole Europe), current version 34.0e per ECA&D. E-OBS_EU (EU area plus Norway, Switzerland, Iceland and the United Kingdom), on the same CDS catalogue entry |
| Covers Galați County | E-OBS: yes in principle (ECA&D coverage 25N–71.5N by 25W–45E). E-OBS_EU: Romania is an EU member, so it is in the EU-area subset. Grid values for the county were not extracted |
| Access | Two routes. (a) ECA&D: https://www.ecad.eu/download/ensembles/download.php (NetCDF-4, 0.1° and 0.25°). (b) Copernicus Climate Data Store (CDS) catalogue entry "E-OBS and E-OBS_EU product licences (rev. 1)": you must accept the licence before any download from that entry. Licence page: https://cds.climate.copernicus.eu/licences/licence-to-use-E-OBS-and-E-OBS-EU-products . Login: a CDS account is implied by the download-acceptance step (not confirmed from the page text). The EWDS copy of the licence page returned HTTP 500 to the scout |
| Format and CRS | NetCDF-4, regular lat-lon grid (WGS84 implied) |
| Resolution or scale | 0.1° and 0.25° (ECA&D). The E-OBS_EU grid resolution on CDS was not read |
| Time | ECA&D: 1950-01-01 to 2026-06-30 (version 34.0e); wind speed from 1980. A separate pre-1950 dataset covers 1920–1949 and is not regularly updated. CDS entry: period not read |
| Size for the county | not measured |
| Licence | Two licences, one per product. E-OBS: "E-OBS product licence", Section 1. E-OBS_EU: "Creative Commons Attribution 4.0 International (CC-BY 4.0) licence", Section 2. Quotes below |
| Commercial-facing use | E-OBS_EU: allowed, with attribution. E-OBS (whole Europe): not allowed |
| Derived data in a public repo | E-OBS_EU: allowed under CC BY 4.0, with attribution. E-OBS (whole Europe): not allowed (non-commercial only) |
| Attribution text | E-OBS (Section 1): "We acknowledge the E-OBS dataset and the data providers in the ECA&D project (https://www.ecad.eu). Cornes, R., G. van der Schrier, E.J.M. van den Besselaar, and P.D. Jones. 2018: An Ensemble Version of the E-OBS Temperature and Precipitation Datasets, J. Geophys. Res. Atmos., 123. doi:10.1029/2017JD028200". E-OBS_EU (CC BY 4.0): attribution as the CC BY licence requires; the short form above is a safe basis, and the full legal text is linked from the CDS page |

## What it would add to Land Check

- Context for climate: temperature, precipitation and wind speed (1980 onward) as observed gridded climatology. Observation-based, not model-based.
- Layer kind: grid layer on `galati-utm35n-200m-v1` if licensed (E-OBS_EU). Measurement layer.
- Zone fields: `measurement` the value; `unit` `mm/year` or `%` depending on variable; `classification` null.
- Must NOT be read as: a local station value. A 0.1° cell is about 9 km by 11 km, and a 0.25° cell is about four times that.

## Licence quotes

From the CDS licence page, "E-OBS and E-OBS_EU product licences (rev. 1)" (https://cds.climate.copernicus.eu/licences/licence-to-use-E-OBS-and-E-OBS-EU-products, read 2026-12-24):

> "This catalogue entry distributes two products under two different licences. To download any data from this entry you must accept this licence."

> "E-OBS — the dataset covering the whole of Europe — is governed by the E-OBS product licence (Section 1 below). These data are strictly for use in non-commercial research and education projects only."

> "E-OBS_EU — the subset covering the EU area plus Norway, Switzerland, Iceland and the United Kingdom — is governed by the Creative Commons Attribution 4.0 International (CC-BY 4.0) licence (Section 2 below). These data may be used for any purpose, including commercial use, provided appropriate attribution is given."

> "Each licence applies only to its respective product. Accepting this combined licence does not extend the restrictions of the E-OBS product licence to the E-OBS_EU product, nor the other way around."

Section 1, E-OBS product, Terms and conditions of use:

> "a) The gridded observational dataset (E-OBS) is available free of charge from the Copernicus Climate Data Store and also from the European Climate Assessment & Dataset (ECA&D)."

> "b) These data, which include many GCOS-defined Essential Climate Variables (ECVs) for the atmosphere near the surface, are strictly for use in non-commercial research and education projects only. Scientific results based on these data must be submitted for publication in the open literature without delay. If you are unsure about the terms "non-commercial", "research", and "education", please contact the ECA&D Project Team at eca@knmi.nl for clarification."

Section 2, E-OBS_EU: "The E-OBS_EU product is released for use under the Creative Commons Attribution 4.0 International (CC-BY 4.0) licence." (The CDS page links to the full legal text; the scout did not open that link.)

ECA&D download page (read 2026-12-24, https://www.ecad.eu/download/ensembles/download.php): "These observational data are strictly for use in non-commercial research and non-commercial education projects only." This is the same restriction as Section 1, now in the ECA&D wording.

## Does the licence differ from the ECA&D terms?

Yes, in one respect. The ECA&D download page applies the non-commercial terms to the E-OBS data it hosts (whole Europe). The CDS licence confirms those terms for the whole-Europe E-OBS and adds a separate CC BY 4.0 licence for the E-OBS_EU subset. The ECA&D page does not mention E-OBS_EU. So for the county, the usable option is E-OBS_EU, provided the downloaded file is that subset. Downloading whole-Europe E-OBS from ECA&D or CDS does not give a commercial right.

## Unknowns

- E-OBS_EU grid resolution, time coverage and file format on CDS. Not read.
- Whether the E-OBS_EU file contains Galați County cells (it should, as Romania is in the EU-area subset; not checked against a file).
- Whether the CDS download needs a CDS login. The licence step implies an account. Someone with an account must check.
- The full CC BY 4.0 legal text linked from the CDS page (not opened).
- The EWDS copy of the licence page returned HTTP 500, so the EWDS route is not verified.

## Evidence

- https://cds.climate.copernicus.eu/licences/licence-to-use-E-OBS-and-E-OBS-EU-products (curl, 2026-12-24, HTTP 200): both sections, quoted above.
- https://ewds.climate.copernicus.eu/licences/licence-to-use-E-OBS-and-E-OBS-EU-products (HTTP 500 on 2026-12-24): not readable.
- https://www.ecad.eu/download/ensembles/download.php (read 2026-12-24): non-commercial wording, attribution, coverage, resolution, versions, NetCDF-4.
- Saved HTML: landcheck-data/scout/eobs/ (no data files downloaded).
