# Build skills

The four `SKILL.md` files and the references they link to are the source of truth
for build generation and review. Schemas and validators define what the
repository accepts; [AGENTS.md](../../AGENTS.md) governs integration and release.
The skills use the existing repository checks and maintain no separate scripts.
Shared evidence policy: [references/sources.md](references/sources.md) lists the
allowed manual sources, ladder interpretation and provenance fields for all four
skills. Shared [guide lifecycle policy](references/guide-lifecycle.md) separates
editorial retirement from validation and preserves historical evidence. Shared public-copy policy: [references/guide-editorial-style.md](references/guide-editorial-style.md).

| Game | Generator and primary output | Independent reviewer |
|---|---|---|
| PoE 1 | [Generator](poe-build-generator/SKILL.md) → `src/builds-poe1/<id>.yaml` | [Reviewer](poe-guide-reviewer/SKILL.md) |
| PoE 2 | [Generator](poe2-build-generator/SKILL.md) → `src/builds-poe2/<id>.json` (authored JSON guide) | [Reviewer](poe2-guide-reviewer/SKILL.md) |

Use the matching generator for a new build and the matching reviewer for one
independent, read-only review. Every guide ships its delivery assets with the
steps: cover art at `public/builds/<id>.webp`, an on-demand browser PoB export
for either game, plus the in-game Build Planner for PoE 2. Source evidence stays
separate from the generated delivery code. Measurements inform
improvements, not readiness scores or pass/fail floors. Historical calibration
and gate reports are evidence of past work, not instructions. Technical
validity, honest measurements, draft isolation, permitted asset provenance and
explicit owner authorization still apply.

If existing tooling still enforces a legacy performance threshold, report
the mismatch rather than bypassing it or fabricating a passing result.

The compiler and `npm run verify:poe2` enforce the passive point budget and the
two-point ascendancy awards; the skills below explain the rules, and the
quest-reward presets (`src/presets/poe1/quest-rewards.yaml`,
`src/presets/poe2/quest-rewards.yaml`) hold the patch data those checks read.
