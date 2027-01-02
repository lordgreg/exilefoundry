# Contributing

Contributions to ExileFoundry are welcome via GitHub issues and pull requests at [`lordgreg/exilefoundry`](https://github.com/lordgreg/exilefoundry).

## Before you start

- **Open or check an issue first** for new features, gate changes, or build additions so scope and evidence requirements are clear before you write code.
- **Keep changes focused** — never bundle unrelated changes in a single commit or pull request.
- **Follow Conventional Commits** — prefix commit messages with `feat:`, `fix:`, `chore:`, `refactor:`, `docs:`, or `test:`.
- **Use local development** — see [Development](./development.html) for setup, scripts, and where to look in the codebase.

## Code and data expectations

- **Tests are required** — run `npm test` and `npm run typecheck` before opening a pull request.
- **Generated data rules** — if you edit YAML presets (`src/presets/`), JSON build guides (`src/builds-poe1/`, `src/builds-poe2/`), or base-type overrides, run the matching generator or verifier and commit any updated files under `src/generated/` so CI sees no uncommitted diff. Do not hand-edit generated JSON.
- **Preserve PoE 1 invariants** — `src/core/` must remain free of React imports, filter output must stay ASCII-only and deterministic, and unique item names must never appear in `BaseType` conditions.
- **No PoE 2 rule widening** — unsupported Path of Exile 2 rules must fail closed (rejected or omitted whole with a notice). Never widen a rule, drop a condition, or fall back to Path of Exile 1 data or rules.
- **No secrets or unauthorised runtime network calls** — do not add analytics, trackers, API keys, or browser-side network requests beyond the reviewed hotlinked YouTube thumbnails in `GameplayVideoCard`. Do not add automated scraping of Path of Exile character ladders or GGG APIs (including in CI).

## Pull request checklist

Before requesting review, verify that:

1. `npm test` and `npm run typecheck` pass cleanly.
2. `npm run build` succeeds with no uncommitted changes left in `src/generated/`.
3. The `Required validation` check (`.github/workflows/ci.yml`) is green, plus any `validate-*.yml` specialist check whose paths your change touched.
4. Any new or modified build guides include updated verification and calibration outputs.
5. Any prose or documentation changes use accurate repository paths and British spelling where matching existing docs.

## Branch and release flow

- Open feature pull requests against `develop`, which deploys to the development environment (`https://dev.exilefoundry.app/`). The owner may add `preview` to multiple open PRs from this repository targeting `develop`; `https://preview.exilefoundry.app/` includes the eligible PRs in ascending PR-number order. Conflicting PRs are skipped and receive a conflict comment; they retain their labels for retry. The combined preview must pass validation before deployment, and its banner identifies the included and conflicting PRs. The owner accepts the merged change on DEV.
- Promotion into `master` is an authorized pull request. **Merging to `master` does not deploy production.** Production (`https://exilefoundry.app/`) is published only by an owner-authorized `v*` tag: `.github/workflows/release.yml` validates the tag, the `package.json` version and `master` ancestry, calls the reusable `.github/workflows/deploy.yml` (which re-runs `npm test` and `npm run build` before publishing to Pages), and then creates the GitHub Release from the matching `CHANGELOG.md` section.
- The required pull-request check is the `CI` workflow job named `Required validation`. Specialist `validate-*.yml` checks run on matching path changes and comprehensively for promotion PRs.
- Scheduled automation checks upstream data and both economies through `refresh-economy.yml` (04:23 UTC) and feedback through `refresh-feedback.yml` (05:37 UTC); economy-only snapshot PRs auto-merge after `Required validation`, while other data and code changes stay manual-review PRs. Weekly releases run through `weekly-release.yml` (Mondays 06:17 UTC) when `develop` differs from the latest release tag. See [upstream synchronization](upstream-synchronization.md).
- See Deployment for the full branch promotion flow, CI gates, and rollback runbook.

## Build and rating reviews

- **Build guide changes** — follow the evidence and audit protocol in Build review. Re-sign affected guide sections with `npm run builds:sign:poe1` after review.
- **Editorial ratings** — follow Build ratings. Never tune gate thresholds to move a rating, and provide a `ratingEvidence` record (with a named human sign-off for scores of 9 or 10).
- **Changelog discipline** — user-facing releases are authored in `CHANGELOG.md`; `npm run changelog:build` compiles `src/generated/changelog.json`, and `npm test` fails when the compiled data is stale.

## Review expectations

Pull requests are checked by CI (`.github/workflows/ci.yml`). Its core job, `Core validation`, runs unit tests, build compilation and the schema validator on every pull request. The stable required job is `Required validation`; path-matched specialist checks (`validate-assets.yml`) run when their inputs change and comprehensively for promotion PRs. Reviewers check:

1. **Boundary compliance** — no React imports in `src/core/`, no runtime network calls beyond the reviewed YouTube thumbnail hotlinks, and no PoE 1 fallback for PoE 2.
2. **Evidence and reproducibility** — guide changes explain their evidence and keep authored data consistent with the compiled output.
3. **Minimal diff** — changes stay scoped to the issue without unrelated refactoring.

## Conduct and questions

- Be precise, constructive, and evidence-based in reviews and discussions.
- Harassment, personal attacks, or bad-faith behaviour are not tolerated.
- Ask questions, report bugs, or propose changes by opening an issue on [GitHub Issues](https://github.com/lordgreg/exilefoundry/issues).
- For licensing and third-party data policies, see [Licensing](./licensing.html).
- For legal and non-affiliation terms, see [Legal and disclaimers](./legal.html).
- For architectural rationale and design constraints, see Architecture plan and Build guides plan.
- For build-step authoring rules, see Steps.

Thank you for helping keep ExileFoundry reproducible and accurate.
