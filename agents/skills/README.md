# Build skills

Two role-based skills and the references they link to are the source of truth
for build generation and review across PoE 1 and PoE 2. Schemas and validators
define what the repository accepts; [AGENTS.md](../../AGENTS.md) governs
integration and release. The skills use the existing repository checks and
maintain no separate scripts.

| Role | Skill | Output |
|---|---|---|
| Author / revise | [poe-build-generator](poe-build-generator/SKILL.md) | PoE 1 `src/builds-poe1/<id>.json`; PoE 2 `src/builds-poe2/<id>.json` |
| Independent review | [poe-guide-reviewer](poe-guide-reviewer/SKILL.md) | Markdown findings and lifecycle verdict |

Use the generator for a new build or an authorized lifecycle change, and the
reviewer for one independent, read-only review. New and existing guides follow
the same evidence-first workflow and lifecycle actions
(`CREATE`, `KEEP`, `REFRESH`, `REWORK`, `REBUILD`, `REMOVE`).

For PoE 2 the owner can place a captured evidence directory (builds JSON,
latest heatmap JSON and labeled PoB JSON) anywhere local and ask the generator
to create the build from that path. The generator runs
`npm run import -- --path <capture-directory>`; the importer derives the normal
`src/builds-poe2/<id>.json` entry, with no variant-mapping file or output path
required. The generator then decides the editorial `ratings` and `funRatings`,
handles any permitted cover supplied in the capture directory, and runs the
normal validation and derived-data refreshes.

## Shared references

Read only what the task needs; always read the selected game reference.

- [lifecycle.md](references/lifecycle.md) — evidence-first workflow and lifecycle actions.
- [evidence.md](references/evidence.md) — captured PoE 2 evidence, PoB analysis, reference fidelity, historical progression and pinned revisions.
- [verification.md](references/verification.md) — shared checks and delivery assets for self-check and review.
- [gameplay-correctness.md](references/gameplay-correctness.md) — shared gameplay contract, resources, transitions and weapon sets.
- [guide-editorial-style.md](references/guide-editorial-style.md) — player-facing copy and changelog style.
- [sources.md](references/sources.md) — allowed manual sources, ladder interpretation and provenance.

## Game references

- [poe1.md](references/poe1.md) — PoE 1 format, point/ascendancy ledger, checks, delivery assets and ratings.
- [poe2.md](references/poe2.md) — PoE 2 format, ledger, Spirit/reservation, checks, delivery assets and review specifics.

Every guide ships its delivery assets with the steps: cover art at
`public/builds/<id>.webp`, its catalogue thumbnail at
`public/builds/thumbs/<id>.webp` generated with
`npm run assets:build-thumbs`, its 1200 × 675 JPEG link-preview card at
`public/builds/og/<id>.jpg` generated with `npm run assets:build-og` whenever
the cover changes, an on-demand browser PoB export for either game, plus the
in-game Build Planner for PoE 2. Each guide's static `/build/<game>/<id>.html`
preview page is emitted automatically by the site build; no hand-authored HTML
is needed. Source evidence stays separate from
the generated delivery code. Measurements inform improvements, not readiness
scores or pass/fail floors. Historical calibration and gate reports under
`poe-build-generator/references/gates.default.json` and
`poe-build-generator/reports/gate-calibration.json` are evidence of past work,
not instructions. Technical validity, honest measurements, draft isolation,
permitted asset provenance and explicit owner authorization still apply.

If existing tooling still enforces a legacy performance threshold, report
the mismatch rather than bypassing it or fabricating a passing result.

The game verifiers (`npm run builds:verify:poe1`, `npm run builds:verify:poe2`)
enforce the passive point budget and the two-point ascendancy awards; the game references explain the rules, and the
quest-reward presets (`src/presets/poe1/quest-rewards.yaml`,
`src/presets/poe2/quest-rewards.yaml`) hold the patch data those checks read.
