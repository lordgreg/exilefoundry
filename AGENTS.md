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
- Agents own the implementation loop: worktree, dependencies, dev server,
  fixtures, browser runs, tests, screenshots and opening the PR. Do not wait
  for CI: once the PR is open or the local result/demo is delivered, report the
  link and the checks still running, then end the turn. The owner reviews the
  PR and accepts the merged result on `https://dev.exilefoundry.app`.
- **CI is not an agent gate.** Never poll, sleep on or hold a turn open for a
  workflow run. Report the run link and its pending state; the owner merges the
  green PR.
- Keep large storage on disk: worktrees, clones, dependencies and caches go
  under `${XDG_CACHE_HOME:-$HOME/.cache}/opencode` (or the configured root),
  never `/tmp`, `/dev/shm` or another RAM-backed filesystem.
- Fix critical defects in the current PR. Report noncritical improvements to
  the owner instead of growing the PR; do not create issues for them.
- Use the assigned models; add no model, provider or fallback policy unless the
  owner asks.
- Conventional Commits (`feat:`, `fix:`, `chore:`, `refactor:`, `docs:`,
  `test:`). Never bundle unrelated changes, force-push or rewrite shared
  history.
- A fix that needs before/after evidence ships as a new PR. Create that PR
  directly and attach the evidence; do not create, comment on or update issues
  as a side effect. Do issue work only when the owner explicitly asks for it.
  Never merge, publish or release without explicit owner authorization.

## Visual changes need before/after evidence

Any change to a page, component, layout, tree visual, theme or interaction
ships as a new PR and requires images in the PR description. Open the PR
directly; do not create a tracking issue for it unless the owner asks:

1. Capture the current implementation **before** editing.
2. Capture the finished implementation at the **final tested revision**.
3. Use comparable data, state, theme and viewport on both sides.
4. Include desktop **and** mobile.
5. Embed the images directly in the GitHub PR description and verify they
   render there — not just in a local viewer.
6. Add a caption saying what changed, plus the tested commit SHA and the DEV
   acceptance URL.

Upload the images to the GitHub PR description itself and verify they render
there. Do not commit evidence images to the repository; `docs/evidence/` is
legacy review material, not the destination for new PR evidence. Local paths,
session temp files and expiring CI artifact URLs are not evidence in a PR.

When no PR is involved, capture the local before/after images, store them under
`${XDG_CACHE_HOME:-$HOME/.cache}/opencode` or `/tmp`, and present them to the
user. Those files are review material, not repository content.

No credentials, private data or unauthorized artwork in screenshots, and never
place review screenshots in `public/` or another production bundle.

## Permanent delivery policy (#282, 2026-12-05)

Feature branches target `develop`; the owner merges the green PR. `develop`
deploys automatically to DEV (Cloudflare Pages,
`https://dev.exilefoundry.app`). A derived `preview` branch is rebuilt from
`develop` plus all eligible open PRs labelled `preview` and is served on
`https://preview.exilefoundry.app`. `master` is the production baseline, and
**merging to `master` never deploys**:

```
feature/* ──green PR──▶ develop ──auto──▶ dev.exilefoundry.app
                          │
                          └──rebuild──▶ preview ──auto──▶ preview.exilefoundry.app
                          │                                      │ owner acceptance
                          ▼                                      ▼
                   (no production)   promotion PR ──▶ master
                                                          │
                                          owner-authorized v* tag
                                                          ▼
                                release.yml ──▶ deploy.yml ──▶ GitHub Pages
                                          + GitHub Release from CHANGELOG.md
```

- The required PR check is the `CI` workflow's `Required validation` job. Rename
  the workflow and the job together with the branch ruleset.
- `preview` is rebuilt by `preview.yml` from `develop` plus all eligible open
  PRs labelled `preview`, in ascending PR-number order; removing a label
  removes that PR from the preview. Validation runs with read-only permissions;
  the publish job alone can update the preview branch.
- There is still one Cloudflare Pages project and one GitHub Pages site:
  `dev` points at the production branch `develop`, `preview` at the `preview`
  branch alias. No separate project or worker.
