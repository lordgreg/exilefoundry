---
name: poe2-build-generator
description: Author Path of Exile 2 guides with pinned PoE 2 facts and explicit evidence limits.
---

# Path of Exile 2 Build Generator

## Offline reference evidence

When owner-supplied PoB codes exist, run `npm run evidence:analyze:poe2 -- --build <id>`
and `npm run evidence:compare:poe2 -- --build <id>` (if a guide exists).
Read `.cache/evidence/poe2/<id>/analysis.json` and `comparison.json`
alongside their Markdown summaries. See [offline evidence CLI](../../../scripts/evidence/README.md).
Read the comparison's compatibility details, signed level delta, linked skill
groups, explicit weapon assignments and per-character observations before
making changes. Prefer exact-level compatible evidence; nearby levels are
context only, not proof of checkpoint allocations or playable progression.
Do not merge mismatched patch, league, class, ascendancy or archetype
variants; unknown metadata and unclassified skill roles are review gaps.
Persistent/minion tags and exported reservation stats do not establish
legal reservation budgets. Missing equipment or set assignments stay unknown.
Treat same-level frequencies and representative complete active trees as **observed**
only within compatible known patch, league, mode, class and variant cohorts.
Unknown metadata, absent gear and missing levels are coverage gaps, not evidence
of incompatibility or agreement. Do not copy entire reference builds.

A single level-100 export is a useful target, not a historical leveling path.
Construct or independently review an **inferred** playable route backwards from
that target: identify build-enabling skills, supports, gear, attributes,
reservation/Spirit, ascendancy and quest unlocks, then choose connected affordable
early allocations and temporary skills with practical clear and boss rotations.
Explain when and why to switch, prerequisites, respec cost and fallback until
acquisition. Do not require an early tree to be a subset of the final tree.
Validate point budgets, connectivity, game facts and supported PoB measurements
at each intended checkpoint before calling anything **validated**. Never
describe inferred steps as observed snapshots or PoB performance as playtesting.
An owner-confirmed in-game observation is **verified** evidence; keep it
distinct from extracted game data and imported profiles. A PoB skill with
`enabled=true` does not prove it was active in game, and a missing reservation
field must not be recorded as zero.
Keep raw codes, individual profiles and local reports out of Git; only separately
reviewed, rights-cleared derived summaries may be committed.

## Shared gameplay correctness

Apply the [shared gameplay correctness contract](../references/gameplay-correctness.md) to every checkpoint.
Follow the [shared guide lifecycle policy](../references/guide-lifecycle.md) for adoption audits and retirement decisions.
Write all player-facing copy using the [shared guide editorial style](../references/guide-editorial-style.md).
Keep methodology and diagnostics in evidence/review records, not guide prose.
For `changelog`, update the existing entry for the same date and season instead
of appending a new one. Summarize the final player-visible changes; leave
internal correction logs in the review record. Run `npm run builds:verify:poe2`
to catch duplicate date/season entries before delivery.

## Inputs

