# Contributing

Contributions to ExileFoundry are welcome via GitHub issues and pull requests at [`lordgreg/exilefoundry`](https://github.com/lordgreg/exilefoundry).

## Before you start

- **Open or check an issue first** for new features, gate changes, or build additions so scope and evidence requirements are clear before you write code.
- **Keep changes focused** — never bundle unrelated changes in a single commit or pull request.
- **Follow Conventional Commits** — prefix commit messages with `feat:`, `fix:`, `chore:`, `refactor:`, `docs:`, or `test:`.
- **Use local development** — see [Development](./development.html) for setup, scripts, and where to look in the codebase.

## Code and data expectations

- **Tests are required** — run `npm test` and `npm run typecheck` before opening a pull request. When touching multi-game or Path of Exile 2 paths, also run `npm run test:compat:poe2`.
- **Generated data rules** — if you edit YAML presets (`src/presets/`), build seeds (`src/builds/`), or base-type overrides, recompile and commit the updated files under `src/generated/` so CI sees no uncommitted diff. Do not hand-edit compiled JSON.
- **Preserve PoE 1 invariants** — `src/core/` must remain free of React imports, filter output must stay ASCII-only and deterministic, and unique item names must never appear in `BaseType` conditions.
- **No PoE 2 rule widening** — unsupported Path of Exile 2 rules must fail closed (rejected or omitted whole with a notice). Never widen a rule, drop a condition, or fall back to Path of Exile 1 data or rules.
- **No secrets or runtime network calls** — do not add analytics, trackers, API keys, or browser-side network requests. Do not add automated scraping of Path of Exile character ladders or GGG APIs (including in CI).

## Pull request checklist

Before requesting review, verify that:

1. `npm test` and `npm run typecheck` pass cleanly.
2. `npm run build` succeeds with no uncommitted changes left in `src/generated/`.
3. The `Required validation` check (`.github/workflows/ci.yml`) is green, plus any `validate-*.yml` specialist check whose paths your change touched.
4. Any new or modified build seeds include updated verification and calibration outputs.
5. Any prose or documentation changes use accurate repository paths and British spelling where matching existing docs.

## Branch and release flow

- Open feature pull requests against `develop`, which promotes to the development environment (`https://dev.exilefoundry.app/`) through the derived `preview` branch. The owner can preview an open PR there by adding the `dev-preview` label, then accepts the merged change.
- Promotion into `master` is an authorized pull request. **Merging to `master` does not deploy production.** Production (`https://exilefoundry.app/`) is published only by an owner-authorized `v*` tag: `.github/workflows/release.yml` validates the tag, the `package.json` version and `master` ancestry, calls the reusable `.github/workflows/deploy.yml` (which re-runs `npm test` and `npm run build` before publishing to Pages), and then creates the GitHub Release from the matching `CHANGELOG.md` section.
- The required pull-request check is the `CI` workflow job named `Required validation`. Specialist `validate-*.yml` checks run on matching path changes and comprehensively for promotion PRs.
- Scheduled automation refreshes assets, economy tiers (both games, independently) and feedback through `refresh-assets.yml` (02:17 UTC), `refresh-economy.yml` (04:23 UTC) and `refresh-feedback.yml` (05:37 UTC).
- See [Deployment](./deployment.html) for the full branch promotion flow, CI gates, and rollback runbook.

## Build and rating reviews

- **Build guide changes** — follow the evidence and audit protocol in [Build review](./build-review.html). Any change that moves measured values requires re-signing affected guide sections with `npm run builds:sign`.
- **Editorial ratings** — follow [Build ratings](./ratings.html). Never tune gate thresholds to move a rating, and provide a `ratingEvidence` record (with a named human sign-off for scores of 9 or 10).
- **Changelog discipline** — user-facing releases update both `src/changelog.ts` and `CHANGELOG.md`, enforced by tests.

## Review expectations

Pull requests are checked by CI (`.github/workflows/ci.yml`). Its core job, `Core validation`, runs unit tests, the compatibility typecheck, build compilation and the PoE 2 compatibility gate on every pull request. The stable required job is `Required validation`; path-matched specialist checks (`validate-builds.yml`, `validate-poe2-builds.yml`, `validate-skill.yml`, `validate-assets.yml`) run when their inputs change and comprehensively for promotion PRs. Reviewers check:

1. **Boundary compliance** — no React imports in `src/core/`, no runtime network calls, and no PoE 1 fallback for PoE 2.
2. **Evidence and reproducibility** — gate or build changes include updated calibration/verification outputs rather than hand-edited numbers.
3. **Minimal diff** — changes stay scoped to the issue without unrelated refactoring.

## Conduct and questions

- Be precise, constructive, and evidence-based in reviews and discussions.
- Harassment, personal attacks, or bad-faith behaviour are not tolerated.
- Ask questions, report bugs, or propose changes by opening an issue on [GitHub Issues](https://github.com/lordgreg/exilefoundry/issues).
- For licensing and third-party data policies, see [Licensing](./licensing.html).
- For legal and non-affiliation terms, see [Legal and disclaimers](./legal.html).
- For architectural rationale and design constraints, see [Architecture plan](./plan.html) and [Build guides plan](./plan-builds.html).
- For build-step authoring rules, see [Steps](./steps.html).

Thank you for helping keep ExileFoundry reproducible and accurate.
