# AGENTS.md

Onboarding for agents working in this repository. See
[Architecture](./docs/architecture.md) for design rationale and
[CHANGELOG.md](./CHANGELOG.md) for release history.

## Working style — KISS

- Reuse before adding: existing components, adapters, scripts, schemas,
  workflows and validators. Implement the smallest complete slice that solves
  the issue.
- No intermediate confirmation for ordinary implementation decisions. Decide,
  implement, verify and report. Stop only for a material scope or architecture
  change, a destructive or irreversible action, or missing access.
- **Orchestrate when the work splits into real parts.** Use subagents with
  explicit file ownership and dependency order, never two writers in the same
  worktree, and one integrator who assembles the parts, runs the verification
  and owns the PR. Small, single-file changes stay in one agent.
- Agents own the whole loop: worktree, dependencies, dev server, fixtures,
  browser runs, tests, screenshots, CI monitoring and troubleshooting. The
  owner reviews the PR and accepts the merged result on
  `https://dev.exilefoundry.app`.
- Keep large storage on disk: worktrees, clones, dependencies and caches go
  under `${XDG_CACHE_HOME:-$HOME/.cache}/opencode` (or the configured root),
  never `/tmp`, `/dev/shm` or another RAM-backed filesystem.
- Fix critical defects in the current PR. File noncritical improvements as
  focused follow-up issues instead of growing the PR.
- Use the assigned models; add no model, provider or fallback policy unless the
  owner asks.
- Conventional Commits (`feat:`, `fix:`, `chore:`, `refactor:`, `docs:`,
  `test:`). Never bundle unrelated changes, force-push or rewrite shared
  history.
- Track work in the GitHub issue and its Project status. Use non-closing
  references (`Refs #123`) until closure is authorized; never merge, publish or
  release without explicit owner authorization.

## Visual changes need before/after evidence

Any change to a page, component, layout, tree visual, theme or interaction
requires images in the PR description:

1. Capture the current implementation **before** editing.
2. Capture the finished implementation at the **final tested revision**.
3. Use comparable data, state, theme and viewport on both sides.
4. Include desktop **and** mobile.
5. Embed the images directly in the GitHub PR description and verify they
   render there — not just in a local viewer.
6. Add a caption saying what changed, plus the tested commit SHA and the DEV
   acceptance URL.

Use durable references (images uploaded to the PR, or committed files served
from the repository). Local paths, session temp files and expiring CI artifact
URLs are not evidence. No credentials, private data or unauthorized artwork in
screenshots, and keep evidence out of production bundles.

## Permanent delivery policy (#282, 2026-12-05)

Feature branches target `develop`; the owner merges the green PR. `develop`
deploys automatically to DEV (Cloudflare Pages, `https://dev.exilefoundry.app`).
`master` is the production baseline, and **merging to `master` never deploys**:

```
feature/* ──green PR──▶ develop ──auto──▶ dev.exilefoundry.app
                          │                       │ owner acceptance
                          ▼                       ▼
                   (no production)   promotion PR ──▶ master
                                                          │
                                          owner-authorized v* tag
                                                          ▼
                                release.yml ──▶ deploy.yml ──▶ GitHub Pages
                                          + GitHub Release from CHANGELOG.md
```

- The required PR check is the `CI` workflow's `Required validation` job. Rename
  the workflow and the job together with the branch ruleset.
- No automatic PR preview deployments, no second hosting environment.
- There is no manual production dispatch: only a pushed `v*` tag releases.

## GitHub workflows

| Workflow | Trigger | What it does |
|---|---|---|
| `ci.yml` | every PR, `workflow_dispatch` | `Core validation`: `yaml:validate`, preset and build compilation, tests, `tsc -b`, build, generated-data integrity. Detects changed areas and calls the specialist checks below (comprehensive for `master` promotion PRs). Exposes the stable required check `Required validation`. |
| `validate-builds.yml` | called by `ci`, nightly, manual | PoE 1 build pipeline: compile every guide YAML, run the pinned PoB oracle, fail on unverified or drifted measurements. |
| `validate-assets.yml` | called by `ci`, weekly, manual | Asset registry, licensing and provenance tests plus the synthetic inventory coverage report. |
| `deploy.yml` | called by `release.yml` only | Reusable production deploy: `npm test` + `npm run build` with `DEPLOY_ENV=production`, then publish to GitHub Pages. |
| `release.yml` | `v*` tag push | Verifies tag version, `package.json`, `CHANGELOG.md` section and `master` ancestry, calls `deploy.yml`, then creates the GitHub Release from the changelog. |
| `refresh-assets.yml` | 02:17 UTC daily, manual | Checks upstream export metadata and updates the single `automation/refresh-assets` PR against `develop`; never fetches asset bytes. |
| `import-official-assets.yml` | called by `deploy`, manual | Clones the pinned GGG tree exports, validates them into `.cache/official-assets`, and uploads them for the deploy build. |
| `refresh-economy.yml` | 04:23 UTC daily, manual | Refreshes poe.ninja economy tiers for PoE 1 and PoE 2 independently and updates `automation/refresh-economy`. |
| `refresh-feedback.yml` | 05:37 UTC daily, manual | Re-reads guide feedback reactions and bakes the counts into `automation/refresh-feedback`. |
| `check-quest-rewards.yml` | Mondays 05:17 UTC, manual | Compares wiki quest-reward data with the committed baseline and opens or comments on a review issue when it moved. |

