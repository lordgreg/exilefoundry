# Build methodology

ExileFoundry treats a build as the single source of truth. Guide pages,
Path of Building exports, and build-specific loot filters are produced from
the same compiled build object.

## From seed to guide

1. **Curated seed** — authors define skills, passive allocations, gear, notes,
   and playable progression steps in YAML under [`src/builds/`](https://github.com/lordgreg/exilefoundry/tree/master/src/builds).
2. **Gear and skill validation** — the pipeline checks item parsing, gem/support
   compatibility, requirements, reservation, tree legality, and available
   points. Unknown acquisition details are explained with alternatives rather
   than treated as automatic level unlocks.
3. **Pinned PoB measurement** — the oracle records damage, life, and relevant
   defenses for the exact authored setup. Measurements guide improvements;
   they are not pass/fail floors and do not determine publication status.
4. **Guide compilation** — prose placeholders resolve against declared facts.
   If a declared fact changes, its signed section becomes stale until reviewed.
5. **Publication safeguards** — draft isolation, technical validity, patch
   pinning, evidence binding, licensing, and explicit owner authorization remain
   in force.

## Three separate concerns

| Concern | Purpose |
|---|---|
| **Technical correctness** | Reject impossible allocations, incompatible skills/supports, unmet requirements, invalid evidence, and malformed exports. |
| **Measurements** | Show what the pinned oracle measured for each configuration and inform prioritized improvements. |
| **Editorial ratings** | Describe comparative play experience under [Build ratings](./ratings.html); ratings are not derived from measurement floors. |

No damage, life, resistance, or other performance minimum is required to
advance a guide step or publish a guide. Recommendations are prioritized next
actions, not prerequisites.

## Progression and trees

Every guide has exactly three navigation roots: **Leveling / Campaign**,
**Maps**, and **Endgame**. Each contains meaningful playable steps. A step is a
complete snapshot with its tree, skills/supports, equipment, requirements,
configuration, measurements where available, transition rationale, and
prioritized next actions.

Passive progression shows the complete tree and the ordered legal allocations
from the previous step, including refunds and reallocations. Measurements are
bound to their exact inputs and pinned game data. Alternative routes are
compared at comparable levels, budgets, and configurations when useful; the
process is bounded and does not impose a numerical floor.

## Pinned data and derived filters

PoE1 guides use pinned game data and Path of Building. PoE2 guides remain
isolated to their own pinned game data and PoB2. The loot filter is derived from
the same compiled build object through the shared filter resolver and emitter.

## What measurements establish

- They report the pinned oracle's result for a specific configuration and
  budget; they are not a guarantee of gameplay outcomes.
- Read-back checks confirm that exported Path of Building code represents its
  bound configuration.
- Measurements do not prove a build is optimal, smooth, affordable in a
  particular economy, or immune to player error. See [Build ratings](./ratings.html)
  for editorial context.

## Further reading

- [Validation and evidence](./validation.html) — technical validation,
  patch-fact isolation, and read-back checks.
- [Build ratings](./ratings.html) — editorial axes and evidence records.
- [Steps](./steps.html) — roots, sub-steps, notes, and tree progression.
- [Build review](./build-review.html) — correctness and constructive review.
