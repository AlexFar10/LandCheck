# European Seismic Risk Model 2020 (ESRM20), exposure and loss

| Field | Value |
|---|---|
| Card id | `esrm20` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable-with-conditions` |
| Provider | EFEHR / ETH Zurich, with EUCENTRE, GEM and partners |
| Product and version | ESRM20, EFEHR Technical Report 002 V1.0.0, DOI 10.7414/EUC-EFEHR-TR002-ESRM20. Exposure repository: European Exposure Model Data Repository, DOI 10.5281/zenodo.4062044 (its LICENSE file says "European Exposure Model v0.9") |
| Covers Galați County | yes at county level. `Risk/European_Risk_Admin1.csv` has a row `Romania,Galați`. Exposure model files exist for Romania (`Exposure_Model_Romania_Res.csv`, 22,821,189 bytes by HEAD) and site model `Vs30/Site_model_Romania.xml` (1,222,633 bytes by HEAD) |
| Access | GitLab, no login: `https://gitlab.seismo.ethz.ch/efehr/esrm20` (branch `main`), `https://gitlab.seismo.ethz.ch/efehr/esrm20_exposure`, `.../esrm20_vulnerability`, `.../esrm20_sitemodel`. Example raw files: `https://gitlab.seismo.ethz.ch/efehr/esrm20/-/raw/main/Risk/European_Risk_Admin1.csv` (53,460 bytes), `https://gitlab.seismo.ethz.ch/efehr/esrm20/-/raw/main/Vs30/Site_model_Romania.xml`. The risk results are limited: "`Risk` contains a limited selection of pre-computed results" and others "can be made available upon request" (`efehr.risk@sed.ethz.ch`) |
| Format and CRS | CSV and OpenQuake NRML XML. CRS of the exposure and Vs30 files not checked (OpenQuake files normally use lon/lat WGS84, not confirmed) |
| Resolution or scale | Admin 1 (county) and country for the loss table. Exposure has 30 arc-second variants (`Exposure_30arcsec`) per the folder list. Vs30 site model resolution not read |
| Time | Model 2021. Exposure repository version 1.0 (2020) |
| Size for the county | Admin1 CSV 53,460 bytes (all Europe). Romania exposure CSV about 22.8 MB (residential). Not measured per county |
| Licence | CC BY 4.0, http://creativecommons.org/licenses/by/4.0/ |
| Commercial-facing use | allowed by CC BY 4.0. The repository LICENSE does not add restrictions |
| Derived data in a public repo | allowed with credit and a "modified" note |
| Attribution text | "Crowley H., Dabbeek J., Despotaki V., Rodrigues D., Martins L., Silva V., Romão, X., Pereira N., Weatherill G. and Danciu L. (2021) European Seismic Risk Model (ESRM20), EFEHR Technical Report 002, V1.0.0, https://doi.org/10.7414/EUC-EFEHR-TR002-ESRM20". For exposure also cite Crowley et al. (2020) European Exposure Model Data Repository (Version 1.0), http://doi.org/10.5281/zenodo.4062044 |

## What it would add to Land Check

- Context, not a measured hazard. The county table gives average annual loss (AAL) in million EUR and AAL ratio per mille by building class, and loss of life.
- Values read from `European_Risk_Admin1.csv` for Galați: AAL Total (economic) 18 M EUR; AAL Residential 10; AAL Industrial 6; AAL Commercial 2; AAL Total loss of life 3; AALR Total 1.646346 per mille. Column names are the file's own.
- Layer kind: a source polygon layer would need county polygons from another source (the CSV has no geometry). Realistically it is one county-level figure for a text panel, not a map layer. It is modelled loss, so it is neither detection nor measurement.
- Could Land Check use it? Only as county context with a clear "modelled, regional, not a property estimate" label. Not for property valuation or premium (AGENTS.md rule 7). The exposure model shows building counts and classes, which is sensitive for an insurance tool because it can look like a portfolio view of the county.
- Must NOT be read as a loss prediction for an address, an underwriting input or an actuarial rate.

## Licence quotes

> "This work is licensed under the Creative Commons Attribution 4.0 International License." (`LICENSE` in `efehr/esrm20`, and `LICENSE` in `efehr/esrm20_exposure`, the latter headed "European Exposure Model v0.9")

> "If you make use of the European seismic risk model in any way, please cite as follows: ..." (README, `efehr/esrm20`)

## Unknowns

- The `esrm20_vulnerability` and `esrm20_sitemodel` repositories' own LICENSE files were not read.
- Whether the Vs30 site models derive from a third-party layer with its own terms (the ESRM20 site-response paper is on Zenodo under CC BY 4.0, which was seen, but the underlying Vs30 data terms were not checked).
- Resolution and CRS of the Vs30 and 30 arc-second exposure files (not downloaded).
- The loss table figures are rounded integers in M EUR for several columns, and a county's share of national loss is not documented here.

## Evidence

- https://gitlab.seismo.ethz.ch/api/v4/projects/269/repository/files/README.md/raw?ref=main: contents and contact (read 2026-12-24).
- https://gitlab.seismo.ethz.ch/efehr/esrm20/-/raw/main/Risk/European_Risk_Admin1.csv: `Romania,Galați` row present (downloaded to `landcheck-data/scout/esrm20/European_Risk_Admin1.csv`).
- https://gitlab.seismo.ethz.ch/efehr/esrm20_exposure/-/raw/master/README.md and `LICENSE`: exposure repository terms.
- HEAD requests on `Exposure_Model_Romania_Res.csv` and `Vs30/Site_model_Romania.xml`: sizes above.