Refresh workflows keep the last known good data on failure, never auto-merge,
and dispatch `ci.yml` on their own branch because `GITHUB_TOKEN` pushes do not
trigger workflows. Scheduled workflows only start once their definitions are on
the default branch.

## What this is

ExileFoundry ships verified Path of Exile 1 guides and build-specific loot
filters for PoE 1 and PoE 2. Filters are generated client-side with no account
or runtime network calls. Production is a static GitHub Pages site at
`https://exilefoundry.app/`; DEV is Cloudflare Pages.

- One repository, one site; share the framework-free core and separate each
  game's data, patch facts and generated artifacts. Never widen a rule or fall
  back to PoE 1 data when handling PoE 2.
- Preserve PoE 1 URL hashes, share codes, saved builds, My rules, directory
  handles, filter filenames and emitted bytes for fixed inputs.
- Deliver filters first; a failed PoE 2 build verification blocks verified PoE 2
  guides only.
- Use the [build skills](./agents/skills/README.md) as the source of truth
  for generating and reviewing guides.

## Commands

```bash
npm install
npm run dev        # http://localhost:5173/ (builds docs first)
npm test           # yaml:validate + presets + builds + vitest + node tests
npm run build      # validate + presets + builds + docs + tsc -b + vite build
npm run typecheck  # tsc -b
npm run browser:shared-site   # shared-site browser check
```

Script naming: a script that targets one game carries a `-poe1` or `-poe2`
suffix (including its directory); a shared script keeps a neutral name and
handles both games in the same file.

Data and build scripts (only when touching generated data or measurements):

```bash
npm run presets:build          # YAML -> src/generated/poe1/presets.json (schema-validated)
npm run presets:build:poe2
npm run extract:repoe          # RePoE base data and registries
npm run extract:repoe:poe2
npm run economy:refresh        # poe.ninja tiers
npm run quest-rewards:refresh  # re-capture quest rewards; --check to compare
npm run builds:build           # validate src/builds-poe1/*.yaml -> src/generated/poe1/builds/
npm run builds:patch-facts     # content hashes of the pinned tree and gem data
npm run builds:sign -- --build <id> --section summary --by "name"
npm run builds:verify          # measure checkpoints and validate technical correctness
npm run builds:verify:pool     # one seed per worker process
npm run builds:publish-pobs    # release only: create pobb.in pastes
npm run builds:check           # every published code loads in PoB with the same counts
```

- Measurement needs a pinned PoB checkout at `.cache/pob/src` plus LuaJIT and
  `lua-utf8`. `npm test` compiles builds but does not run PoB.
- The oracle stays warm: one LuaJIT process per Node process serves measurement
  requests (~1.9 s cold, mostly PoB boot). `ORACLE=spawn` restores one process
  per call for debugging.
- The `:pool` variants run one seed per child process (`--workers=N` or
  `BUILD_WORKERS`, default `min(8, cores-1)`) and merge shards in report order,
  so reports stay byte-identical to a serial run.
- `src/generated/poe1/builds` has one writer at a time. Pipeline scripts take
  `.cache/builds/pipeline.lock`; a second run stops with the holder's name.
- The `builds:*` dispatcher is PoE 1 only.

## Architecture

```
src/core/      framework-free domain (no React imports)
  archetypes/  build archetype types, validator, curated matrix
  assets/      asset registry, licensing, official tree assets
  audit/       filter behaviour audit catalog, matcher report, goldens
  builds/      guide steps, progression, tree routes, ratings, publish
  data/        base types (generated), economy, overrides
  demo/        loot simulator logic
  filter/      rule model, presets, emit, validator, generator, goldens
  games/       game capabilities and adapters
  poe2/        PoE 2 specifics
  preview/     first-match rule matcher and sample items
  rules/       custom rules, keys, templates, share codes
src/ui/        wizard, changelog, URL state, preview, rule editor, tree views
src/sync/      download, clipboard, File System Access (folder writing)
src/compiled-data/      accessors over the generated presets
src/presets/   authored data: poe1|poe2 filter presets, gear, quest rewards
src/schema/    all JSON schemas
src/builds-poe1/  guide YAML per build (authored steps)
src/builds-poe2/  PoE 2 guide and config
src/generated/    compiled JSON presets, economy, builds — committed
scripts/          YAML compiler, extractors, build pipeline, CI helpers
agents/skills/    guide generator/reviewer instructions
```

