# Google Earth Engine, noncommercial terms

| Field | Value |
|---|---|
| Card id | `earth-engine-terms` |
| Checked | 2026-12-24 by the sonnet scout |
| Verdict | `not-usable` for the product as it is sold to insurers (free noncommercial account); a commercial licence is needed |
| Provider | Google |
| Product and version | Earth Engine "Noncommercial" page, no version or date shown on the page |
| Covers Galați County | not applicable (a processing platform, not a dataset) |
| Access | https://earthengine.google.com/noncommercial/ (page read without login). Commercial route: https://earthengine.google.com/commercial/ (not read) |
| Format and CRS | not applicable |
| Resolution or scale | not applicable |
| Time | not applicable |
| Size for the county | not applicable |
| Licence | Earth Engine noncommercial eligibility terms and Earth Engine Terms of Service (https://earthengine.google.com/terms/, not read) |
| Commercial-facing use | not allowed on the free noncommercial tier, see quotes |
| Derived data in a public repo | unclear. The page says nothing on the licence of outputs. It limits who may produce and be paid for outputs |
| Attribution text | none asked on this page |

## Clauses that matter for a product that insurers use

> "Since the launch of Earth Engine for commercial and government operational use, commercial and government operational customers are charged for Earth Engine services."

> "Individuals receiving Earth Engine for free may not: Use Earth Engine for fee-for-service activities, including fulfilling a deliverable, output, result, or task paid for by a fee-for-service type of an agreement with a commercial, government, or other entity. Receive compensation for applications or data created by the use of Earth Engine. Perform work (compensated or not) on behalf of entities covered by commercial terms."

> "Examples of Commercial Activities: Monetization of services built on top of Earth Engine. Internal Research & Development (R&D) activities where the primary goal is to develop a commercial product."

> "If any of these criteria do apply, you require a commercial license to use Earth Engine for these purposes."

(All from https://earthengine.google.com/noncommercial/, read 2026-12-24.)

- The "Individuals" paragraph applies to a person using the free tier. The same page has parallel paragraphs for nonprofits and academic institutions with the same fee-for-service ban.
- Which clause the team falls under depends on who runs the account (for example a student, an individual, or a company). That is a legal question for a person, not settled here.
- The page's example "Internal R&D activities where the primary goal is to develop a commercial product" is a commercial activity. Land Check's stated aim of serving insurers matches that example, so even development of the flood layer on a free account is at risk. PRD D-17 accepted the free account for the demo only and calls for reprocessing before any commercial use.

## What it would add to Land Check

- Nothing as a data source. It is a processing platform. It was used for `pechea-s1-flood` v1 and the Pechea DEM export (PRD D-17).
- Replacement routes: `cdse-openeo` (free quota, Sentinel legal notice) and `eocube-collections` (`copernicus-dem-30`).
- Must NOT be read as: a licence for the outputs. The Sentinel data underneath stays free and open (legal notice); the limit is on the platform account.

## Unknowns

- The Earth Engine Terms of Service text and the commercial price list (not read). Contact: Google Earth Engine commercial sales through https://earthengine.google.com/commercial/.
- Whether the team's account type (individual, student, company) is covered by any free category. Needs a person's decision, with legal advice if the product is sold.
- The page shows no "last updated" date, so its currency can only be stated as "as read on 2026-12-24".

## Evidence

- https://earthengine.google.com/noncommercial/: eligibility categories, prohibited activities, commercial examples (read 2026-12-24). Local copy: `landcheck-data/scout/earth-engine-terms/nc.html`.
- https://developers.google.com/earth-engine/guides/noncommercial_terms: HTTP 404 (read 2026-12-24).
- PRD D-17 for the repo's own use of Earth Engine.
