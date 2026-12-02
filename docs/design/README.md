# Design reference

`land-check-web-app.html` is the December 2 design made with Claude Design (PRD Section 10.5, decision D-15). Open it in a browser. It shows ten desktop screens: a flood zone selected at 1440 and 1366 px wide, nothing selected, loading, inside coverage with nothing mapped, outside coverage, not assessed, no layer switched on, an error with retry, and sample data.

- **It is a reference, not the app.** The app in `web/` is the source of truth. Where they differ, PRD Section 10.5 lists the changes.
- **It needs a network connection.** It loads React from jsDelivr and the IBM Plex fonts from Google Fonts. The app itself bundles its fonts.
- **Values in it are illustrative.** Placeholders such as `[−x.x] mm/year` and `[date]` stand for values the API will provide. The account menu's address was changed to `analyst@example.com`, because sign-in does not exist yet (#73).