- Multi-page Vite build: `index.html`, `builds.html` (catalogue), `build.html`
  (guide), `filter.html` (builder), `poe2-filter.html`, `changelog.html`,
  `filter-simulator.html` (loot simulator) and `filter-audit.html` (behaviour audit).
  `npm run docs:build` renders `docs/*.md` into `public/docs/`.
- No router: wizard state lives in the URL hash, which gives shareable links.
- YAML is the editable source; the browser only imports the compiled JSON,
  validated against JSON Schema (Ajv) at build time.

## Hard conventions (do not break)

- `src/core` must **not** import React.
- Emit output is deterministic: stable section/rule order, LF line endings.
  Filters are **ASCII-only** (asserted in tests).
- **Never** put a unique item name in a `BaseType` condition — the game rejects
  the entire filter. Reference the base type instead.
- No network, no secrets, no analytics in the browser.
- Presets are YAML; compiled JSON is committed and schema-validated.
- **Guide steps are authored, never generated from their trigger** (D32). A step
  id is stable; moving a trigger must not rename a URL, a PoB set or a
  measurement key. There are no step-id aliases or URL fallbacks.
- **Gem attribute shortfalls are reported, not enforced.** The oracle records
  every gem's Str/Dex/Int requirement and the character's attributes, and
  `builds:verify` keeps the shortfalls in the report.
- "My rules" are keyed by selection; presets always regenerate from the latest
  preset version.

## Constraints worth knowing

- **OAuth is frozen**: sync means the filesystem (File System Access API), not an
  account upload.
- **poe.ninja economy only** — the builds API is closed to third parties. Never
  scrape the builds API; the filter builder offers no ladder or meta snapshot.
- The **`BaseType` registry is the safety net**: every name in every generated
  filter must exist in `src/core/data/known-base-types.json`. A typo must fail
  the build, not the user's filter. RePoE gaps go in the reviewed
  `base-types-extra.json`; dropped or renamed bases in
  `base-types-removed.json`. Check additions and removals against the game's own
  item data — one unknown name makes the client refuse the whole filter.
- Generated data (`base-types.json`, `known-base-types.json`,
  `src/generated/*.json`) is committed so builds never depend on the network.
- Only source-specific permitted assets; no game resource extraction or
  competitor scraping. Official tree exports are approved for fan-content
  display under `src/core/assets/official-tree/sources.ts`: they stay out of
  git, are imported by the workflow, and are bundled into the deployed site.

## Testing

- Add a test only for a confirmed bug. Keep it focused: it should fail without
  the fix and pass with it.
- Don't add tests just for coverage or because a feature changed. Run the
  existing checks relevant to the change.

## Where to look

| Task | Start here |
|---|---|
| Change a filter preset / family / ascendancy | `src/presets/<game>/filter/group-*.yaml` |
| Budget gear / archetype gear profiles | `src/presets/poe1/gear/` |
| Quest reward sources | `src/presets/poe1/quest-rewards.yaml` |
| Guide steps: roots, sub-steps, triggers | `src/core/builds/steps.ts` |
| Which direction a step spends points in | `src/core/builds/tree-route.ts` |
| Review a build | `docs/validation.md`, `agents/skills/poe-guide-reviewer/` |
| Pantheon and bandit data | `src/presets/poe1/pantheon.yaml` |
| PoE 2 guide and config | `src/builds-poe2/` |
| Schema validation | `src/schema/`, `scripts/yaml-validator.mjs` |
| Build art and PoB assets | `public/builds/` |
| Filter output | `src/core/filter/` (`generate.ts`, `emit.ts`) |
| Custom rules, templates, share codes | `src/core/rules/` |
| Rule matching / preview | `src/core/preview/match.ts` |
| Behaviour audit page / report | `src/core/audit/`, `src/ui/TestsPage.tsx` |
| Visitor feedback | `scripts/feedback-poe1/refresh.mjs`, `.github/workflows/refresh-feedback.yml` |
| Base types / economy data | `src/core/data/`, `src/generated/` |
| UI, URL state, shared header | `src/ui/` (`SiteHeader.tsx`, `InventoryPanel.tsx`) |
| Folder writing / download | `src/sync/` |
| CI, environments, release mechanics | `.github/workflows/`, [delivery policy](#permanent-delivery-policy-282-2026-12-05) |
| PR body and required evidence | `.github/PULL_REQUEST_TEMPLATE.md` |

## Legal

This product isn't affiliated with or endorsed by Grinding Gear Games in any
way. Base item data from RePoE; economy data, when shown, from poe.ninja. The
disclaimer stays visible in the UI.
