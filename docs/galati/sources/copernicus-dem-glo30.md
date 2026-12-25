# Copernicus DEM GLO-30 (AWS copy, bucket copernicus-dem-30m)

| Field | Value |
|---|---|
| Card id | `copernicus-dem-glo30` |
| Checked | 2026-12-24 by the haiku scout |
| Verdict | `usable-with-conditions` (the two mandatory Copernicus notices must ship with any published derived data; the licence text was not re-read at source, see Unknowns) |
| Provider | European Union, ESA. Produced from WorldDEM-30 (DLR and Airbus). AWS Open Data copy, bucket `copernicus-dem-30m` |
| Product and version | Copernicus DEM GLO-30 Public (DGED, COP-DEM_GLO-30-DGED). The bucket readme says the data are released in nine releases in CDSE; the AWS copy's release is not stated on the readme (see Unknowns) |
| Covers Galați County | yes. The envelope 27.15-28.30 E, 45.30-46.25 N needs four 1x1 degree tiles, named by south-west corner: N45_00_E027_00, N45_00_E028_00, N46_00_E027_00, N46_00_E028_00. HEAD returned 200 for all four. The tile bboxes from the EOCube STAC search (N45 E027 covers 26.9999-27.9999 E, 45.0001-46.0001 N, and so on) confirm the cover |
| Access | HTTPS, no login: https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N45_00_E027_00_DEM/Copernicus_DSM_COG_10_N45_00_E027_00_DEM.tif . The same pattern gives the other three tiles (N45_00_E028_00, N46_00_E027_00, N46_00_E028_00). Also `aws s3 ... --no-sign-request` on s3://copernicus-dem-30m/. EOCube lists the same files as `copernicus-dem-30` on s3:// addresses that need credentials; use the public AWS copy |
| Format and CRS | Cloud Optimized GeoTIFF, one 1x1 degree tile each, Float32, geographic WGS84 (EPSG:4326). Heights are DSM (surface incl. buildings and vegetation), not bare-earth |
| Resolution or scale | 30 m (1 arc-second) |
| Time | Acquired by TanDEM-X 2011-2015 (CDSE). Tile files dated 9 May 2022 (Last-Modified on the bucket) |
| Size for the county | HEAD measured per tile: N45E027 45,518,380 bytes; N45E028 45,189,125 bytes; N46E027 44,757,977 bytes; N46E028 45,683,147 bytes. Total 181,148,629 bytes (about 181 MB, four tiles). Each tile is over 20 MB, so none was downloaded; the readme says tiles are 3600 x 3600 px |
| Licence | Copernicus DEM licence, which the bucket readme points to: "the terms and conditions of the Licence found here" (link to spacedata.copernicus.eu Licencing section, which was not reachable from the scout host). Provider page: https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM |
| Commercial-facing use | allowed, per the readme wording: "available on a free basis for the general public". Full licence text not re-read (see Unknowns). The repo decision D-03 (docs/PRD.md, decision table) says reuse is allowed in a commercial-facing demo with the two notices |
| Derived data in a public repo | allowed with notices (per the repo's own record, datasets/pilot-pechea/ATTRIBUTION.md). The notice must ship with the data. Not re-verified from the AWS copy's licence page |
| Attribution text | As recorded in datasets/pilot-pechea/ATTRIBUTION.md (verbatim): "Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved." and "The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30." The notices came from that file and were not re-read from the licence document |

## What it would add to Land Check

- Terrain context: relief, slope and drainage direction for the flood and water-cell reading. Also the base for any slope-based statement.
- Layer kind: grid layer on `galati-utm35n-200m-v1` (median elevation per cell, or slope), or a reference raster for the PDF (LAYER_FORMAT Section 9). Not a detection layer.
- `classification`: null. `measurement`: elevation in m or slope in degrees. `unit`: `m` (or `deg`, which is not yet in the unit list in LAYER_FORMAT Section 3, so add it first).
- Must NOT be read as: bare-earth terrain (it includes buildings and vegetation); a flood depth (the FABDEM licence check is C1 in PRD section 5). Any depth from this DEM is conditional.

## Licence quotes

> "GLO-30 Public and GLO-90 are available on a free basis for the general public under the terms and conditions of the Licence found here." (https://copernicus-dem-30m.s3.amazonaws.com/readme.html, read 2026-12-24)

> Notices in the repo (not re-read at source): "Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved." (datasets/pilot-pechea/ATTRIBUTION.md)

## Unknowns

- The licence text itself. spacedata.copernicus.eu did not answer from the scout host, so the verbatim Copernicus DEM licence was not read. Check it before the public release.
- The EOCube STAC record for `copernicus-dem-30` says `license: proprietary`. That is an EOCube metadata field, not the Copernicus licence, but it conflicts with the free-basis wording. Ask EOCube which value to use, or ignore the field.
- The DEM release on the AWS copy (the nine-release history on CDSE) is not stated. The tile date is 9 May 2022.
- Whether the AWS copy is identical to the CDSE GLO-30 Public product (same release) is not confirmed.

## Evidence

- https://copernicus-dem-30m.s3.amazonaws.com/readme.html: licence statement and processing notes (read 2026-12-24)
- https://registry.opendata.aws/copernicus-dem/: registry entry, free-basis licence wording (read 2026-12-24)
- Four tile HEAD requests (above): HTTP 200 (read 2026-12-24)
- https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM: "The following registered users can view all instances of the Copernicus DEM. They can download the GLO-90 and the GLO-30 instances" and "General public" in that list (read 2026-12-24). Note: this page lists general public as able to download GLO-30 (the Public instance)
