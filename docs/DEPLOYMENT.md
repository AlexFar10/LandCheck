# Land Check: Deployment Plan

This is the plan for getting Land Check from GitHub to a live app on Coolify before the December 11 demo.

**This repository is public.** Do not add server IPs, dashboard URLs, tokens, open-port lists or other infrastructure details to this file. Keep them in the team's private notes.

## 1. Where we are

| Item | State |
|---|---|
| Live site | The Land Check app, the map and the API with the pilot dataset, not the old "under construction" page (checked December 11). [#149](https://github.com/AlexFar10/LandCheck/pull/149) brought `dev` into `main` on December 11 |
| Staging | Runs the real app from `dev`, and `/health` passes. The old DNS failure in builds no longer reproduces ([#6](https://github.com/AlexFar10/LandCheck/issues/6), closed December 2) |
| Deployable app | The root `Dockerfile` runs CI, builds React and serves the app and API from one container using the packaged pilot dataset |
| Auto-deploy | Off for now, and it will be turned on soon. Until then, a deployment starts only when someone clicks **Deploy** in Coolify. Once it is on, every push to `main` starts a deployment |
| Deployed branch | The deployed app serves `dev` until it is switched to serve `main` (Step 7) |
| Build pack | Dockerfile (Step 5). Raul confirms it in Coolify before the app serves `main` ([#55](https://github.com/AlexFar10/LandCheck/issues/55)) |
| CI | GitHub Actions passes on `dev`, including the container build. Coolify has not run it yet. The VPS agent's steps are in [`VPS_AGENT_TASK.md`](VPS_AGENT_TASK.md) |

**Do not merge to `main` until Coolify uses the Dockerfile build pack.** Under Railpack, the repo looks like a Python project with nothing serving port 3000, so a successful build could replace the working page with a broken app.

## 2. How deployment will work

```mermaid
flowchart LR
    A[Feature branch] -->|PR + CI| B[dev]
    B -->|Deploy| C[Staging on Coolify]
    B -->|Reviewed PR + CI| D[main]
    D -->|Deploy, automatic once Auto Deploy is on| E[Production on Coolify]
```

The app ships as **one Docker container**. FastAPI serves the API and the built React frontend on port 3000. Coolify builds the container, and its Traefik proxy sends visitors to it.

Every change on `main` is deployed. Once Auto Deploy is on, a push to `main` deploys by itself, and until then someone deploys by hand. Today team rules keep this safe, not branch protection: code reaches `main` through a PR from `dev`, and the person who merges it checks for a teammate's review and a green `CI passed` (Section 4).

Lint and tests also run **inside the Docker build**, so their results appear in each Coolify deployment log. If they fail, the image is not built and that deployment stops.

## 3. Deployment steps

| Step | Task | Owner | Due |
|---|---|---|---|
| 1 | Stabilize the server and repository | Bianca, server admin | Nov 23 |
| 2 | Fix Docker DNS on the server | Raul, server admin | Nov 24 |
| 3 | Replace the interim app stage with the API and frontend | Raul | Nov 25 |
| 4 | Test the container locally | Raul | Nov 25 |
| 5 | Configure Coolify | Raul, server admin | Nov 25 |
| 6 | Create staging from `dev` | Raul | Nov 26 |
| 7 | First production release, through a reviewed PR from `dev` ([#149](https://github.com/AlexFar10/LandCheck/pull/149), Ceca or Bianca reviews) | Raul | Dec 10 |
| 8 | Set up HTTPS and harden the server | Server admin | Nov 28 |
| 9 | Freeze and rehearse | Whole team | Dec 10 |

### Step 1: Stabilize

1. In Coolify, keep **Auto Deploy off** for the production app until Step 4 passes.
2. In GitHub, protect `main` and `dev` using the settings in [Section 6](#6-ci).
3. Send all new work to `dev`.

### Step 2: Fix Docker DNS

Run this on the server to test name resolution from inside a container:

```bash
docker run --rm busybox nslookup pypi.org
```

- If it **works**, retry the build. The earlier failure may have been temporary.
- If it **fails**, compare with `resolvectl status` on the host, then set working DNS servers in `/etc/docker/daemon.json`:

```json
{ "dns": ["<primary-dns>", "<secondary-dns>"] }
```

Restarting Docker briefly stops every container on the server, including Coolify. Agree on a time first, then run `sudo systemctl restart docker` and repeat the test.

### Step 3: Build the API and frontend image

The root [`Dockerfile`](../Dockerfile) builds three stages.

1. **`ci`** installs the project, then runs lint and tests. The runtime stage copies its success marker, so the image depends on passing checks.
2. **`web`** installs the locked JavaScript dependencies, runs the frontend lint and tests, and builds React.
3. **`app`** installs the API, copies the frontend build and runs `python -m landcheck.api` as a non-root user. FastAPI serves the API and the React build on `0.0.0.0:${PORT:-3000}`.

Keep the editable install because `core/config.py` resolves the thresholds relative to the checkout. The Dockerfile health check uses Python to call FastAPI's `/health`.

### Step 4: Test the container locally

This needs Docker and a few GB of free disk space. On Windows, run it with the Docker engine **inside WSL**.

```bash
docker build -t landcheck:local .
docker run --rm -p 127.0.0.1:3000:3000 -e "GIT_COMMIT=$(git rev-parse HEAD)" landcheck:local
```

The build output should include `===== CI: passed =====`. If Buildx collapses the output, add `--progress=plain`. Docker without Buildx does not accept that flag. In another terminal:

```bash
curl -f http://localhost:3000/health
curl -f http://localhost:3000/api/v1/layers
```

Open <http://localhost:3000> and check the pilot layers. `/health` reports `"status": "ok"`, `"dataset_id": "pilot-pechea"` and `"sample": false`.

### Step 5: Configure Coolify

Set these on the production application:

| Setting | Value |
|---|---|
| Repository | `AlexFar10/LandCheck` |
| Branch | `main` |
| Build Pack | **Dockerfile** (replaces Railpack) |
| Base Directory | `/` |
| Dockerfile Location | `/Dockerfile` |
| Ports Exposes | `3000` |
| Health check | Defined by the Dockerfile |
| Auto Deploy | Off until the first manual deploy succeeds. Turn it on after that (Step 7) |

Runtime environment variables:

| Variable | Value |
|---|---|
| `PORT` | `3000` |
| `LANDCHECK_DATASET_DIR` | Leave unset. The image sets it to the packaged pilot dataset, `/app/datasets/pilot-pechea/v5`. |
| `LANDCHECK_AUTH` | `off` (the default) or `on` for sign-in (PRD Section 12.8) |

With `LANDCHECK_AUTH=on`, also set the variables below. The app refuses to start if one is missing, and names the variable, never its value.

| Variable | Value |
|---|---|
| `LANDCHECK_ACCOUNTS_DB` | `/data/accounts.sqlite3` |
| `LANDCHECK_INVITE_SEED` | A random value of at least 32 characters. Secret. Changing it makes every unused invite code invalid |
| `LANDCHECK_SESSION_SECRET` | Another random value of at least 32 characters. Secret. Changing it signs everyone out |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional, for "Continue with Google". Mark the secret as secret in Coolify |
| `LANDCHECK_PUBLIC_URL` | The app's https address, without a trailing path. Google sign-in and search engines (#180) use it |

**Accounts volume.** In Coolify, add a persistent volume mounted at `/data`. The accounts file lives there, so accounts survive redeploys. The image creates `/data` owned by the app user, so a new volume is writable. Back up the file before removing the volume.

**Create the accounts file once.** The app never creates it. With `LANDCHECK_AUTH=on` it refuses to start if the file is missing, so an unmounted volume stops the app instead of starting it with no accounts and every used invite code valid again. So turn sign-in on in this order:

1. Add the `/data` volume and set `LANDCHECK_ACCOUNTS_DB`, `LANDCHECK_INVITE_SEED` and `LANDCHECK_SESSION_SECRET`, with `LANDCHECK_AUTH` still `off`. Deploy.
2. In the container's terminal in Coolify, run `python -m landcheck.api.accounts init`. It prints `Created /data/accounts.sqlite3.` Running it again changes nothing.
3. Set `LANDCHECK_AUTH=on` and redeploy.

Account IDs are random UUIDs (version 4), so they never repeat and say nothing about how many accounts exist.

**Schema upgrade (#177).** An accounts file made before #177 is at schema 1, where every account needed an invite. The first time the new app opens it, it copies the file to `accounts.sqlite3.schema1-<time>.bak` in the same folder, upgrades it to schema 2 in one transaction, and logs one line. Nothing is needed by hand. Delete the copy once sign-in works.

**Invite codes.** Run the commands in the container's terminal in Coolify. They read the same variables as the app:

```bash
python -m landcheck.api.accounts init                         # create the accounts file (once)
python -m landcheck.api.accounts invites --count 5            # codes 1 to 5, and which are used
python -m landcheck.api.accounts list                         # accounts and how they sign in
python -m landcheck.api.accounts remove someone@example.com   # also ends that account's sessions
```

Send each person their own code. Each code works once, for a password account. A Google account needs no code (#177).

**Known limits** (PRD 12.8):

- There is no password reset. To recover an account, run `remove EMAIL`, then send the person a new invite code so they can create the account again.
- Five wrong passwords for an email lock that email for 15 minutes, so anyone who knows a teammate's email can lock them out for that long. Waiting, or a restart, clears it.
- The attempt limits are kept in memory. They reset on a restart and only hold in one process, so the app runs one worker (`landcheck/api/__main__.py` sets it). Do not add workers.
- Signing out clears the cookie in that browser. A copied session cookie stays valid until it expires (12 hours) or the account is removed. To end every session at once, change `LANDCHECK_SESSION_SECRET`.
- Before recording the demo, create the accounts you need from fresh invite codes.

**Google.** The OAuth client is a "Web application" client in Google Cloud Console. Its authorized redirect URI must be exactly `{LANDCHECK_PUBLIC_URL}/auth/google/callback`, and its consent screen must be published or list the testers. Each environment (staging, production) needs its own redirect URI on the client. On the consent screen, the privacy policy link is `{LANDCHECK_PUBLIC_URL}/privacy.html` and the terms of service link is `{LANDCHECK_PUBLIC_URL}/terms.html`. Both pages are public with sign-in on (#175). Test sign-in on the deployed domain before December 8. Email and password sign-in works without Google, and `LANDCHECK_AUTH=off` stays the fallback for the demo.

The demo must run from the packaged dataset. Coolify's runtime `SOURCE_COMMIT` supplies the commit reported by `/health`. Use the Dockerfile `HEALTHCHECK` and leave the build target empty so the final stage and its CI dependency both run.

### Step 6: Create staging

Create a second Coolify application with the same settings, but track **`dev`** and use a separate domain. The team can then test integrated work without touching production.

If the server does not have room for two apps, skip staging and test the container locally before each release.

### Step 7: First production release

`main` takes `dev` only through a reviewed release PR ([PRD Section 17](PRD.md#17-git-workflow), rule 7). The first one is [#149](https://github.com/AlexFar10/LandCheck/pull/149). The automatic promotion job proposed in [#47](https://github.com/AlexFar10/LandCheck/pull/47) was dropped, and #47 is closed.

Before merging:

1. Confirm that Coolify uses the Dockerfile build pack (Step 5).
2. Open a PR from `dev` to `main`. The `Main only accepts dev` check fails a PR from any other branch, except `hotfix/*`.
3. In the description, list the PRs and the dataset version it brings, the deployments so far, and the release issue ([#55](https://github.com/AlexFar10/LandCheck/issues/55)).
4. Wait for a green `CI passed` and one teammate's approval, then merge with **Create a merge commit**, not squash or rebase, so `main` keeps the history of `dev` and the next release PR starts in step. No self-approval. These are team rules: the person who merges checks them.

After merging:

5. Point the deployed app at `main` if it still tracks `dev`, click **Deploy** in Coolify, and watch the build logs.
6. Confirm that the log shows `===== CI: passed =====` and that `/health` reports the merge commit and the dataset version.
7. Click through the full path in [PRD Section 21](PRD.md#21-demo-script).
8. Turn **Auto Deploy on** once the manual deploy has passed these checks, if it is not on yet. From then on, every push to `main` deploys by itself.
9. Tag the release on `main` (Step 9).

PRs merged into `dev` after this reach `main` in the next release PR (Section 4).

### Step 8: HTTPS and server hardening

**HTTPS:** set the app's domain in Coolify with an `https://` prefix, so Traefik can request a certificate. Ports 80 and 443 must be reachable. A real domain is preferred for the demo.

**Firewall:** use the hosting provider's firewall. Do not rely on UFW alone, because Docker-published ports can bypass it.

1. Put the Coolify dashboard on an HTTPS domain and confirm it works.
2. Allow public access to 80 and 443 only.
3. Restrict SSH to known addresses or a private network.
4. Close direct access to the Coolify ports listed in its [firewall guide](https://coolify.io/docs/knowledge-base/server/firewall).
5. Test the dashboard, a deployment and the app before ending the session.

Keep an existing SSH session open while changing firewall rules so that a mistake cannot lock everyone out.

**Search engines (#180).** With `LANDCHECK_PUBLIC_URL` set, the app serves `/robots.txt`, `/sitemap.xml` and a canonical link to that address (PRD Section 12.15). To get it listed on Google:

1. In Coolify, send the `www.` name to the bare domain (or the other way round), so the site answers on one address. Google sign-in needs that too, because its cookie belongs to one host.
2. In [Google Search Console](https://search.google.com/search-console), add a **Domain** property for the domain and verify it with the DNS TXT record it shows, at the domain's registrar.
3. Under **Sitemaps**, submit `sitemap.xml`.
4. Under **URL inspection**, inspect the home page and click **Request indexing**.

Google decides when, and how high, it lists the site. A search for the exact domain usually finds it within days of indexing. A general search such as "land check" may take much longer, or may never rank it first.

### Step 9: Freeze and rehearse

By December 10:

- [ ] `main` is tagged, for example `v0.1.0-demo`
- [ ] `/health` reports the tagged commit and dataset version
- [ ] The demo works on the deployed app
- [ ] The same demo works from a local container
- [ ] A recording or screenshots are saved by at least two people
- [ ] Rollback has been tested once
- [ ] No major merges are planned

## 4. Normal release

```bash
git switch dev
git pull --ff-only
```

1. Confirm that staging or the local container works.
2. Open a PR from `dev` to `main`.
3. Get a teammate's review and a green `CI passed` check. These are team rules: the person who merges checks them.
4. Merge with **Create a merge commit**, not squash or rebase, so `main` keeps the history of `dev`. If Auto Deploy is on, Coolify deploys by itself. If it is off, click **Deploy** in Coolify.
5. Check `/health` and the demo path.

## 5. Rollback

If production breaks:

1. Open the app in Coolify and go to **Rollback**.
2. Redeploy the last working image.
3. Check `/health` and the map.
4. Open a bug issue, then fix it through `dev`.

If no earlier image is available, revert the bad merge through a PR to `main`. Do not force-push `main`.

## 6. CI

The workflow is [`.github/workflows/ci.yml`](../.github/workflows/ci.yml). It runs on PRs and pushes to `dev` and `main`.

| Job | What it checks | Runs |
|---|---|---|
| Detect project parts | Whether `web/` and `Dockerfile` exist | Always |
| Main only accepts dev | PRs into `main` come from `dev` or `hotfix/*` | PRs into `main` |
| Repository safety | No real `.env` file is tracked | Always |
| Lint Python | Syntax errors and likely bugs with Ruff | Always |
| Test Python | `pytest` on Python 3.10 and 3.12 | Always |
| Build frontend | Install, lint, typecheck, test, build | When `web/package-lock.json` exists |
| Build and start container | Docker CI stage passes, image builds and `/health` responds on port 3000 | When `Dockerfile` exists |
| **CI passed** | All jobs above succeeded or were skipped | Always |

CI tests must not need network access or real credentials.

**Branch protection for `main` and `dev`:**

- Require a pull request
- Require 1 approval
- Dismiss stale approvals
- Require status check **`CI passed`**
- Require the branch to be up to date before merging
- Block force pushes and deletions

GitHub lists `CI passed` as a selectable check only after the workflow has run once.

### Seeing CI in Coolify

Coolify has no dedicated CI screen and no built-in "wait for GitHub CI" setting. Land Check runs lint and tests in the Docker build instead, so they are part of each deployment:

1. Open the application in Coolify.
2. Go to **Deployments** and open the latest one.
3. Read the log for these markers:

```text
===== CI: lint =====
===== CI: tests =====
===== CI: passed =====
```

| Result | What Coolify shows | What happens |
|---|---|---|
| Checks pass | Build continues to the app stage | New version deploys if its health check passes |
| Lint or test fails | Failed deployment with the error in the log | No new image is built, and the current version should stay live |
| Code unchanged | Docker may show the CI step as `CACHED` | The same inputs already passed. Use a forced rebuild to run it again |

GitHub remains the place for PR-only checks: source-branch rules, tracked `.env` files, Python 3.10 and frontend jobs.

**CI roadmap:**

1. Land this workflow on `dev` and fix anything the first run reports.
2. Make `CI passed` required on `dev` and `main`.
3. Add API contract tests with LC-21.
4. Add frontend checks when `web/` lands.
5. Add secret scanning, such as gitleaks, after checking the existing history.
6. Later, if Coolify should deploy only after GitHub CI passes, turn off Auto Deploy and trigger it with a [deploy webhook](https://coolify.io/docs/applications/sources/github/actions) from a job that depends on `CI passed`.

## 7. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Build cannot resolve a hostname | Docker DNS | Step 2 |
| Coolify still uses Railpack | Build Pack not changed | Set it to Dockerfile |
| Bad Gateway or 503 | App not on port 3000, or bound to `127.0.0.1` | Check Ports Exposes and the `uvicorn` host |
| Deployment fails health check | The API process failed to start or the dataset is unavailable | Read container logs and run Step 4 |
| `thresholds.yaml` not found | Non-editable install | Use `pip install -e` |
| Page loads but API calls fail | Wrong API base URL | Use same-origin `/api/v1` paths |
| HTTPS fails | Domain, DNS or port 80/443 problem | Check the domain and proxy logs |
| Coolify log stops after `CI: lint` or `CI: tests` | A check failed | Read the first error above it, fix it through a PR |
| No `CI:` lines in the log | Railpack is still active, a build target is set, or the step was cached | Check the Build Pack and target, then force a rebuild |
| `network mode 'coolify' not supported by buildkit` | Reported Coolify issue with Docker 29 | See [issue #9804](https://github.com/coollabsio/coolify/issues/9804) before changing the server |

## 8. References

- [Coolify health checks](https://coolify.io/docs/applications/configuration/health-checks)
- [Coolify GitHub auto-deploy](https://coolify.io/docs/applications/sources/github/auto-deploy)
- [Coolify with GitHub Actions](https://coolify.io/docs/applications/sources/github/actions)
- [Coolify firewall](https://coolify.io/docs/knowledge-base/server/firewall)
- [Securing a Coolify server](https://coolify.io/docs/knowledge-base/how-to/secure-your-server)
