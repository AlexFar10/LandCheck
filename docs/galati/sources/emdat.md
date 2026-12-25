# EM-DAT (Emergency Events Database, CRED / UCLouvain)

| Field | Value |
|---|---|
| Card id | `emdat` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `not-usable` |
| Provider | CRED, Université catholique de Louvain (UCLouvain), Brussels |
| Product and version | EM-DAT Public Data (living, updated weekly), EM-DAT Archive (validated backup, UCLouvain Dataverse), HDX country profiles. Licence text: Database License Agreement, UCLouvain 2026, version "November 16, 2026" |
| Covers Galați County | not confirmed. EM-DAT records events by country, with location text and admin units in the Excel table; the table is behind registration, which I did not do. Indirect evidence: HANZE lists CRED (2023) as a reference for most Romanian events (see `hanze-v2`) |
| Access | Portal https://public.emdat.be (free registration for non-commercial entities, annual paid subscription for commercial use). Archive: UCLouvain Dataverse, doi:10.14428/DVN/I0LTPH, CC BY-NC-ND 4.0 (not downloaded). Docs: https://doc.emdat.be/docs/data-accessibility/ |
| Format and CRS | Excel (.xlsx) flat table. No geometry in the public table (not checked in detail) |
| Resolution or scale | One row per event and country; admin units as text |
| Time | not confirmed (portal not opened) |
| Size for the county | not measured |
| Licence | EM-DAT Database License Agreement (UCLouvain 2026). Archive: CC BY-NC-ND 4.0 |
| Commercial-facing use | not allowed free of charge. Any For-Profit Entity pays EUR 10,000 per year; use "by a Non-Commercial Entity ... with a profit-making purpose" must be declared and paid |
| Derived data in a public repo | not allowed (no redistribution of the database or a substantial part, no merging with another database) |
| Attribution text | The citation policy (https://doc.emdat.be/docs/legal/citation-policy/) asks for: year of access, the acronym "EM-DAT" with a product (project, data, documentation, country profile) and the URL or DOI. Example: "EM-DAT data, 2025, www.emdat.be". Comprehensive form: "Emergency Events Database (EM-DAT), UCLouvain / CRED, Brussels, Belgium, accessed on 2025-06-26, https://www.emdat.be/" |

## What it would add to Land Check

- Hazard: disaster events (flood deaths, people affected, damage) as context.
- Layer kind: none. Event records only, no extent.
- Must NOT be read as: complete. EM-DAT has entry thresholds (not read from the page; check before any claim).
- Recommendation: do not use or copy any EM-DAT figure. Use HANZE, DFO and Romanian official sources (IGSU, ISU, ANAR) for the event list.

## Licence quotes

> "Access is granted free of charge to Non-Commercial Entities for Non-Commercial Use." (Art. 3.1, https://doc.emdat.be/docs/legal/database-license-agreement/)

> "No exception is made for For-Profit Entities: any use of the Database by a For-Profit Entity, whatever its purpose (including scientific research, teaching, humanitarian or policy-oriented purposes), constitutes a Commercial Use." (Art. 2.3)

> "The annual subscription license fee as applicable on the date of this version of the license shall be equal to an amount of €10,000 (ten thousand EURO), VAT excluded." (Art. 6.2)

> "the Licensee may publish research outputs based on the Database, provided that: the Database is properly cited ...; the Database itself or a substantial part of the Database is not redistributed" (Art. 3.2)

> "The Licensee undertakes not to: (i) sell, assign, transfer, rent, lease, sublicense, lend, give, or make available to others ... (iii) make the Database available, in whole or in part, to any For-Profit Entity." (Art. 3.4)

> "the Licensee shall not ... modify, adapt or translate the Database in any way, nor merge the whole or part of the Database with any other database." (Art. 9.3)

> Archive: "Hosted on a dataset repository under a CC BY-NC-ND 4.0 license" (https://doc.emdat.be/docs/data-accessibility/)

## Unknowns

- What EM-DAT records for Galați (needs a registered login; I created none).
- Whether the Land Check team counts as a Non-Commercial Entity (students or a university). Even then Art. 3.4 (iii) bars passing data to insurers, and publishing it in a public repo is redistribution. A person should decide; contact is the EM-DAT portal (https://public.emdat.be).

## Evidence

- https://doc.emdat.be/docs/legal/database-license-agreement/: the agreement text above (read 2026-12-24).
- https://doc.emdat.be/docs/data-accessibility/: products, registration, commercial subscription, Archive licence (read 2026-12-24).
- https://doc.emdat.be/docs/legal/citation-policy/: citation text (read 2026-12-24).
- https://doc.emdat.be/docs/legal/terms-of-use/: HTTP 404.
