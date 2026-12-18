# Build methodology

ExileFoundry treats a build as the single source of truth. Guide pages,
Path of Building exports, and build-specific loot filters are produced from
the same build object.

## From source guide to page

1. **Authored guide** — authors define skills, passive allocations, gear, notes,
   and playable progression steps in JSON under [`src/builds-poe1/`](https://github.com/lordgreg/exilefoundry/tree/master/src/builds-poe1).
2. **Gear and skill validation** — the pipeline checks item parsing, gem/support
   compatibility, requirements, reservation, tree legality, and the available
   points: `level - 1` plus the quest points earned by then, read from the
   committed quest-reward preset (`src/presets/poe1/quest-rewards.yaml` for
   PoE 1, `src/presets/poe2/quest-rewards.yaml` for PoE 2). Unknown acquisition
   details are explained with alternatives rather than treated as automatic
   level unlocks.
3. **Guide derivation** — prose placeholders resolve against declared facts and
   PoE 1 presentation fields are computed from the source guide at load time.
   If a declared fact changes, its signed section must be reviewed and signed again.
4. **On-demand Path of Building export** — the browser uses the same canonical
   snapshots as the guide, preserving the actual checkpoints rather than serving
   a separate static code. The import starts at level 1; where the guide starts
   later, an empty opening state is distinct from the authored checkpoints.
5. **Publication safeguards** — draft isolation, technical validity, patch
   pinning, evidence binding, licensing, and explicit owner authorization remain
   in force.

## Three separate concerns

| Concern | Purpose |
|---|---|
| **Technical correctness** | Reject impossible allocations, incompatible skills/supports, unmet requirements, and malformed exports. |
| **Guide snapshots** | Show the authored tree, gear, gems and flasks for each step. |
| **Editorial ratings** | Describe comparative play experience under Build ratings; ratings are not derived from performance floors. |

No damage, life, resistance, or other performance minimum is required to
advance a guide step or publish a guide. Recommendations are prioritized next
actions, not prerequisites.

## Progression and trees

Every guide has exactly three navigation roots: **Leveling / Campaign**,
**Maps**, and **Endgame**. Each contains meaningful playable steps. A step is a
complete snapshot with its tree, skills/supports, equipment, requirements,
configuration, transition rationale, and prioritized next actions.

Passive progression shows the complete tree and the ordered legal allocations
from the previous step, including refunds and reallocations. Snapshots are
bound to the step they describe. Alternative routes are compared at comparable
levels and budgets when useful; the process imposes no numerical floor.

## Pinned data and derived filters

PoE1 guides use pinned game data. PoE2 guides remain isolated to their own
pinned game data. The loot filter is derived from the same build
object through the shared filter resolver and emitter.

## What guide snapshots establish

- They show the authored tree, gear, gems and flasks for a specific step.
- They do not prove a build is optimal, smooth, affordable in a particular
  economy, or immune to player error. See Build ratings for editorial context.

## Further reading

- [Validation and evidence](./validation.html) — technical validation and
  data isolation.
- Build ratings — editorial axes and evidence records.
- Steps — roots, sub-steps, notes, and tree progression.
- Build review — correctness and constructive review.
