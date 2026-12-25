# ISRIC SoilGrids 2.0 (250 m)

| Field | Value |
|---|---|
| Card id | `soilgrids` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `usable` |
| Provider | ISRIC - World Soil Information |
| Product and version | SoilGrids250m 2.0 (docs: `https://docs.isric.org/globaldata/soilgrids/`) |
| Covers Galați County | yes. A WCS request for the county envelope returned a 509 x 398 pixel raster with clay values 0-586 per mille (landcheck-data/scout/soilgrids/clay.tif) |
| Access | WCS (subsets): `https://maps.isric.org/` (service URL `https://maps.isric.org/mapserv?map=/map/clay.map`, WCS 2.0.1, coverage ids like `clay_0-5cm_mean`, `clay_0-5cm_Q0.5`; one map file per property). WebDAV/VRT of global maps: `https://files.isric.org/soilgrids/latest/data/`, each map about 5 GB. No login. The REST API is paused (not needed) |
| Format and CRS | GeoTIFF. The WCS delivered EPSG:4326 when asked for it (native grid is not stated on the pages read) |
| Resolution or scale | 250 m, six standard depth intervals |
| Time | Model predictions. Release year and update cycle not confirmed |
| Size for the county | one property and depth, envelope window: 188,253 bytes (Int16 GeoTIFF). |
| Licence | CC BY 4.0, `https://creativecommons.org/licenses/by/4.0/` |
| Commercial-facing use | allowed (CC BY 4.0 permits commercial use) |
| Derived data in a public repo | allowed with credit and an indication of changes |
| Attribution text | The ISRIC pages give no formal text. Use "SoilGrids 2.0, ISRIC - World Soil Information, CC BY 4.0", and cite Poggio et al. 2021, SOIL 7, 217 (paper behind SoilGrids 2.0; citation as listed by the search tool, not read here) |

## What it would add to Land Check

- Context: topsoil clay, silt, sand, organic carbon, bulk density, pH, CEC, nitrogen, coarse fragments, to 2 m.
- Layer kind: grid layer on `galati-utm35n-200m-v1` (resample 250 m to 200 m, or aggregate to the cell); a modelled measurement, with `unit` the one the property uses (clay: per mille, per the WCS abstract "mass fraction in ‰").
- Shrink-swell: no source read states that any SoilGrids property indicates shrink-swell clay. The docs list clay as a property and say nothing about swelling. Do not present clay content as a shrink-swell indicator without a citable source.
- It must NOT be read as a measured local soil. It is a global model; the pages give uncertainty as quantile layers (Q0.05, Q0.5, Q0.95).

## Licence quotes

> "publicly available under the CC-BY 4.0 License" (`https://docs.isric.org/globaldata/soilgrids/`)
> "SoilGrids products have been provided under CC BY 4.0 since 2019." (`https://docs.isric.org/globaldata/soilgrids/SoilGrids_faqs_02.html`; an older 2017 paper cites ODbL, now superseded)

## Unknowns

- Exact attribution wording ISRIC prefers.
- Whether ISRIC rate-limits WCS (none seen on one request).
- Whether the VRT HEAD size (5.9 MB) was the VRT text; the page says each map is about 5 GB.

## Evidence

- ISRIC docs pages above: licence, access, resolution, property list (read 2026-12-24).
- WCS GetCapabilities and a GetCoverage for the envelope: HTTP 200, GeoTIFF read with gdalinfo (2026-12-24).
- HEAD of `https://files.isric.org/soilgrids/latest/data/clay/clay_0-5cm_mean.vrt`: HTTP 200, content-length 5,929,079 (2026-12-24).
