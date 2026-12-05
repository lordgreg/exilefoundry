# Deployment & Environments

ExileFoundry is a static multi-page application built with Vite. A single build pipeline produces both the production and development artifacts from the build environment without duplicating generated data or running any runtime network calls.

> **Base-path fix:** The live site at `https://exilefoundry.app/` was previously broken because `vite.config.ts` used `base: '/buildpath/'`, causing HTML on the custom domain to request `/buildpath/assets/...` (404). Setting `base: '/'` fixes asset resolution on the custom domain while preserving deep links and legacy hash forwarding.

---

## Environments

| Environment | URL | Hosting | Source Branch | `DEPLOY_ENV` | Indexing & Protections |
|---|---|---|---|---|---|
| **Production** | `https://exilefoundry.app` | GitHub Pages | `master` | `production` (default) | Indexed; `<link rel="canonical">` per page; ships `sitemap.xml` and `robots.txt` (`Allow: /`); no dev banner |
| **Development** | `https://dev.exilefoundry.app` | Cloudflare Pages | `develop` | `development` | `<meta name="robots" content="noindex, nofollow">` on every page; `robots.txt` (`Disallow: /`); no `sitemap.xml`; no canonical links; `DevBanner` shown |
| **PR Previews** | — | Cloudflare Pages | Disabled | — | Owner reviews approved changes on develop |

### Build-time Environment Contract

`vite.config.ts` and the documentation generator detect Cloudflare’s built-in `CF_PAGES_BRANCH=develop`. No custom deployment variable is required. Non-develop Cloudflare branches default to production; explicit `DEPLOY_ENV=production` remains a release safeguard, and `DEPLOY_ENV=development` remains available for local simulation. Vite exposes:

- `__BUILD_ENV__`: `'production' | 'development'`
- `__COMMIT_SHA__`: from `CF_PAGES_COMMIT_SHA`, falling back to `GITHUB_SHA`, or `''`
- `__APP_VERSION__`: from `package.json`

`tests.html` always keeps `<meta name="robots" content="noindex" />` in production and is excluded from `sitemap.xml`.

---

## Branch Flow & CI Gate

```
feature/* ──(PR)──▶ develop ──(PR)──▶ master
                       │                 │
                       ▼                 ▼
              dev.exilefoundry.app  exilefoundry.app
               (Cloudflare Pages)   (GitHub Pages)
```

- **Feature branches** open pull requests targeting `develop`.
- **`develop`** deploys automatically to `https://dev.exilefoundry.app` via Cloudflare Pages.
- **`master`** is the only branch that deploys to production (`https://exilefoundry.app`) via `.github/workflows/deploy.yml`.

### Why Production Cannot Be Promoted by a Failed CI Run

1. In `.github/workflows/deploy.yml`, the `deploy` job has `needs: build`.
2. The `build` job runs `npm test`, `npm run build` (`presets:build`, `builds:build`, `tsc -b`, `vite build` with `DEPLOY_ENV=production`), and verifies `src/generated` has no uncommitted or untracked diff.
3. If any test, typecheck, build step, or generated-data check fails, the `build` job fails and GitHub Actions **does not run** `deploy`.
4. Pull requests are additionally gated by `.github/workflows/ci.yml` (which runs `npm test`, `npm run test:compat:poe2`, `npx tsc -p scripts/compat/tsconfig.json`, and `npm run build`).

---

## Owner-Side Setup (One-Time)

These steps require repository admin / Cloudflare account access and are not automated in git:

### 1. Create `develop` Branch & Branch Protection

1. Create and push the `develop` branch from `master`:
   ```bash
   git checkout master && git pull
   git checkout -b develop
   git push -u origin develop
   ```
2. In GitHub **Settings → Branches**, protect `master` (require pull requests and passing CI checks before merge) and `develop` (require PRs from feature branches).

### 2. Cloudflare Pages Project (`dev.exilefoundry.app`)

1. In the Cloudflare dashboard, go to **Workers & Pages → Create → Pages → Connect to Git** and select the `lordgreg/exilefoundry` (current `buildpath`) repository.
2. Configure the project:
   - **Project name:** `exilefoundry-dev` (or preferred name)
   - **Production branch:** `develop`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Environment variables** (set for **both** Production and Preview deployments):
     - `NODE_VERSION` = `22`
3. Under **Settings → Builds & deployments**, keep **Preview deployments** disabled for pull requests.
4. Under **Custom domains**, add `dev.exilefoundry.app`.
5. Add the DNS record in Cloudflare DNS for `exilefoundry.app`:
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

1. **Fast rollback via workflow re-run:** In GitHub **Actions → Deploy to GitHub Pages**, open the last known-good run on `master` and click **Re-run all jobs** (re-deploys the verified artifact from that commit).
2. **Code rollback:** Revert the offending commit on `master` via PR (or `git revert <sha>`) so CI re-runs `npm test` + `npm run build` and deploys the reverted state.

### Development (Cloudflare Pages)

1. **Dashboard rollback:** In Cloudflare **Workers & Pages → `exilefoundry-dev` → Deployments**, select the previous healthy deployment and click **Rollback to this deployment**.
2. **Redeploy:** Trigger a retry in Cloudflare Pages or push a revert/fix commit to `develop`.