- There is no manual production dispatch: only a pushed `v*` tag releases.

### On-demand DEV preview

- The owner can add `preview` to multiple open PRs targeting `develop`
  from branches in this repository. The workflow rebuilds from the latest
  `develop`, attempting each eligible PR in ascending PR-number order.
- A conflicting PR is skipped without removing its label. The workflow updates
  its conflict comment with actionable information, continues with the remaining
  PRs, and resolves stale conflict notifications when appropriate.
- The combined result must pass `npm test` and the development build before
  `preview` is force-pushed. Failed validation leaves the last good deployment
  in place; neither `develop` nor `master` is modified, and promotion and
  `Required validation` are unaffected.
- Label additions/removals, labelled PR updates and closure, `develop` pushes,
  and manual dispatch rebuild the cumulative preview. Runs are serialized to
  avoid publishing competing snapshots. Removing a label (or closing the PR)
  removes that PR on the next successful rebuild.
- The preview banner displays the actual deployed SHA, included PRs, and skipped
  conflicting PRs as clickable links on a single horizontally scrollable line.
- Cloudflare Pages must allow preview deployments for the `preview` branch and
  attach `preview.exilefoundry.app` to its branch alias. `dev` stays on the
  production branch `develop`; no production-branch switch is needed.
- Owner setup: keep production branch `develop`; set Preview branch control to
  Custom and include `preview`; after the first `preview` build, add
  `preview.exilefoundry.app` as a custom domain and point its proxied CNAME at
  `preview.<project>.pages.dev`.

## GitHub workflows

| Workflow | Trigger | What it does |
|---|---|---|
| `ci.yml` | every PR, `workflow_dispatch` | `Core validation`: `yaml:validate`, preset and build compilation, tests, `tsc -b`, build, generated-data integrity. Detects changed areas and calls the specialist checks below (comprehensive for `master` promotion PRs). Exposes the stable required check `Required validation`. |
| `preview.yml` | PR label/update/closure, `develop` push, manual | Rebuilds the derived `preview` branch from `develop` plus all eligible labelled PRs in ascending PR-number order, reports and skips conflicts, validates the combined result, and force-pushes it for the `preview.exilefoundry.app` branch alias. |
| `validate-assets.yml` | called by `ci`, weekly, manual | Asset registry, licensing and provenance tests plus the synthetic inventory coverage report. |
| `deploy.yml` | called by `release.yml` only | Reusable production deploy: `npm test` + `npm run build` with `DEPLOY_ENV=production`, then publish to GitHub Pages. |
| `release.yml` | `v*` tag push | Verifies tag version, `package.json`, `CHANGELOG.md` section and `master` ancestry, calls `deploy.yml`, then creates the GitHub Release from the changelog and announces it in the community Discord when `DISCORD_ANNOUNCEMENTS_WEBHOOK` is set. |
| `import-official-assets.yml` | called by `deploy`, manual | Clones the pinned GGG tree exports, validates them into `.cache/official-assets`, and uploads them for the deploy build. |
| `refresh-economy.yml` | 04:23 UTC daily, manual | Central upstream synchronization: checks RePoE, GGG exports, PoB and both economy sources; proposes one rolling PR against `develop` with source-specific commits. |
| `auto-merge-economy.yml` | `CI` workflow completion | Merges a rolling automation PR after a successful `CI` run only when every changed path is an economy snapshot (plus compiled PoE 1 presets). Other data and code PRs remain manual review. |
| `weekly-release.yml` | Mondays 06:17 UTC, manual | Releases `develop` when it differs from the latest tag: bumps minor for `feat` commits or patch otherwise, writes a generated `CHANGELOG` section, merges the release PR, promotes `develop` to `master`, and pushes the `v*` tag with the ExileFoundry App token so `release.yml` deploys production. Breaking-change commits require a manual release. |
| `refresh-feedback.yml` | 05:37 UTC daily, manual | Creates the missing per-build posts in the Discord `#build-feedback` forum, re-reads their 👍/👎 reactions and updates `automation/refresh-feedback`. |
| `check-quest-rewards.yml` | Mondays 05:17 UTC, manual | Compares wiki quest-reward data with the committed baseline and opens or comments on a review issue when it moved. |