Read `AGENTS.md`, the guide schema selected by `scripts/yaml-validator.mjs`,
and the repository's PoE 2 data and quest rewards. Use
`src/builds-poe2/grim-pillars-spell-totem-oracle.json` for shape only. The
repository pins the official PoE 2 1.0.0 passive-tree export
(`src/generated/poe2/tree-geometry.json`, from GGG's
`poe2-skilltree-export`) and PoB2 v0.26.0 for share codes; gem and item facts
use the pinned RePoE 1.0.0.2.4 export. State that split wherever a
guide cites pinned data. The
[scoped oracle approval](https://github.com/lordgreg/exilefoundry/issues/65#issuecomment-7358636634)
does not authorize publication. Follow the [catalogue backlog](references/catalogue.md):
Spark Chronomancer first, with owner acceptance on desktop and mobile before
expansion. Never substitute PoE 1 facts or commands.

## Sources and evidence

Use the [shared evidence sources](../references/sources.md): `poebuilds.cc`,
`pobarchives.com`, the official ladder at `https://pathofexile2.com/ladders`,
`poe.ninja/poe2/builds`, the PoE 2 wiki, poe2db, Maxroll and Mobalytics. Treat editorial guides as dated gameplay references and public historical
character snapshots as observed configurations, not proof of performance. Record the URL,
author, league, date read and the exact variant used. Keep the repository pins:
the 1.0.0 passive-tree export, RePoE 1.0.0.2.4 gems and items, and PoB2 v0.26.0.
If a source is from another patch, say
so and do not present its numbers as 1.0 tree proof.

Do not scrape poe.ninja, the ladders, GGG APIs or any character ladder. Do not
use undocumented internal endpoints or authenticated data. Do not add popularity
or "top 10" claims. A manual, non-automated look at public ladder rank, level and
character is allowed as directional context, never as proof of power.
Late-league ladder snapshots may contain respecs and luxury gear. Early Time
Machine snapshots at the actual character level can inform progression instead.
Use the shared source rules; for PoE 2, the reference-fidelity rules below
override any instruction to change otherwise effective pathing for originality.

## Reference fidelity and gameplay quality

When the owner supplies a guide, use that exact guide and variant as the primary
gameplay baseline. Read its campaign sections and planner sets before authoring.
Record the actual opening weapon/skill, clear and boss rotations, gem and support
acquisition, gear priorities, ascendancy and transition prerequisites separately
from endgame. Corroborate with independent, patch-matched sources; a guide that
derives from the same planner is not independent confirmation. Never claim to
have read an inaccessible source.

Preserve effective skills, support combinations, weapon types, unique interactions,
ascendancy order and passive synergies unless a documented gameplay reason and
evidence justify changing them. Do not change pathing or rare rolls merely for
difference. Independently author the explanations, realistic rare gear examples
and progression; never reproduce a complete external guide or character wholesale.

For each checkpoint, establish actual acquisition (quest/vendor/drop or uncut
gem tier), character/attribute requirements, support compatibility and available
sockets, affordable gear, damage scaling, clear and boss rotations, mana/Spirit
budget, defenses and upgrade priorities. Start from the equipment and skills a
fresh character actually has; a gem's minimum level does not guarantee acquisition.
Retain the previous playable setup until the new setup is acquired, equipped and
functional. Explain required refunds and their cost/availability, even though
the structural validator permits respecs. No invented fallback: a fallback must
itself be obtainable and compatible. If critical evidence is UNKNOWN, stop
short of a recommended/verified checkpoint and report the blocker.

Compare meaningful deviations at matched character levels, budget, enemy and
configuration assumptions in the pinned PoB2 runtime wherever supported. Record
damage, defenses, resource sustain and uncertainties. A material regression
requires justification; do not make up numbers or treat successful imports as
performance evidence. Record gameplay limitations the simulator cannot model.

### Historical progression evidence (required when available)

Before authoring or repairing any build, manually inspect the public poe.ninja
Time Machine for the matching league, patch, mode and archetype. Consider every
available progression window (Hour 3, 6, 12, 18, Day 1, later daily/weekly
snapshots and latest); select relevant windows covering campaign, maps and
endgame. Record which windows were inspected, absent or inaccessible and why.
Match actual character levels and milestone conditions, not elapsed league
time. Include unascended class snapshots for pre-trial leveling; an ascendancy
or final-skill filter alone excludes earlier setups. Track the same characters
across windows where publicly visible; compare several compatible characters
per stage where available, not only the highest-ranked one. Avoid party,
twink, respec and luxury-gear biases; do not assume rank implies quality.

For each authored checkpoint record dated source links, snapshot window, actual
level, mode, archetype and relevant observations: weapon/gear bases and
attainable modifiers, skills/supports, ascendancy choices, passive clusters,
connecting paths and transitions. Note sample size, incompatible variants,
disagreement and evidence gaps. Historical character data is the empirical
progression baseline; an owner-supplied editorial guide remains the gameplay
baseline for rotations, acquisition and intended variant. Resolve conflicts
explicitly using pinned game facts and matched PoB2 comparisons. Do not copy
a character wholesale or force arbitrary differences from effective choices.

Use the visible heatmap as directional evidence, never as an optimal tree or
proof of power. Where permitted owner-supplied PoB codes or .build exports are
available, compare their complete allocations offline, grouping by comparable
level and variant. Identify repeatable core nodes and synergies, connect them
using the pinned official tree, enforce quest/weapon-set/ascendancy budgets,
and check each complete candidate against representative trees and preceding
checkpoints. Do not mechanically union common nodes or truncate an endgame tree.
Check gems and gear against actual acquisition and requirements; snapshots
cannot prove rotation, affordability, damage or level-one acquisition.

If a checkpoint lacks a comparable snapshot, seek dated creator progression
evidence and pinned game facts; record the gap and block recommendation when
critical evidence remains unknown. Do not invent historical observations or
claim population-wide coverage. No bulk collection, automated extraction,
builds/profile APIs, undocumented endpoints, authenticated data or redistribution
without permission. Only manual public inspection and permitted supplied
exports for offline analysis are allowed. See https://poe.ninja/docs/api.

## Output

Create `src/builds-poe2/<id>.json` with `game: "poe2"`.
Use the same three-root `steps` shape as PoE 1 (`leveling`, `maps`, `endgame`)
and the four-section `guide` block (`summary`, `leveling`, `maps`, `bossing`).
Use at least five meaningful playable substeps, normally 8–12 where useful,
ending at a legal level-100 min-max target distinct from starter gear. Give
each step stable identity, a complete loadout and tree, ordered changes
including refunds or no change, and prioritized **What to work on next**.
Give each step a short milestone for the displayed label
`Lv <level> — <milestone>`. Use the exact modeled character level from
`steps[].level`, even for a step covering a range, not a gem level, area level,
trial recommendation or estimated trigger. Label-only edits must not change
step IDs or PoB2 exports.
Do not replace the existing guide or add a second catalogue entry without
owner authorization.

### Point and ascendancy ledger

Use `src/presets/poe2/campaign-checklist.yaml` for player-facing quest names,
locations, and reward directions. The separate `quest-rewards.yaml` is the
passive-budget baseline used by the verifier, not a campaign route.

- Passive points are a budget, not a target: `level - 1 + normal quest points`,
  with the quest points read from `src/presets/poe2/quest-rewards.yaml`.
- Each `+2 Weapon Set Passive Skill Points` row is a Book of Specialisation: it
  grants two normal points, counted in the normal budget, and two weapon-set
  points, spent only on weapon-set nodes. The campaign totals 24 normal and 24
  weapon-set points.
- There are no free class-start passives: level 1 has an empty tree, and the
  first point is spent at level 2.
- Each trial awards two ascendancy points: four trials, eight points in total,
  and no step holds more than eight.
- `ascendancyAllocations` is the per-step prefix of the allocation. Allocated points may be left unspent; the allocation must be a connected path from the
  ascendancy start.
- Trial gates are level 22, 40, 60 and 75; the first step that reaches 2, 4, 6 or
  8 points must have reached that trial's level.
- Respecs are allowed between steps; explain material changes. Only the earned per-step budget and connectivity constrain allocations.
- Never exceed the budget. `npm run builds:verify:poe2` fails a step that overspends,
  exceeds the earned ascendancy budget, or runs ahead of a trial
  gate.

### Delivery assets

A guide is not ready for review without all three assets:

- **Cover art** at `public/builds/<id>.webp`, 1400 × 788, generated for this
  guide's class, ascendancy and main skill. The guide header and OG metadata
  load it, so a missing file is a broken guide. Use only permitted artwork and
  check it on desktop and mobile.
- **PoB2 export** generated on demand in the browser from the current guide.
  Never add a `pob` block, share code or code hash to the guide JSON. The shared
  serializer uses pinned metadata and opens on level 1; each authored checkpoint
  is a passive-tree spec, skill set and item set. Run `npm run pob:check:poe2 -- --guide src/builds-poe2/<id>.json`
  with pinned PoB2 when available to validate the live-generated import.
  Generic or unavailable named gear targets remain in the export notes.
- **Build Planner export** for every step. It is generated in the browser from
  the guide through `src/compiled-data/poe2-build-planner.ts`; keep the pinned id
  map current with `npm run build-planner:refresh:poe2` after changing passives
  or gems, and check it with `npm run build-planner:check:poe2`. `npm test`
  builds a `.build` file for every authored step.

## Checks

Run `npm run yaml:validate` and confirm your guide is in scope for the check.
Report missing guide validation rather than assuming it passed. Check pinned
availability, ordinary and weapon-set points, connected normal and ascendancy
allocations, skills/supports, gear, attributes, life/mana, Spirit and
reservation. Every awarded ascendancy slug must resolve to a node in the pinned
tree, and the allocation must be a connected path from the ascendancy start.
Choose the best legal allocations without forcing a notable per award. Label unknown acquisition `UNKNOWN`; use only evidenced
fallbacks and block recommendation if critical acquisition remains unknown. Run `npm run builds:verify:poe2` (or `-- --guide src/builds-poe2/<id>.json`),
which `npm test` runs: it enforces the passive budget, earned ascendancy points, the trial gates, node existence, connectivity,
legal respecs, ascendancy membership and gear/gem shape, and comparisons of explicit gameplay facts. Missing facts remain warnings; this is not a PoB measurement. Run
`npm run pob:check:poe2` with the pinned PoB 2 checkout: it re-imports every
live-generated code and fails on unexpected importer differences. Feasibility fixtures
are not evidence for this build. Compare only useful alternatives at matched
levels and budgets.

## Handoff

Report the guide path, the cover art path, the on-demand PoB2 import validation result,
the Build Planner/`build-planner:check:poe2` result, checks completed and
evidence still needed. Use `poe2-guide-reviewer` once and fix material findings.
Never verify or publish without owner authorization, valid pinned evidence and
permitted asset provenance.

### Weapon sets

Use the canonical PoB equipment slots: `Weapon 1` and `Weapon 2` are set I main/off hand; `Weapon 1 Swap` and `Weapon 2 Swap` are set II main/off hand. Record only equipment supported by authored data or source evidence. A blank slot is not evidence that the slot is intentionally empty; do not copy set I into set II by default. Keep modifiers and base names intact, and check both sets in the guide and PoB export.
For skill groups, set `weaponSets: [1]`, `[2]` or `[1, 2]` only when the assignment is explicitly supported. Omit unknown assignments rather than guessing. Verify gem compatibility and persistent Spirit reservations separately for each set.

### Reservation evidence

Do not infer Spirit reservation from absence of a numeric field in PoB2, RePoE or other extracted data, and do not infer in-game activation from a PoB skill with `enabled=true`; a profile can list a skill as enabled while it was inactive in game or cost a different amount. Record an explicit owner-confirmed in-game Skills panel observation as `status: "verified"` with the observed value, date and context, separate from extracted game data. A verified zero cost must be an explicit numeric reservation fact (`required: 0`, with `available`), never a missing field. Recalculate Spirit at every checkpoint from base costs of all active reservations plus support-added flat Spirit costs (for example Deadly Herald +20, Clarity I +10 / Clarity II +20, Precision I +10), support reservation multipliers, reservation efficiency and gear Spirit. Missing or unknown reservation fields stay UNKNOWN and never become zero.

### Upstream synchronization

Use the committed pins on the guide revision, not an upstream head or pending
automation PR. The centralized [upstream synchronization workflow](../../../docs/upstream-synchronization.md)
proposes independently validated deterministic data and runtime-pin changes;
it does not refresh authored builds or replace historical measurement or
client-probe evidence. Treat review-required movements and failed checks as
review work. A successful current-runtime import check is not a new gameplay
measurement and does not change the original evidence's provenance.

