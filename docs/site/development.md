# Development

This page covers local setup, common scripts, build-pipeline prerequisites, and repository conventions.

## Local setup

```bash
npm install
npm run dev        # http://localhost:5173/
npm test           # compile presets + builds and run unit + audit tests
npm run typecheck  # tsc -b
npm run build      # presets:build + builds:build + tsc -b + vite build
```

All tests and site builds run offline against committed generated data.

## Data and preset scripts

```bash
npm run presets:build        # compile PoE 1 YAML presets -> src/generated/presets.json
npm run presets:build:poe2   # compile PoE 2 YAML presets
npm run extract:repoe        # refresh PoE 1 base types from pinned RePoE export
REPOE_REF=<commit> npm run extract:repoe  # override the pinned export commit
npm run extract:repoe:poe2   # refresh PoE 2 base types
npm run economy:refresh      # refresh PoE 1 poe.ninja economy tiers
npm run economy:refresh:poe2 # refresh PoE 2 economy tiers
npm run meta:add             # append or edit a league meta snapshot manually
```

`extract:repoe` writes `src/core/data/base-types.json`, `known-base-types.json` (every name valid in a `BaseType` condition) and `known-classes.json`, admitting only item classes the filter language knows. Bases the export lags on can be added to the reviewed `base-types-extra.json` after checking them against a working filter. Generated data is committed, so builds never depend on the network.

## Build verification pipeline

Compiling build YAML (`npm run builds:build`) runs offline in Node. Running PoB measurements additionally requires a pinned Path of Building checkout at `.cache/pob/src`, LuaJIT, and `lua-utf8`:

```bash
npm run builds:build          # validate src/builds/*.yaml -> src/generated/builds/
npm run builds:patch-facts    # hash pinned tree and gem data
npm run builds:verify:pool    # record measurements and validate technical correctness
npm run builds:check:pool     # confirm published PoB codes load with matching counts
npm run builds:sign -- --build <id> --section summary --by "name"
```

Every pipeline script takes `.cache/builds/pipeline.lock` (a PID lock file) so `src/generated/builds/` has only one writer at a time. A pooled run holds the lock once across all child workers.

## Signing guide prose

Each guide section in `src/builds/<id>.yaml` can carry a sign-off:

```yaml
guide:
  summary:
    signed: { by: "your name", at: "2026-11-26T00:00:00Z" }
```

The helper stamps the sign-off; `builds:build` then resolves the prose, recomputes the facts hash and marks the section `signed`:

```bash
npm run builds:sign -- --build summon-skeletons-necromancer --section summary --by "your name"
npm run builds:build
```

If a declared fact moves, the section becomes `stale` and the build compiles back to `draft` until it is reviewed and signed again. A non-flagship breadth build may publish an unsigned `auto-breadth` summary; flagship builds require a signed summary.

## Release workflow

1. Optionally add the `dev-preview` label to an open PR to check it on `https://dev.exilefoundry.app/`; remove the label to return DEV to `develop`. Then merge the feature PR into `develop` and accept the change there.
2. Open an authorized promotion PR from `develop` to `master`; `Required validation` and the specialist checks must be green.
3. Bump `package.json` and add the release to both `src/changelog.ts` and `CHANGELOG.md`; a test keeps the two in step from 0.20.0 onwards.
4. Run `builds:patch-facts` and `builds:verify`. Measurements inform guide improvements but impose no performance floors. Creating public `pobb.in` pastes is a separate release action. Re-sign guide sections only after their declared facts have been reviewed.
5. After the promotion PR is merged, the owner creates and pushes an annotated tag `v<version>` on the validated `master` commit (`git push origin v<version>`). An unpushed tag is not visible to GitHub. A plain `master` push does **not** publish production.
6. `.github/workflows/release.yml` validates the tag format, the `package.json` version and `master` ancestry, then calls the reusable `.github/workflows/deploy.yml`. That workflow runs `npm test` and `npm run build` with `DEPLOY_ENV=production` and publishes to Pages; `deploy.yml` itself has no push or manual-dispatch trigger. Once the deploy succeeds, `release.yml` creates the GitHub Release from the matching `CHANGELOG.md` section.

## Repository status badges

The README shows three GitHub Actions badges at the top:

- **CI** (`.github/workflows/ci.yml`) — the test suite on a pull request; its `Core validation` job runs the suite and `Required validation` is the required check.
- **Validate builds** (`.github/workflows/validate-builds.yml`) — the PoB drift and build-pipeline checks, run when a build input changes.
- **Release** (`.github/workflows/release.yml`) — the tag-triggered production signal. A `v*` tag validates the version and `master` ancestry, runs the reusable `.github/workflows/deploy.yml`, and publishes to GitHub Pages. The badge tracks release runs, not a `master` push.

All three are native GitHub badges linked to the workflow's Actions page; no third-party badge service is used.

## Coding conventions

- **Framework boundary** — `src/core/` must not import React.
- **ASCII-only deterministic filters** — LF line endings, stable ordering, and no unique item names in `BaseType` conditions.
- **Stable guide step IDs** — authored step IDs are never generated from triggers; no step-id aliases or URL fallbacks.
- **Gem attribute legality** — every enabled gem must meet Str/Dex/Int requirements; [`src/builds/config/gem-attribute-exceptions.yaml`](https://github.com/lordgreg/exilefoundry/blob/master/src/builds/config/gem-attribute-exceptions.yaml) can only shrink.
- **Conventional Commits** — use `feat:`, `fix:`, `chore:`, `refactor:`, `docs:`, `test:`; keep unrelated changes in separate commits.

## Where to look

| Task | Starting path |
|---|---|
| Presets, families, ascendancies | [`src/presets/`](https://github.com/lordgreg/exilefoundry/tree/master/src/presets) |
| Build seeds and gear profiles | [`src/builds/`](https://github.com/lordgreg/exilefoundry/tree/master/src/builds) |
| Guide steps and tree routing | [`src/core/builds/steps.ts`](https://github.com/lordgreg/exilefoundry/blob/master/src/core/builds/steps.ts), [`src/core/builds/tree-route.ts`](https://github.com/lordgreg/exilefoundry/blob/master/src/core/builds/tree-route.ts) |
| Filter emission and matching | [`src/core/filter/`](https://github.com/lordgreg/exilefoundry/tree/master/src/core/filter), [`src/core/preview/match.ts`](https://github.com/lordgreg/exilefoundry/blob/master/src/core/preview/match.ts) |
| Custom rules and share codes | [`src/core/rules/`](https://github.com/lordgreg/exilefoundry/tree/master/src/core/rules), [`src/core/share/`](https://github.com/lordgreg/exilefoundry/tree/master/src/core/share) |
| Game capability contracts | [`src/core/games/capabilities.ts`](https://github.com/lordgreg/exilefoundry/blob/master/src/core/games/capabilities.ts) |
| Behaviour audit | [`src/core/audit/`](https://github.com/lordgreg/exilefoundry/tree/master/src/core/audit) |
| UI pages and folder sync | [`src/ui/`](https://github.com/lordgreg/exilefoundry/tree/master/src/ui), [`src/sync/`](https://github.com/lordgreg/exilefoundry/tree/master/src/sync) |
