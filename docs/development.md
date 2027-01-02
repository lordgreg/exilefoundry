# Development

This page covers local setup, common scripts, build-pipeline prerequisites, and repository conventions.

## Local setup

```bash
npm install
npm run dev        # http://localhost:5173/
npm run compile    # regenerate the committed preset and build data only
npm test           # compile + typecheck + unit and script tests
npm run typecheck  # tsc -b
npm run build      # full package: test + official assets + docs + vite build
npm run build:site # docs + vite build, reusing already-generated data
```

All tests and site builds run offline against committed generated data.

### Official tree artwork

Official passive-tree artwork is not committed. Import the pinned exports into the gitignored cache before using it locally:

```bash
npm run assets:official:sync   # clone the pinned GGG exports -> .cache/official-assets
npm run dev                    # serves /__official-assets/ and shows the official artwork
npm run build                  # bundles the imported files into dist/
```

`npm run build` runs the full gate once: `npm test`, then `assets:official:sync --ensure` and `icons:poe1:import`, then the docs and Vite build. Deployment imports the official assets once in `.github/workflows/import-official-assets.yml`, and the build reuses that artifact. A development server without an import still runs with neutral artwork. `npm run assets:official:import -- --help` documents importing an already-cloned export.

## Data and preset scripts

```bash
npm run presets:build:poe1        # compile PoE 1 YAML presets -> src/generated/poe1/presets.json
npm run presets:build:poe2   # compile PoE 2 YAML presets
npm run repoe:extract:poe1        # refresh PoE 1 base types from pinned RePoE export
REPOE_REF=<commit> npm run repoe:extract:poe1  # override the pinned export commit
npm run repoe:extract:poe2   # refresh PoE 2 base types
npm run gems:extract:poe2    # refresh PoE 2 gem metadata from the pinned RePoE export
npm run tree:extract:poe2    # refresh PoE 2 tree geometry from the pinned official export
npm run economy:refresh:poe1      # refresh PoE 1 poe.ninja economy tiers
npm run economy:refresh:poe2 # refresh PoE 2 economy tiers
npm run icons:refresh:poe1   # resolve guide items against RePoE and rewrite the PoE 1 icon manifest
npm run icons:import:poe1    # download/verify the manifest-listed files into .cache/poe1-icons
npm run icons:check:poe1     # offline coverage check of the committed icon manifest
npm run icons:refresh:poe2   # resolve PoE 2 gear and gem references against pinned RePoE 2
npm run icons:import:poe2    # import and verify the local PoE 2 artwork cache
npm run icons:check:poe2     # offline coverage report, including gem fallback references
```

## Build art scripts

When adding or changing a guide cover at `public/builds/<id>.webp`, regenerate both local derivatives and commit them:

```bash
npm run assets:build-thumbs  # catalogue WebP thumbnails -> public/builds/thumbs/<id>.webp
npm run assets:build-og      # 1200x675 JPEG link-preview cards -> public/builds/og/<id>.jpg
```

The site build automatically emits each guide's static `/build/<game>/<id>.html` page with build-specific title, description and link-preview metadata; no per-guide HTML file is authored by hand. `npm test` checks that every guide has both its thumbnail and JPEG social card.

`extract:repoe` writes `src/core/data/base-types.json`, `known-base-types.json` (every name valid in a `BaseType` condition) and `known-classes.json`, admitting only item classes the filter language knows. Bases the export lags on can be added to the reviewed `base-types-extra.json` after checking them against a working filter. Generated data is committed, so builds never depend on the network.

`gems:poe2:extract` writes `src/generated/poe2/gems.json` from the pinned RePoE PoE 2 1.0.0.2.4 `skill_gems.json` export. It carries the game's colour, tags, attribute weights and requirements, plus the guide aliases; it does not carry descriptions or artwork. The shared icon pipeline looks up PoE 2 gem artwork by pinned base-item ID (not the display name), prefers the base-item gem sheet and falls back to the pinned `skill_gems.json` `icon_dds_file` when that sheet is blank or unavailable; it imports the matching PNG and verifies the decoded pixel hash. Official PNGs remain gitignored. Gems still missing official artwork render original per-gem SVG glyph fallbacks in `Poe2GemArt`; other missing items use the shared category-specific AI icons in `public/assets/ai/`. `items:poe2:extract` writes `src/generated/poe2/items.json` from the same export's base and unique item tables. `tree:poe2:extract` writes `src/generated/poe2/tree-geometry.json` from the pinned GGG `poe2-skilltree-export` 1.0.0 `data.json`. It verifies the file's SHA-256 against the pin and refuses to compile an unpinned export. Pass `--source` when a synced export is somewhere other than the documented `.cache` path.

## Build guides

PoE 1 and PoE 2 build guides are authored JSON in `src/builds-poe1/` and
`src/builds-poe2/` and imported directly by the site. Both are verify-only:
there is no build or normalisation step.

```bash
npm run yaml:validate
npm run builds:verify:poe1
npm run builds:verify:poe2
npm run builds:sign:poe1 -- --build <id> --section summary --by "name"
```

PoE 1 presentation fields (filter phases, gem availability, step plans,
Wickerman picks, guide facts hashes, medal and status) are derived at load time
by `src/core/builds/poe1-guide.ts`. `builds:sign:poe1` edits the guide JSON in
place under `.cache/builds/pipeline.lock`.

## Signing guide prose

Each guide section in `src/builds-poe1/<id>.json` can carry a sign-off:

```json
"guide": {
  "summary": {
    "signed": { "by": "your name", "at": "2026-11-26T00:00:00Z" }
  }
}
```

The helper stamps the sign-off in the source guide; loading the guide derives the section status and facts hash:

```bash
npm run builds:sign:poe1 -- --build summon-raging-spirit-necromancer --section summary --by "your name"
npm run builds:verify:poe1
```