The upstream sync tests candidate pin upgrades in isolated source transactions,
retaining approved pins only where client, licensing or frozen evidence
compatibility cannot be established. Run outcomes and market freshness appear
in the native Actions summary, including no-change/failed runs. See
[upstream synchronization](docs/upstream-synchronization.md).

Refresh workflows keep the last known good data on failure and use a repository-scoped GitHub App token for publication when configured. Pure economy snapshot PRs merge automatically after `Required validation`; other upstream data changes remain manual-review PRs. Weekly releases require the App token so the pushed `v*` tag triggers `release.yml`. The legacy token fallback explicitly dispatches `ci.yml`; App publication triggers normal PR CI. Scheduled workflows only start once their definitions are on the default branch.

## What this is

ExileFoundry ships verified Path of Exile 1 guides and build-specific loot
filters for PoE 1 and PoE 2. Filters are generated client-side with no account
or runtime network calls beyond hotlinked YouTube thumbnails on build guide
gameplay video cards. Production is a static GitHub Pages site at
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
npm run dev           # http://localhost:5173/ (builds docs first)
npm run compile       # write committed preset/build data
npm run compile:check # the same generators in --check mode; no writes
npm test              # compile:check + verifiers + typecheck + vitest + node tests
npm run build         # full package: test + official assets + docs + vite build
npm run build:site    # docs + vite build, reusing already-generated data
npm run typecheck     # tsc -b
npm run browser:shared-site   # shared-site browser check
```

Command grammar: `<domain>:<action>[:<game>]`. The game segment is last and is
present iff the command targets one game; a command that handles both games in
one file has no game segment. Actions mean one thing each: `build` compiles
authored data, `refresh` fetches remote data, `extract` reads an export tree,
`check` compares without writing, `sign` stamps review data, `verify` gates.

Generators share one contract: `--check` derives the output, compares it with the
committed file, writes nothing and exits non-zero when it differs. `npm test`
runs `compile:check`, so a stale committed preset, build or filter-build list
fails CI instead of being silently rewritten. Remote-fed refreshes (`economy`,
`quest-rewards`, `ascendancies`, `league`, `registry`) keep last-known-good data
and are compared by their own workflows.

Source filenames: `PascalCase` for `.tsx` components, `kebab-case` for every
other module and script, camelCase only for the `use*` hook modules.

Data and build scripts (only when touching generated data):

```bash
npm run presets:build:poe1      # YAML -> src/generated/poe1/presets.json (schema-validated)
npm run presets:build:poe2
npm run repoe:extract:poe1      # RePoE base data and registries
npm run repoe:extract:poe2
npm run economy:refresh:poe1    # poe.ninja tiers
npm run economy:refresh:poe2
npm run quest-rewards:refresh   # both games; --check to compare
npm run filter:builds           # both games' guides -> src/generated/<game>/filter-builds.json
npm run builds:sign:poe1 -- --build <id> --section summary --by "name"
npm run changelog:build         # CHANGELOG.md -> src/generated/changelog.json; --check to compare
npm run assets:build-thumbs     # public/builds/*.webp -> catalogue thumbnails
npm run assets:build-og         # public/builds/*.webp -> 1200x675 JPEG link-preview cards
```

- When adding or changing build cover art at `public/builds/<id>.webp`, run
  `npm run assets:build-og` (link-preview cards) and
  `npm run assets:build-thumbs` (catalogue thumbnails); `npm test` checks both.
  `npm run build:site` emits each guide's static `/build/<game>/<id>.html`
  preview page automatically from guide data; do not hand-author per-guide
  HTML.
- Changelog entries are authored in `CHANGELOG.md`. `npm run changelog:build`
  compiles `src/generated/changelog.json`, `npm test` fails when the compiled
  data is stale, and `release.yml` copies the matching section into the GitHub
  Release.
- Both games' build guides are authored JSON and verify-only offline. `npm test`
  checks every guide; there is no PoB oracle or measurement step.
- `src/builds-poe1` has one writer at a time. `builds:sign:poe1` takes
  `.cache/builds/pipeline.lock`; a second run stops with the holder's name.
- The `builds:*` dispatcher is PoE 1 only and routes the sign operation.

## Architecture

```
src/core/      framework-free domain (no React imports)
  archetypes/  build archetype types, validator, curated matrix
  assets/      asset registry, licensing, official tree assets
  audit/       filter behaviour audit catalog and matcher report
  builds/      guide steps, progression, tree routes, ratings, publish
  data/        base types (generated), economy, overrides
  demo/        loot simulator logic
  filter/      rule model, presets, emit, validator, generator and tests
  games/       game capabilities and adapters
  poe2/        PoE 2 specifics
  preview/     first-match rule matcher and sample items
  rules/       custom rules, keys, templates, share codes
