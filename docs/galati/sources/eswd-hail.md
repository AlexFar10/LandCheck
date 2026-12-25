# European Severe Weather Database (ESWD): hail, wind and tornado reports

| Field | Value |
|---|---|
| Card id | `eswd-hail` |
| Checked | 2026-12-24 by the haiku scout (updated after reading the agreement text) |
| Verdict | `not-usable` |
| Provider | European Severe Storms Laboratory e.V. (ESSL), which runs the ESWD |
| Product and version | ESWD event reports (hail, wind, tornado and other severe-weather event types). Data format specification version 2.00 (CSV variant), ESSL technical report, dated 2026-04-22 (current file) |
| Covers Galați County | not confirmed. ESWD is not exhaustive (ESSL user guide). No Galați or Romania event list was read. Public guest view shows only recent events |
| Access | ESWD: https://eswd.eu/ (guest view: recent events only). No CSV download on the public page. Data is released only through a signed ESWD User Agreement with ESSL. Contact: eswd@essl.org. Commercial access is by a separate agreement on request (see Unknowns) |
| Format and CRS | ESWD format specification 2.00 (CSV variant). Some event types are recorded per observation, others per event (per the spec, via search snippet). CRS not confirmed |
| Resolution or scale | Point reports (location as reported). Size values per event type; not read |
| Time | Historic reports to recent. Update cycle not confirmed |
| Size for the county | not measured |
| Licence | ESWD User Agreement for non-commercial use, version 17 April 2026 (PDF, read in full, see Licence quotes) |
| Commercial-facing use | not allowed. Quote: "The User may not use ESWD data commercially." |
| Derived data in a public repo | not allowed. Raw data may not be published. Derived works are restricted when little scientific value is added; derived maps may appear only in a scientific context with a source line. Quotes below |
| Attribution text | "Source: European Severe Weather Database, ESSL (eswd.eu)." Required in a well-visible and readable way. In a formal scientific publication, also cite Dotzek et al. (2009) in the text and the reference list |

## What it would add to Land Check

- Hazard: hail, wind and tornado report locations and dates (severe convective storms). Context for storm exposure only.
- The agreement rules out the insurance app as it stands. No layer, not even a count per grid cell on `galati-utm35n-200m-v1`, may be shown or published without a written exception from ESSL.
- Had the data been usable, the zone fields would be: `classification` the ESWD intensity class only if the source publishes one; `measurement` the report count; `unit` a count (add to LAYER_FORMAT first); `observation_date` the report date.
- Must NOT be read as: "no report" equals "no storm". Reports depend on people seeing and reporting events (non-exhaustive). An empty cell is `not_assessed` or `no_coverage`, not safe (AGENTS.md rule 1).

## Licence quotes

Source: "ESWD User Agreement for non-commercial use", Version 17 April 2026, ESSL (saved at `landcheck-data/scout/eswd-hail/eswd-agreement.pdf`, text at `landcheck-data/scout/eswd-hail/agreement.txt`). The text tool dropped the letter labels of the sub-clauses. Their numbers below are taken from the agreement's own cross-references (for example "points ii, iii, iv, and v", "point viii", "point xi").

> "The User may not use ESWD data commercially."

> "The User may use the ESWD data only for:" (followed by a blank line for the project or the description of use, to be filled in when the agreement is signed)

> "The User may not publish raw ESWD data."

> "The User may not transmit any raw ESWD data to another party."

> "In addition to raw ESWD data, iv and v also apply to derived works to which little scientific value has been added by the User, this to be judged by ESSL."

> "ESSL may grant exceptions to points ii, iii, iv, and v to the User. Such exceptions are only provided a priori and in writing."

> "Derived works may be presented in a scientific context (like a formal scientific publication or a contribution to a scientific conference) by the User, provided that the following source is in a well-visible and readable way: Source: European Severe Weather Database, ESSL (eswd.eu)."

> "The User must ensure that it is not possible that any third party can recreate the original data from the derived product with reasonable accuracy. In case of a formal scientific publication, the User must provide a reference to Dotzek et al. (2009) both in the text and the reference section."

> "For scientific work based on ESWD data, it is recommended that the User reconcile the contents with ESSL prior to publication of its results to prevent any misinterpretation of the data to be published."

> "In case of violation of one or more of points i, ii, iii, iv, v, or viii, the User shall pay to ESSL a penalty corresponding to either 1) € 60,000, 2) five times the annual fee for an Institutional Supporting Member, or 3) the amount of actual damages caused to ESSL, whichever is higher."

> "Neither ESSL nor its partners are liable for the accuracy, completeness, or reliability of the provided ESWD data."

Jurisdiction: German law, Munich courts (clause 3). Clause 4 is the personal-data consent for the contact database.

## Unknowns

- The numbered clause labels (i to xi) are lost in the extracted text. The cross-references fix the meaning of ii to v, viii and xi, but the full set of clause numbers should be checked on the signed PDF.
- The commercial route. ESSL's membership page (search snippet) says a draft commercial agreement "can be provided upon request" for commercial members. Its terms, fee and whether it allows a county map in a commercial app were not read. A person must ask eswd@essl.org.
- Whether ESSL would grant a written exception under "points ii, iii, iv, and v". That is a person's decision with ESSL, not something the scout can resolve.
- Galați County coverage in the ESWD record (event counts and dates), which only matters once a usable route exists.
- Which size fields exist per event type.

## Evidence

- https://www.essl.org/cms/wp-content/uploads/20260417_ESWD-User-Agreement-for-Non-Commercial-Use.pdf (fetched 2026-12-24, saved to landcheck-data/scout/eswd-hail/; text extracted with `landcheck-data/tools/pdftext` on 2026-12-24): the agreement text quoted above.
- https://eswd.eu/ (read 2026-12-24): guest view limited to recent events; no download; no licence text on the page.
- Web search (2026-12-24): ESSL membership (user agreement, commercial draft on request), 2019 academic/personal agreement (attribution and no-recreation clause), data format specification 2.00.