If a declared fact moves, review the section and sign it again; an unsigned summary cannot publish. A non-flagship breadth build may publish an unsigned `auto-breadth` summary; flagship builds require a signed summary.

## Release workflow

1. The owner can optionally add `preview` to any number of open, same-repository PRs targeting `develop`. The workflow rebuilds from current `develop` and merges eligible labelled PRs in ascending number order. A conflicting PR keeps its label, receives an actionable conflict comment, and is skipped; the remaining PRs continue. The banner at `https://preview.exilefoundry.app/` identifies the deployed SHA, included PRs and skipped conflicting PRs. Removing a label or closing a PR removes it on the next successful rebuild; a failed combined validation preserves the last good preview. Then merge authorized feature PRs into `develop` and accept the change on `https://dev.exilefoundry.app/`.
2. Open an authorized promotion PR from `develop` to `master`; `Required validation` and the specialist checks must be green.
3. Bump `package.json`, move the `## Unreleased` notes under `## <version> — <date>` in `CHANGELOG.md`, and run `npm run changelog:build`. `npm test` fails when `src/generated/changelog.json` is stale, and `release.yml` copies the matching section into the GitHub Release.
4. Re-sign guide sections only after their declared facts have been reviewed.
5. After the promotion PR is merged, the owner creates and pushes an annotated tag `v<version>` on the validated `master` commit (`git push origin v<version>`). An unpushed tag is not visible to GitHub. A plain `master` push does **not** publish production.
6. `.github/workflows/release.yml` validates the tag format, the `package.json` version and `master` ancestry, then calls the reusable `.github/workflows/deploy.yml`. That workflow runs `npm run build` (the full test + assets + site gate) with `DEPLOY_ENV=production`, verifies the release package and publishes to Pages; `deploy.yml` itself has no push or manual-dispatch trigger. Once the deploy succeeds, `release.yml` creates the GitHub Release from the matching `CHANGELOG.md` section.
7. An `announce` job then posts the release, plus every PoE 1 guide the tag introduced, to the community Discord. It needs the `DISCORD_ANNOUNCEMENTS_WEBHOOK` secret, skips cleanly without it, and never fails the release. Preview the payload with `node scripts/announce-release.mjs --version <version> --dry-run`.

## AI-assisted development

Parts of this repository — code, tests, documentation and data scripts — were
written with AI assistance under the maintainer's direction. Nothing is
published unreviewed: every change runs the same validation gate as a
hand-written one, and the owner reviews and merges each pull request before it
reaches `develop` or production.

## Repository status badges

The README shows two GitHub Actions badges at the top:

- **CI** (`.github/workflows/ci.yml`) — the test suite on a pull request; its `Core validation` job runs the suite and `Required validation` is the required check.
- **Release** (`.github/workflows/release.yml`) — the tag-triggered production signal. A `v*` tag validates the version and `master` ancestry, runs the reusable `.github/workflows/deploy.yml`, and publishes to GitHub Pages. The badge tracks release runs, not a `master` push.
- **Weekly release** (`.github/workflows/weekly-release.yml`) — every Monday at 06:17 UTC, when `develop` differs from the latest released tag on `master`, it creates and merges a release PR with a generated `CHANGELOG` section, promotes `develop` to `master`, and pushes the next `v*` tag using the ExileFoundry App token. Breaking-change commits require a manual release.

Both are native GitHub badges linked to the workflow's Actions page; no third-party badge service is used.

## Coding conventions

- **Framework boundary** — `src/core/` must not import React.
- **ASCII-only deterministic filters** — LF line endings, stable ordering, and no unique item names in `BaseType` conditions.
- **Stable guide step IDs** — authored step IDs are never generated from triggers; no step-id aliases or URL fallbacks.
- **Conventional Commits** — use `feat:`, `fix:`, `chore:`, `refactor:`, `docs:`, `test:`; keep unrelated changes in separate commits.

## Where to look

| Task | Starting path |
|---|---|
| Presets, families, ascendancies | [`src/presets/`](https://github.com/lordgreg/exilefoundry/tree/master/src/presets) |
| Build guides and gear profiles | [`src/builds-poe1/`](https://github.com/lordgreg/exilefoundry/tree/master/src/builds-poe1) |
| PoE 2 guide seeds and config | [`src/builds-poe2/`](https://github.com/lordgreg/exilefoundry/tree/master/src/builds-poe2) |
| Guide steps and tree routing | [`src/core/builds/steps.ts`](https://github.com/lordgreg/exilefoundry/blob/master/src/core/builds/steps.ts), [`src/core/builds/tree-route.ts`](https://github.com/lordgreg/exilefoundry/blob/master/src/core/builds/tree-route.ts) |
| Filter emission and matching | [`src/core/filter/`](https://github.com/lordgreg/exilefoundry/tree/master/src/core/filter), [`src/core/preview/match.ts`](https://github.com/lordgreg/exilefoundry/blob/master/src/core/preview/match.ts) |
| Custom rules and share codes | [`src/core/rules/`](https://github.com/lordgreg/exilefoundry/tree/master/src/core/rules), [`src/core/share/`](https://github.com/lordgreg/exilefoundry/tree/master/src/core/share) |
| Game capability contracts | [`src/core/games/capabilities.ts`](https://github.com/lordgreg/exilefoundry/blob/master/src/core/games/capabilities.ts) |
| Behaviour audit | [`src/core/audit/`](https://github.com/lordgreg/exilefoundry/tree/master/src/core/audit) |
| UI pages and folder sync | [`src/ui/`](https://github.com/lordgreg/exilefoundry/tree/master/src/ui), [`src/sync/`](https://github.com/lordgreg/exilefoundry/tree/master/src/sync) |