src/ui/        wizard, changelog, URL state, preview, rule editor, tree views
src/sync/      download, clipboard, File System Access (folder writing)
src/compiled-data/      accessors over the generated presets
src/presets/   authored data: poe1|poe2 filter presets, gear, quest rewards
src/schema/    all JSON schemas
src/builds-poe1/  complete JSON guides per build (read directly by the site)
src/builds-poe2/  PoE 2 guide and config
src/generated/    compiled JSON presets, economy and supporting data — committed
scripts/          data compilers, extractors, build pipeline, CI helpers
agents/skills/    guide generator/reviewer instructions
```

- Multi-page Vite build: `index.html`, `builds.html` (catalogue), `tier-list.html`
  (build tier list), `pob.html` (read-only PoB character sheet), `build.html`
  (guide), `filter.html` (builder), `poe2-filter.html`, `changelog.html`,
  `filter-simulator.html` (loot simulator) and `filter-audit.html` (behaviour audit).
  `npm run docs:build` renders `docs/*.md` into `public/docs/`.
- No router: wizard state lives in the URL hash, which gives shareable links.
- Presets are authored in YAML and build guides in JSON; the browser imports the
  committed build JSON directly, validated against JSON Schema (Ajv) at build time.

## Hard conventions (do not break)

- `src/core` must **not** import React.
- Emit output is deterministic: stable section/rule order, LF line endings.
  Filters are **ASCII-only** (asserted in tests).
- **Never** put a unique item name in a `BaseType` condition — the game rejects
  the entire filter. Reference the base type instead.
- No network, no secrets, no analytics in the browser. The only exception is the reviewed hotlinked YouTube thumbnail images loaded by build guide gameplay video cards (`GameplayVideoCard`); do not add other runtime network requests.
- Presets are YAML; compiled JSON is committed and schema-validated.
- **Guide steps are authored, never generated from their trigger** (D32). A step
  id is stable; moving a trigger must not rename a URL, a PoB set or a
  snapshot key. There are no step-id aliases or URL fallbacks.
- **Guide snapshots are authored or frozen.** The passive tree, gear, gems and
  flasks shown per step are not re-measured; the numeric report was removed.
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
| Behaviour audit page / report | `src/core/audit/`, `src/ui/audit/FilterAuditPage.tsx` |
| Visitor feedback | `src/core/discord.ts`, `scripts/feedback/refresh.mjs`, `.github/workflows/refresh-feedback.yml` |
| Base types / economy data | `src/core/data/`, `src/generated/` |
| UI, URL state, shared header | `src/ui/` (`SiteHeader.tsx`, `InventoryPanel.tsx`) |
| Folder writing / download | `src/sync/` |
| CI, environments, release mechanics | `.github/workflows/`, [delivery policy](#permanent-delivery-policy-282-2026-12-05) |
| PR body and required evidence | `.github/PULL_REQUEST_TEMPLATE.md` |

## Legal

This product isn't affiliated with or endorsed by Grinding Gear Games in any
way. Base item data from RePoE; economy data, when shown, from poe.ninja. The
disclaimer stays visible in the UI.
