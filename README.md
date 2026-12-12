# Land Check

A map-first hazard screening tool for insurance agencies. An analyst selects a place on the map
and sees the documented hazards there: what was observed, when, by which source, what it means
and what it cannot show.

Land Check is a screening tool. It shows source evidence. It does not give risk levels, scores,
premiums or engineering, legal or underwriting conclusions. Where a source has no data, the app
says "no data", which never means "safe".

**[▶ Watch the demo video on YouTube](https://youtu.be/BVVI1uOhVKI)**

<a href="https://youtu.be/BVVI1uOhVKI"><img src="docs/design/screenshots/readme-video.jpg" width="480" alt="Still from the demo video: the evidence for a place in Pechea, with the Sentinel-1 flood layer Observed, the place in the ANAR modelled 1% zone and EGMS ground movement showing No data. Click to watch on YouTube."></a>

![The map: a selected place in the pilot zone, its evidence by layer on the left and the layers card over the map](docs/design/screenshots/readme-map.jpg)

- **Pilot zone:** Pechea, Galați County (Copernicus EMS EMSR758, AOI03), PRD decision D-01.
- **Requirements, API contract and decisions:** [docs/PRD.md](docs/PRD.md).
- **Design rules:** [docs/DESIGN.md](docs/DESIGN.md).
- **Rules for every contributor and coding agent:** [AGENTS.md](AGENTS.md).

## What an analyst can do

- **Check a place.** Click the map, or search an address, a Google Maps link or coordinates. The
  app selects the place and opens its evidence. A searched address is never stored or put in a
  link, only the point.
- **Read the evidence.** Each switched-on layer gets a card with:
  - its status in words and with an icon: Observed, Not observed, No data or Not assessed;
  - its source tag: CEMS reference, ANAR reference or Land Check analysis;
  - one sentence, then the details: classification, measurement, sensor, source, what it means,
    its limitations and the citation.

  The layers that are switched off are folded under their module, with a count per status.
- **Choose the layers.** The layers card groups them by module (Flood, Ground stability, Land
  use) and filters them by source. Each layer shows its legend. Our Sentinel-1 layers are drawn
  from their 10 m source pixels, and summer vegetation has a year picker (2018 to 2025).
- **Compare two layers** of the same hazard side by side, split by a divider you drag or move
  with the arrow keys.
- **Share and export.** "Copy link" copies a link to this place, its layers and the open page.
  A colleague opens it with their own account. "Export PDF" makes a report with a summary, the
  map, the evidence by layer and the data credits.

  <img src="docs/design/screenshots/readme-pdf.jpg" width="420" alt="Page 1 of an exported PDF report for 45.5629° N, 27.7635° E: the screening disclaimer, then a summary table of five layers. The CEMS delineation, the Land Check Sentinel-1 layer and summer vegetation 2025 are Observed, the place is in the ANAR modelled 1% zone, and EGMS ground movement shows No data. Each row names its source.">

  Page 1 of an exported report: one row per layer, each with its own status and source, and no
  combined score.
- **Read the pages.** The Overview has one card per module. The Flood, Ground stability and
  Summer vegetation pages show each layer's figures in small charts, each with a table view.
  Sources and method lists the house rules and each layer's source, date, method, limitations
  and citation. Every figure is counted from the served dataset (`GET /api/v1/summary`), so none
  is typed in.
- **Pick up where you left off.** Recent places lists the last places checked in this browser,
  and keeps only the point.
- **Learn it.** A short guide opens on the first visit, and again from Settings.
- **Use it on a phone.** Below 900 px the evidence and the layers sit in a sheet over the map,
  at three sizes.
- **Sign in** (optional). With sign-in on, every `/api/v1` route needs an account. A password
  account needs an invite code. Google sign-in, available when the server has a Google client,
  needs none.

<table>
  <tr>
    <td width="40%"><img src="docs/design/screenshots/readme-overview.jpg" alt="The Overview page: one card per module, with each layer's figures and small charts"></td>
    <td width="40%"><img src="docs/design/screenshots/readme-compare.jpg" alt="Compare: the Copernicus delineation on the left and the Land Check Sentinel-1 map on the right, split by a divider"></td>
    <td width="20%"><img src="docs/design/screenshots/readme-phone.jpg" alt="On a phone: the map above, the evidence in a sheet below"></td>
  </tr>
  <tr>
    <td>Overview page</td>
    <td>Compare</td>
    <td>Phone</td>
  </tr>
</table>

## What the app shows

The container serves one precomputed dataset, `datasets/pilot-pechea/v5`, with 15 layers. A
click never starts satellite processing.

| Layer | Source | On at start |
|---|---|---|
| Flood extent, delineation (15 Sep 2024) | Copernicus EMS EMSR758, the reference flood map | Yes |
| Flood extent, first estimate (14 Sep 2024) and monitoring 1 (17 Sep 2024) | Copernicus EMS EMSR758 | No |
| Flood extent, Land Check Sentinel-1 (14 Sep 2024) | Our own Sentinel-1 processing: the share of each 200 m cell mapped as water. Unvalidated thresholds, a comparison layer | No |
| Flood extent, Land Check Sentinel-1 (14 Oct 2016) | The same processing, with no reference map to check it against | No |
| Official flood-hazard zone, 1% probability (ANAR, cycle II) | ANAR's modelled 1-in-100-year flood zone, published for the Floods Directive. A modelled scenario, not an observed flood | No |
| Ground movement, vertical (EGMS 2020-2025), around Galați city | Land Check's median per 200 m cell of the EGMS Ortho 100 m points, in mm/year. No stability class | No |
| Summer vegetation (NDVI), one layer per year, 2018 to 2025 | Sentinel-2: the mean summer NDVI of the cloud-free 20 m pixels in each 200 m cell. Not land use, not risk | No |

Each zone carries its source, observation date, coverage status, method version and dataset
version. The coverage status keeps four answers apart, and none of them means "safe":

![Three evidence cards for one place, 45.5733° N, 27.6897° E: the Copernicus delineation of 15 Sep 2024 is Observed, Copernicus monitoring 1 of 17 Sep 2024 is Not observed, and EGMS ground movement shows No data. Below them, the app's key from Sources and method explains Observed, Not observed, No data, Not assessed and the two modelled-zone badges.](docs/design/screenshots/readme-states.jpg)

Top: three layers at the same place give three different answers. Bottom: the app's key. In
the API these are `observed`, `not_observed` (the source looked and mapped nothing),
`no_coverage` (shown as No data) and `not_assessed`. Not assessed appears when a layer is not
available for a place, so it is not shown on a card here.

Values are shown as measured, never as Low, Medium or High. There is no combined hazard score.

## How it works

The data is processed offline, once. The app only reads the result.

```mermaid
flowchart TD
  A["Sources: Copernicus EMS,<br/>Sentinel-1/2, EGMS, ANAR"] --> B["Offline ingest<br/>landcheck.ingest"]
  B --> C["Versioned dataset<br/>pilot-pechea/v5"]
  C --> D["FastAPI<br/>zones, tiles, summary"]
  D --> E["React + MapLibre<br/>map, evidence, PDF"]
```

Each dataset version has checksums and is never changed after it is published. A click in the
app reads it and never starts satellite processing.

## Run it

Use Linux or WSL with Python 3.10 or later and Node.js 24.
[docs/GETTING_STARTED.md](docs/GETTING_STARTED.md) has the full steps, including sign-in and the
shared-server ports.

```bash
python3 -m venv --copies .venv && . .venv/bin/activate
pip install -e ".[dev]"   # the API and everything the full test suite needs, as CI installs

# API on http://127.0.0.1:3000, OpenAPI docs at /docs
LANDCHECK_DATASET_DIR=datasets/pilot-pechea/v5 \
  uvicorn landcheck.api.main:app --reload --host 127.0.0.1 --port 3000

# Web app on http://127.0.0.1:5173. It proxies /api, /auth and /health to the API.
cd web && npm ci && npm run dev -- --host 127.0.0.1
```

Without `LANDCHECK_DATASET_DIR`, the API serves a small sample fixture
(`landcheck/api/fixtures/sample/`). `/health` reports `"sample": true`, the app labels it as
sample data, and its numbers are invented, so never use them as results.

### Checks

```bash
python -m pytest                                    # Python, including the API
ruff check --select E9,F .                          # the lint CI runs
cd web && npm run lint && npm test && npm run build
docker build -t landcheck:local .                   # lint, tests and the image, as Coolify builds it
```

CI runs on pull requests into `dev` and `main`, and the `CI passed` check must be green before a
merge. [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) covers the container, Coolify and rollback.

## API

Section 12 of the PRD is the contract. All coordinates are WGS84 `(longitude, latitude)`.

| Endpoint | Returns |
|---|---|
| `GET /health` | Service status, git commit, dataset ID and version, and whether it is sample data |
| `GET /api/v1/layers` | Each layer's title, source, date, meaning, limitations, legend, coverage and tile URL |
| `GET /api/v1/zones?bbox=W,S,E,N[&layer=ID]` | The zones in a box, with per-layer coverage (`full`, `partial` or `none`) |
| `GET /api/v1/zones/{id}` | One zone with its full evidence |
| `GET /api/v1/tiles/{layer_id}/{z}/{x}/{y}.mvt` | One layer's zones as a vector tile, for drawing the map |
| `GET /api/v1/tiles/{layer_id}/{z}/{x}/{y}.png` | A grid layer's full-resolution raster as map tiles |
| `GET /api/v1/layers/{layer_id}/raster.png` | A grid layer's raster as one image, for the PDF map |
| `GET /api/v1/summary` | Counts, areas and measurement summaries per layer, for the pages |
| `POST /api/v1/geocode` | Where an address is, and whether it is inside the pilot zone |

With `LANDCHECK_AUTH=on`, every `/api/v1` route needs a signed-in account, and these routes
handle it (PRD Section 12.8):
- `POST /auth/signup`, `/auth/login` and `/auth/logout`;
- `GET /auth/config` and `GET /api/v1/me`;
- with a Google client, `/auth/google/login` and `/auth/google/callback`.

`/health` stays public. `classification`, `measurement` and `unit` can be null, and the app shows
null as "Not available", never as `0`.

## Data

Every dataset uses the shared layer format in [docs/LAYER_FORMAT.md](docs/LAYER_FORMAT.md):
- a manifest with checksums and provenance;
- one GeoJSON file per layer;
- the four coverage statuses;
- for module layers, the 200 m analysis grid in `config/grid.yaml` (EPSG:32635);
- an optional full-resolution raster per grid layer.

`load_dataset` enforces the format, and published versions are never changed.

| Folder | Contents |
|---|---|
| `datasets/pilot-pechea/v1` to `v5` | v5 is the served dataset. v2 = v1's three CEMS layers, the EGMS ground layer and the Sentinel-1 layer. v3 = v2 with the Sentinel-1 layer from `pechea-s1-flood/v3`, plus the October 2016 and summer vegetation layers. v4 = v3 with the October 2016 layer from `pechea-s1-flood-2016/v2`. v5 = v4 plus the ANAR 1% flood-hazard layer from `pechea-anar-flood/v1` |
| `datasets/pechea-anar-flood/v1` | The official ANAR flood-hazard zone, 1% probability, cycle II (CC BY 4.0), built by `landcheck.ingest.anar` from the national ZIP in `data/anar/` |
| `datasets/pechea-s1-flood/v1`, `v2`, `v3` | Our September 2024 Sentinel-1 flood layer. v2 adds its 10 m raster. v3 masks the raster and has the #76 legend: use v3 |
| `datasets/pechea-s1-flood-2016/v1`, `v2` | Our October 2016 Sentinel-1 flood layer. v2 adds its 10 m raster and the #76 legend: use v2 |
| `datasets/pechea-landuse/v1` | Summer vegetation (NDVI) classes, 2018 to 2025 |
| `datasets/pilot-pechea/context`, `ground` | Inputs: DEM, JRC water occurrence, rain, the EGMS point extract |

Each layer's manifest entry carries its attribution. `datasets/pilot-pechea/ATTRIBUTION.md` and
`datasets/pechea-landuse/ATTRIBUTION.md` hold the licences and required notices. Versioned data lives under
`datasets/`. `data/` is ignored by git and holds local downloads only.

### How the datasets are built

Each command writes a new dataset version through `write_dataset`, which checks the layer format
and records the checksums.

| Command | Builds |
|---|---|
| `python -m landcheck.ingest.cems` | The CEMS EMSR758 flood layers |
| `python -m landcheck.ingest.anar` | The ANAR 1% flood-hazard layer for the pilot zone |
| `python -m landcheck.ingest.egms` | The EGMS point extract for the pilot zone (`datasets/pilot-pechea/ground`) |
| `python -m landcheck.ingest.egms_cells` | The EGMS ground layer per 200 m cell |
| `python -m landcheck.ingest.ndvi_cells` | The summer vegetation layers per cell |
| `python -m landcheck.ingest.s1_cells` | Our Sentinel-1 flood layer per cell, from its water mask |
| `python -m landcheck.ingest.s1_raster` | A new version of a Sentinel-1 dataset with the layer's 10 m raster |
| `python -m landcheck.ingest.merge_datasets` | One dataset from several, for the container to serve |

Our Sentinel-1 method, its scenes and its unvalidated thresholds are in
[docs/S1_FLOOD_METHOD.md](docs/S1_FLOOD_METHOD.md) (`landcheck/processing/`). The checks against
the sources are in [docs/validation/README.md](docs/validation/README.md) and
[docs/landuse/](docs/landuse/README.md).

## Repository map

```text
landcheck/
  api/            FastAPI app (PRD Section 12) and its sample fixture
  core/           Shared parcel, Sentinel-2, result and config code (changes need its owner's review)
  modules/        Hazard modules: flood, ground, landuse, and flood_context
  ingest/         Commands that build dataset versions (table above)
  processing/     Our own satellite processing: Sentinel-1 flood extent and its CEMS comparison
  grid.py         Grid cells and the per-cell zone rule
  dataset_files.py, rasters.py   Writing and checking dataset folders and rasters
  pipeline.py     Runs every module on one parcel
config/           thresholds.yaml (versioned, placeholders) and grid.yaml
datasets/         Versioned datasets (see Data)
web/              React + Vite + MapLibre app
tests/            Pytest suite, including the API contract tests
docs/             PRD, layer format, methods, validation, setup and deployment guides
Dockerfile        CI stage, web build and the runtime image in one build
```

## Hazard modules

The API doesn't call the modules: it serves precomputed datasets. The modules compute results for
one parcel, for the ingest and for later use. Each one exposes:

```python
RISKS = ("ground_stability",)                 # the results it returns
def run(parcel: Parcel) -> list[ModuleResult]: ...
```

- **`Parcel`** gives `geom_wgs84`, `geom_utm`, `area_utm` (parcel plus buffer), `area_wgs84`, `bbox_wgs84` and `epsg`.
- **`ModuleResult`** has these fields: `risk`, `level`, `value`, `unit`, `confidence`, `summary`, `sources`, `date_range`, `method_version`, `details` and `coverage_status`.
- **`level`** stays `Unknown` unless a documented method sets it.
- **No data:** a module with no data for the parcel returns `no_coverage(...)`, never a low level.

`python -m landcheck.pipeline` runs every module on a small example plot in Timișoara. Without the local inputs under
`data/` (see [docs/GUIDE_DOWNLOAD_PECHEA_DATA.md](docs/GUIDE_DOWNLOAD_PECHEA_DATA.md)), each one
returns `no_coverage`.

Before using Sentinel-2 output, read defects D1 and D3 in PRD Section 6.2.

## Rules

[AGENTS.md](AGENTS.md) holds the full rules. The ones that shape every change:

1. No data is never low risk. Keep `observed`, `not_observed`, `no_coverage` and `not_assessed` apart.
2. No invented facts, values or capabilities. Flag unknowns for confirmation.
3. No risk class without a documented method, and no combined hazard score.
4. Every displayed value traces to its source, date, dataset version and method version.
5. Sample data is always labelled.
6. Store coordinates in WGS84 `(lon, lat)` and measure in the right UTM zone, never a hard-coded one.
7. Thresholds live in `config/thresholds.yaml`, and its version is bumped when they change.
8. Fail loudly: no silent fills.
9. Work from a GitHub issue, on a branch from `dev`, with tests. Open the PR into `dev`. Another person reviews it, and `main` is only updated from `dev`.
10. This repository is public: no secrets, `.env` files, server addresses or infrastructure details.

## Configuration

Configuration comes from environment variables or the repo-root `.env`, as listed in PRD Section
11.5 and [.env.example](.env.example). Credentials stay server-side and never reach the web
bundle. In the container, `python -m landcheck.api` listens on `0.0.0.0:${PORT:-3000}` and
serves both the API and the web app.

- **`LANDCHECK_DATASET_DIR`:** the dataset to serve. The container sets it to
  `datasets/pilot-pechea/v5`.
- **Sign-in:** `LANDCHECK_AUTH` is `off` by default, which CI uses too. With `on`, the API needs
  `LANDCHECK_ACCOUNTS_DB`, `LANDCHECK_SESSION_SECRET` and `LANDCHECK_INVITE_SEED` before it
  starts. `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `LANDCHECK_PUBLIC_URL` add Google
  sign-in. `python -m landcheck.api.accounts invites --count 5` prints invite codes.
- **Search engines:** with `LANDCHECK_PUBLIC_URL`, the app also serves `/robots.txt`,
  `/sitemap.xml` and a canonical link to that address (PRD Section 12.15).
- **Address search:** `LANDCHECK_GEOCODER_KEY`. Without it, the search box still takes Google
  Maps links and coordinates, and says address search is not available.
