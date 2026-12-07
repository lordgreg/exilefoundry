# Contributing to ExileFoundry

Thank you for contributing to ExileFoundry (`https://github.com/lordgreg/exilefoundry`).

For full contributor guidelines, see [`docs/contributing.md`](./docs/contributing.md) (published at <https://exilefoundry.app/docs/contributing.html>).

## Essentials

- **Issues first** — check or open an issue before making substantial changes, new features, or gate adjustments.
- **Conventional Commits** — prefix commit messages with `feat:`, `fix:`, `chore:`, `refactor:`, `docs:`, or `test:`. Keep unrelated changes in separate commits.
- **Tests and generated data** — run `npm test` and `npm run typecheck` (and `npm run test:compat:poe2` when touching multi-game or PoE 2 code). Recompile and commit `src/generated/` whenever you edit YAML presets or build seeds.
- **Strict boundaries** — keep `src/core/` free of React imports, keep filters ASCII-only and deterministic, never put unique item names in `BaseType`, never widen unsupported PoE 2 rules, and never add runtime network calls, analytics, or GGG API automation.
- **Conduct** — keep reviews and discussions precise, constructive, and respectful; harassment or personal attacks are not acceptable.
