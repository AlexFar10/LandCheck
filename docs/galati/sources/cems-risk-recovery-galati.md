# Copernicus EMS Risk and Recovery Mapping (CEMS RRM) over Galați County

| Field | Value |
|---|---|
| Card id | `cems-risk-recovery-galati` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `not-verified` |
| Provider | European Commission, CEMS Risk and Recovery Mapping |
| Product and version | Activations coded EMSN### with reference, risk, hazard and recovery products |
| Covers Galați County | Not confirmed. No EMSN activation covering Galați was found. The Romanian EMSN activations found are elsewhere: EMSN224 (Bistrița River, Suceava and Neamț, July 2025), EMSN225 (Mureș river course change) and EMSN193 (Tazlău River, Bacău area, named in a search result). |
| Access | Activation pages: `https://riskandrecovery.emergency.copernicus.eu/EMSN224/` and `https://mapping.emergency.copernicus.eu/activations/EMSN225/`. A public API exists (`https://riskandrecovery.emergency.copernicus.eu/publicapi/swagger/`, with a "restricted" notice). No working list endpoint was found. |
| Format and CRS | Not checked |
| Resolution or scale | Not checked |
| Time | Not checked |
| Size for the county | Not measured |
| Licence | CEMS On-Demand Mapping terms (same as the Rapid Mapping card): https://mapping.emergency.copernicus.eu/terms-and-conditions/ |
| Commercial-facing use | Same as Rapid Mapping: free access and adaptation granted, attribution needed; commercial use not stated in so many words |
| Derived data in a public repo | Same as Rapid Mapping |
| Attribution text | Citation Guidelines referenced by the terms; wording not retrieved (see `cems-rapid-mapping-galati`) |

## What it would add to Land Check

- Nothing for the county found yet. If an activation exists, it would add flood hazard or exposure polygons, likely as kept-as-published polygon layers.
- Must NOT be read as: absence of an EMSN activation says nothing about hazard.

## Licence quotes

See `cems-rapid-mapping-galati`; the same terms page covers "CEMS On-Demand Mapping" (Rapid, and Risk and Recovery).

## Unknowns

- A complete list of EMSN activations with AOI extents. The RRM list page had no public JSON that this scout could reach. A person should check https://mapping.emergency.copernicus.eu/activations/ filtered on Romania or search "Galati", "Siret", "Prut", "Danube".

## Evidence

- https://riskandrecovery.emergency.copernicus.eu/EMSN224/ and `.../EMSN225/`: Suceava, Neamț and Mureș, not Galați (read 2026-12-24).
- `.../publicapi/swagger/`: Swagger UI loads; the schema and the activation endpoints I tried returned 404.
- Web search for EMSN with Galați, Siret, Prut or Danube returned no match.
