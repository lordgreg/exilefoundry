# Deployment & Environments

ExileFoundry is a static multi-page application built with Vite. A single build pipeline produces both the production and development artifacts from the build environment without duplicating generated data or running any runtime network calls.

Delivery mechanics are binding per the [permanent delivery policy (#282)](../AGENTS.md#permanent-delivery-policy-282-2026-12-05) in `AGENTS.md`.

> **Base-path fix:** The live site at `https://exilefoundry.app/` was previously broken because `vite.config.ts` used `base: '/buildpath/'`, causing HTML on the custom domain to request `/buildpath/assets/...` (404). Setting `base: '/'` fixes asset resolution on the custom domain while preserving deep links and legacy hash forwarding.

---

## Environments

| Environment | URL | Hosting | Source Branch | `DEPLOY_ENV` | Indexing & Protections |
|---|---|---|---|---|---|
| **Production** | `https://exilefoundry.app` | GitHub Pages | `master` at a `v*` tag | `production` (default) | Indexed; `<link rel="canonical">` per page; ships `sitemap.xml` and `robots.txt` (`Allow: /`); no dev banner |
| **Development** | `https://dev.exilefoundry.app` | Cloudflare Pages | `preview` | `development` | `<meta name="robots" content="noindex, nofollow">` on every page; `robots.txt` (`Disallow: /`); no `sitemap.xml`; no canonical links; `DevBanner` shown |

`preview` is a derived branch rebuilt by `.github/workflows/dev-preview.yml`:
it is `develop` plus at most one open PR carrying the `dev-preview` label.
With no label it is exactly `develop`, so DEV keeps matching the accepted
staging branch. `develop` itself is never merged into or reverted; removing the
label rebuilds `preview` without that PR. Cloudflare's automatic preview
deployments for other branches stay disabled.

### Build-time Environment Contract

`vite.config.ts` and the documentation generator detect Cloudflare’s built-in `CF_PAGES_BRANCH=develop` or `CF_PAGES_BRANCH=preview`. No custom deployment variable is required. All other Cloudflare branches default to production; explicit `DEPLOY_ENV=production` remains a release safeguard, and `DEPLOY_ENV=development` remains available for local simulation. Vite exposes:

- `__BUILD_ENV__`: `'production' | 'development'`
- `__COMMIT_SHA__`: from `CF_PAGES_COMMIT_SHA`, falling back to `GITHUB_SHA`, or `''`
- `__APP_VERSION__`: from `package.json`

Official tree assets use the same validated Vite build plugin and URL namespace
for Cloudflare Pages DEV and GitHub Pages PROD. Builds are neutral by default.
Enabling asset packaging requires both `EXILEFOUNDRY_OFFICIAL_ASSETS=1` and an
external `EXILEFOUNDRY_OFFICIAL_ASSETS_DIR`; the static build fails closed if
the external root is missing. This mechanism is currently exercised with
synthetic fixtures only. The existing permission record does not authorize
hosting official artwork on either environment. See
[`ASSET-LICENSING.md`](./ASSET-LICENSING.md) before changing that scope.

`tests.html` always keeps `<meta name="robots" content="noindex" />` in production and is excluded from `sitemap.xml`.

---

## Branch Flow & CI Gate

```
feature/* ──(PR)──▶ develop ──(rebuild)──▶ preview ──(auto)──▶ dev.exilefoundry.app
                       │                                        (owner acceptance)
                       └──(promotion PR)──▶ master
                                               │  owner-authorized v* tag only
                                               ▼
                                  release.yml ──▶ deploy.yml (reusable)
                                               ▼
                          exilefoundry.app (GitHub Pages) + GitHub Release
```

- **Feature branches** open pull requests targeting `develop`.
- **`preview`** is rebuilt from `develop` plus at most one open PR carrying the `dev-preview` label, and deploys automatically to `https://dev.exilefoundry.app` via Cloudflare Pages. With no label it equals `develop`. This is where the owner accepts the change.
- **The label is a preview switch, not a merge.** Adding `dev-preview` previews an open PR before merge; removing it removes the PR from DEV. `develop` is never modified by the preview workflow.
- **Promotion** into `master` is an authorized pull request from `develop`.
- **Merging to `master` does not deploy production.** `.github/workflows/deploy.yml` is a reusable workflow that is invoked by `.github/workflows/release.yml`, which runs only for a pushed `v*` tag.
- **One hosting environment per target.** There is still one Cloudflare Pages project (production branch `preview`) and one GitHub Pages site (production); Cloudflare preview deployments for other branches stay disabled.

### On-demand DEV preview (`dev-preview.yml`)

- Add the `dev-preview` label to an open PR targeting `develop`. Only the
  repository owner can add it; the workflow ignores labels added by anyone else.
- The workflow rebuilds `preview` as `develop` plus that PR, runs `npm test` and
  the development build, then force-pushes `preview`. Cloudflare deploys the new
  commit to `https://dev.exilefoundry.app`.
- Only one open PR may carry the label. If two do, the workflow comments on both
  and stops; remove the label from one and re-add it to the other.
- Remove the label (or close the PR) to rebuild `preview` from `develop` alone.
  The PR leaves the DEV domain without touching `develop`.
- A failed merge or build leaves the last good `preview` deployment in place and
  comments on the PR. `develop` is never modified, so the promotion PR and
  `Required validation` are unaffected.
- Fork PRs are not previewed; the write token and the derived branch are limited
  to branches in this repository.

### Required CI check

The required PR check is the stable `CI` workflow (`ci.yml`) job named
**`Required validation`**, which depends on the `Core validation` job. That core
job runs unit tests, the standalone compatibility typecheck (no duplicate `tsc`
pass), cross-game compatibility, the application build, and generated-data
integrity. The job names are the status-check contexts, so rename them only
together with the ruleset.

Specialist reusable checks run on matching path changes: `validate-builds.yml`,
`validate-poe2-builds.yml`, `validate-skill.yml`, `validate-assets.yml`. They
also run comprehensively for promotion PRs targeting `master`; unknown or shared
changes fall back conservatively to running them. `validate-meta.yml` is
consolidated into `ci.yml`; its test and build work was already covered there.

**Owner-only step (ruleset):** in GitHub **Settings → Rules → Rulesets**, add
`Required validation` as a required status check on both `develop` and
`master`. On `develop` enable the strict latest-base policy (the branch must be
up to date with `develop` before merge). This cannot be committed to the
repository.

### Release and production deploy

1. The owner merges the green promotion PR into `master`.
2. The owner creates and pushes an annotated `v<version>` tag on the validated
   `master` commit.
3. `.github/workflows/release.yml` validates the tag format, the version in
   `package.json`, and that the tagged commit is on `master` ancestry.
4. `release.yml` calls the reusable `.github/workflows/deploy.yml`, whose
   `build` job runs `npm test`, `npm run build` (`presets:build`,
   `builds:build`, `tsc -b`, `vite build` with `DEPLOY_ENV=production`) and the
   committed-generated-data check, and whose `deploy` job has `needs: build`.
   A failed build therefore never reaches `deploy`.
5. After the deploy succeeds, `release.yml` creates the GitHub Release from the
   matching `CHANGELOG.md` section.

There is no manual-dispatch production bypass. A plain `master` push, a branch
push or a local build never publishes production. Re-tagging an already released
version is not a deployment mechanism; a new release needs a new version.

### Scheduled automation activation

`refresh-assets.yml` (02:17 UTC), `refresh-economy.yml` (04:23 UTC) and
`refresh-feedback.yml` (05:37 UTC) each own one automation branch
(`automation/refresh-assets`, `automation/refresh-economy`,
`automation/refresh-feedback`), explicitly check out `develop`, update against
the latest `develop`, open or update exactly one PR with no auto-merge, keep the
last known good data on failure and avoid timestamp-only churn.
`refresh-economy.yml` refreshes both games' tiers independently; there is no
separate PoE 2 economy workflow.

Scheduled workflows only run once their definitions exist on the repository
default branch. The owner must merge or promote the workflow definitions before
the cron activates; the jobs themselves always check out `develop`, not the
default branch.

A `GITHUB_TOKEN` push does not trigger workflows, so each refresh job dispatches
`ci.yml` on its own head branch with the least-privilege `actions:write`
permission. A stricter GitHub App token is optional if the owner later wants
automation PRs to trigger CI without an explicit dispatch.

### Historical: master-push deployment (superseded)

The earlier design deployed production directly from a `master` push
(`deploy.yml` on `on: push: branches: [master]`) and ran `npm test`/CI inside
the deploy job. That wording is retained here as history only. It is superseded
by the tag-triggered release flow above; do not reintroduce a branch-push
production deploy, and do not treat a `master` merge as a release.

---

## Owner-Side Setup (One-Time)

These steps require repository admin / Cloudflare account access and are not automated in git:

### 1. Create `develop` Branch & Required Checks

1. Create and push the `develop` branch from `master`:
   ```bash
   git checkout master && git pull
   git checkout -b develop
   git push -u origin develop
   ```
2. In GitHub **Settings → Rules → Rulesets**, protect `master` and `develop`:
   require pull requests, and require the `Required validation` status check.
   On `develop`, use the strict latest-base policy.
3. Create a tag ruleset for `refs/tags/v*` that restricts creation, update and
   deletion to the owner/maintainer bypass list. This tag ruleset is the
   owner-authorization mechanism for production; repository code cannot verify
   who pushed a tag.
4. Optionally add the owner as a required reviewer on the `github-pages`
   environment. The deploy job pauses for that approval before publishing.

### 2. Cloudflare Pages Project (`dev.exilefoundry.app`)

1. In the Cloudflare dashboard, go to **Workers & Pages → Create → Pages → Connect to Git** and select the `lordgreg/exilefoundry` repository.
2. Configure the project:
   - **Project name:** `exilefoundry-dev` (or preferred name)
   - **Production branch:** `preview`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Environment variables** (set for **both** Production and Preview deployments):
     - `NODE_VERSION` = `22`
3. Under **Settings → Builds & deployments**, keep **Preview deployments** disabled. The production branch `preview` is the only deployment target; it is the derived on-demand lane described above.
4. Create the `dev-preview` label under GitHub **Issues → Labels**.
5. Create the `preview` branch by merging the preview workflow to `develop` and letting the resulting push run once. If you want that first push to deploy directly, set the production branch to `preview` before the push.
6. Changing the production branch alone does not deploy an existing commit. If you switch after `preview` exists, create a deploy hook for `preview` (Settings → Build → Add deploy hook) and POST the hook URL once.
7. Under **Custom domains**, add `dev.exilefoundry.app`.
8. Add the DNS record in Cloudflare DNS for `exilefoundry.app`:
   - **Type:** `CNAME`
   - **Name:** `dev`
   - **Target:** `<cloudflare-pages-project>.pages.dev` (e.g. `exilefoundry-dev.pages.dev`)
   - **Proxy status:** Proxied (orange cloud) so Cloudflare terminates TLS for `dev.exilefoundry.app`.

---

## Old-URL Behaviour

- **GitHub Pages custom domain redirect:** Requests to `https://lordgreg.github.io/buildpath/...` are redirected by GitHub Pages to `https://exilefoundry.app/...`. With `base: '/'`, all `/assets/...` and relative page links (`./filter.html`, `./builds.html`, `./build.html?...`) resolve cleanly at the root.
- **Legacy filter hash forwarding:** `index.html` retains its inline redirect script (`window.location.replace('./filter.html' + window.location.hash)`), so old `index.html#<state>` links forward to `/filter.html#<state>`.

---

## Verification

### Local Build Smoke Tests

```bash
# Production build check (root assets, canonical links, sitemap.xml, no noindex on index.html)
npm run build

# Development build check (noindex, nofollow, DevBanner, no sitemap.xml, no canonical)
CF_PAGES_BRANCH=develop CF_PAGES_COMMIT_SHA="$(git rev-parse HEAD)" npm run build
```

### Live URL Checks

- **Production:**
  - `https://exilefoundry.app/` — HTTP 200, assets load from `/assets/...`, `<link rel="canonical" href="https://exilefoundry.app/">`, no `noindex`, no `DEV ENVIRONMENT` banner.
  - `https://exilefoundry.app/filter.html` and `https://exilefoundry.app/build.html` — HTTP 200, matching `<link rel="canonical">`.
  - `https://exilefoundry.app/sitemap.xml` — HTTP 200, lists public pages (`tests.html` excluded).
  - `https://exilefoundry.app/robots.txt` — HTTP 200, `Allow: /` and `Sitemap: https://exilefoundry.app/sitemap.xml`.
- **Development:**
  - `https://dev.exilefoundry.app/` — HTTP 200, `DEV ENVIRONMENT` banner visible with short commit SHA link and production link, `<meta name="robots" content="noindex, nofollow">`, no `<link rel="canonical">`.
  - `https://dev.exilefoundry.app/sitemap.xml` — 404 / absent.
  - `https://dev.exilefoundry.app/robots.txt` — `Disallow: /`.

---

## Rollback & Redeploy Runbook

### Production (GitHub Pages)

Production is only ever the artifact built by a `v*` tag run.

1. **Fast rollback via workflow re-run:** In GitHub **Actions → Release**, open the last known-good tag run and use **Re-run all jobs** so the reusable deploy runs again from that verified commit.
2. **Code rollback:** Revert the offending commit on `master` through a promotion PR (never a direct push), wait for `Required validation`, then push a new `v*` tag. A reverted commit alone changes nothing in production.
3. `deploy.yml` is reusable and has no manual production dispatch; do not add one.

### Development (Cloudflare Pages)

1. **Dashboard rollback:** In Cloudflare **Workers & Pages → `exilefoundry-dev` → Deployments**, select the previous healthy deployment and click **Rollback to this deployment**.
2. **Redeploy:** Trigger a retry in Cloudflare Pages, re-run the `DEV preview` workflow, or push a revert/fix commit to `develop`.
3. **Drop a previewed PR:** remove its `dev-preview` label; the next rebuild leaves it out.
