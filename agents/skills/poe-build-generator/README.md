# poe-build-generator

This manual follows the active v3 contract in [SKILL.md](./SKILL.md). The
repository pipeline and its pinned PoB oracle are authoritative for compilation,
legality, measurements and evidence binding:

```sh
npm run builds:build
POB_DIR=.cache/pob/src npm run builds:verify -- --build=<id>
npm run builds:check
npm test
npm run typecheck
npm run build
```

See the root `AGENTS.md` for the required three-root journey, complete snapshots,
ordered tree deltas, level-100 measured endpoint, notes and prioritized next
actions. Compare only a bounded set of promising alternatives at comparable
levels, budgets and settings.

## Evidence and decisions

- Never invent a number. Bind every measurement to its exact PoB input, code,
  step, patch facts and configuration. Missing data is `UNMEASURED`.
- Correct illegal trees, incompatible supports, unmet requirements, invalid
  codes and fabricated evidence. A low performance measurement is a finding,
  not a compilation or progression rejection threshold.
- Keep measured facts distinct from human editorial ratings. Ratings follow
  `docs/RATINGS.md`; they are not derived from metrics or technical validation.
- Label uncertain acquisition and provide realistic alternatives. Do not claim
  gameplay testing, global optimality or automatic access without evidence.
- Keep drafts isolated. Only the owner authorizes publication.

## Legacy standalone tooling

The Python scripts and fixtures in this directory predate the current
repository-backed v3 workflow. In particular, legacy gate thresholds,
calibration, optimizer rejection rules and checkpoint grades are historical
artifacts, not active generation, review, compilation or publication policy.
Do not invoke them as acceptance criteria or use their outputs to reject a
candidate. Their historical test fixtures are retained as evidence; they do
not override `SKILL.md`, root `AGENTS.md`, or the current repository validators.
The `gates.py`, `grade.py`, `calibrate.py` and `optimize.py` command-line
entrypoints now fail explicitly as deprecated. For useful bounded comparisons,
use `pob_calc.py compare` on independently measured, comparable candidate inputs;
it does not apply gate-regression rejection or assign a grade.
