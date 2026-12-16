---
name: poe2-guide-reviewer
description: Independently review Path of Exile 2 guide drafts and pinned evidence without editing or deciding publication.
---

# Path of Exile 2 Guide Reviewer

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
Treat owner-confirmed in-game observation as **verified** evidence, distinct
from extracted game data and imported profiles. Do not treat PoB `enabled=true`
as proof of in-game activation, and do not treat a missing reservation field as
zero.
Keep raw codes, individual profiles and local reports out of Git; only separately
reviewed, rights-cleared derived summaries may be committed.

## Shared gameplay correctness

Apply the [shared gameplay correctness contract](../references/gameplay-correctness.md) to every checkpoint.
Follow the [shared guide lifecycle policy](../references/guide-lifecycle.md) for adoption audits and retirement decisions.
Review all player-facing copy using the [shared guide editorial style](../references/guide-editorial-style.md).
Keep methodology and diagnostics in evidence/review records, not guide prose.
Check that `changelog` has only one entry per date and season, including older
entries. Flag duplicate rows, repeated notes and superseded internal corrections;
require a concise final-state summary without losing historical dates or evidence.
Run `npm run builds:verify:poe2` to enforce the unique keys.

## Inputs

Read `src/builds-poe2/<id>.json`, the
[generator's pinned scope and guide contract](../poe2-build-generator/SKILL.md),
and the cited PoE 2 facts and any exact PoB2 inputs or report. Record the
revision, candidate, pin and evidence read. Never use PoE 1 fallback data.

## Output

Return one Markdown report with prioritized correctness findings, practical
suggestions, and evidence limits. Name the affected step or transition,
evidence, player impact and proposed correction. Separate what is demonstrably
wrong from what is unknown or merely a trade-off.

## Checks

Trace all three roots and the complete route. Check connected ordered tree
changes, respecs, ordinary/ascendancy/weapon-set points, compatible skills
and supports, gear acquisition and fallbacks, attributes and Spirit/reservation.
Check that every `ascendancyOrder` slug resolves to the pinned ascendancy and
that each step's `ascendancyAllocations` is a connected path from the
ascendancy start. Check that each playable label starts with the selected
snapshot's exact `steps[].level` and names its milestone.
Check the chosen ascendancy order and the legal level-100 target. Use the
[shared evidence sources](../references/sources.md). Check source
provenance: the guide must name dated creator archives (`poebuilds.cc`,
`pobarchives.com`) or explain a manual, non-automated ladder check. Flag
automated ladder scraping, undocumented GGG endpoints, poe.ninja builds-API use,
authenticated data, and popularity or "top 10" claims. Check that a source from
another patch is not presented as proof for the pinned 1.0 tree or the RePoE
1.0.0.2.4 gem and item facts. Flag wholesale replication of one external guide or character, particularly
copied prose and rare equipment examples, and starter steps that assume luxury
gear or a recreated endgame tree. Do not penalize shared optimal skills, links,
ascendancy choices, mandatory uniques or effective passive paths. The PoE 2
generator's reference-fidelity rules govern this review.

### Gameplay acceptance

Independently read the exact owner-supplied reference (or record that access
failed). Trace every campaign checkpoint and transition as a fresh character,
not as an equipped endgame player. Check actual skill and support acquisition,
minimum levels, attributes, available sockets, weapon and mod legality, mana
and Spirit, clear and single-target rotations, damage scaling, affordable gear
and next upgrades. Check that the build works before refunding the old setup.
Verify the stated respec and prerequisites, not merely the legal point budget.

Compare every material gameplay deviation with the primary baseline at matched
levels and budgets; use PoB2 measurements where supported, with identical
enemy/configuration assumptions and explicit simulation limitations. Do not
invent thresholds, scores or gameplay claims. A historical heatmap is directional evidence only, not proof of performance.

### Historical progression review (required when available)

Independently verify the generator's Time Machine evidence for every build.
Check which available Hour 3/6/12/18, Day 1, later and latest windows were
considered and why particular windows were selected or skipped. Require
campaign, maps and endgame coverage where comparable public snapshots exist.
Verify actual level, league, patch, mode, archetype, cohort size and representative
profiles; prefer the same characters over time and multiple compatible examples
over one high-ranked character. Check the unascended class before the final
ascendancy/skill is available. Report selection bias, missing windows and
incompatible variants rather than assuming a ranked cohort proves quality.

For every guide checkpoint compare observed skills/supports, gear bases and
modifier priorities, ascendancies, passive clusters and transitions at matched
levels. Check independently derived passive paths against the official tree,
legal budgets, preceding checkpoints and any permitted complete reference
exports. A frequency heatmap alone is insufficient: mixed variants and missing
connecting nodes can invalidate consensus. Check actual gem/gear acquisition,
rotation and affordability separately using game facts and editorial evidence.
Require evidence for meaningful deviations; preserve effective choices rather
than demanding arbitrary originality.

Missing research where comparable public evidence is available is a blocking
finding. Where it is genuinely absent or inaccessible, record the gap and
review alternate dated progression evidence; critical unknowns remain BLOCKED.
Do not claim all builds or checkpoints are empirically verified merely because
a snapshot exists. Manual public inspection and offline analysis of permitted
supplied exports only; no scraping, unsupported API use or bulk extraction.

A missing or incompatible required skill, unverified critical acquisition,
impossible reservation or gear, missing boss/clear strategy, premature switch,
unjustified material regression or invented fallback is a blocking finding.
If critical evidence is unavailable, report BLOCKED rather than passing the
guide. Separate technical, source, simulation and in-game evidence; a successful
schema check or import does not demonstrate gameplay quality.

### Point and ascendancy ledger

Use `src/presets/poe2/campaign-checklist.yaml` for player-facing quest names,
locations, and reward directions. The separate `quest-rewards.yaml` is the
passive-budget baseline used by the verifier, not a campaign route.

- Recompute the normal passive budget independently from
  `src/presets/poe2/quest-rewards.yaml`: `level - 1` plus two points per
  `+2 Weapon Set Passive Skill Points` row earned by then. For each row the two
  normal points count; the two weapon-set points do not, and are spent only on
  weapon-set nodes.
- Check that level 1 has an empty tree and that every step holds no more nodes
  than its level and quests pay for.
- Check each step's `ascendancyAllocations` count: two points per award, never
  more than eight at one step. A step may show more than one award if two trials
  fall between steps; no notable per award is required, and unspent points are legal.
- Check the trial gates: the first step spending any points from each of the four awards must meet
  level 22, 40, 60 or 75.
- Check that every allocated node exists in the pinned tree, belongs to the
  stated ascendancy and connects to the ascendancy start. Check respec instructions and actual transition feasibility separately from
  structural legality.
- Check that every `ascendancyOrder` node appears in at least one step's
  `ascendancyAllocations`. A later respec is allowed, so the final allocation is
  not required to contain it.
- Quote the step id with each finding. If a fact cannot be checked against the
  pinned data, mark it `UNVERIFIED`, not pass.

Check the delivery assets: `public/builds/<id>.webp` exists at 1400 × 788; the
guide has no embedded `pob` block; the on-demand code opens at level 1,
contains every authored step and its decoded build imports at the pinned PoB2
version (check for documented importer differences); and
the Build Planner id map is current (`npm run build-planner:check:poe2`). The
`.build` export must build for every authored step; `npm test` exercises this.
Flag a missing asset, a code that drops intended nodes, or a planner export whose
passives, gems or inventory hints disagree with the step the page shows.

## Handoff

Review once, read-only. Do not regenerate, repair, add PoE 1 ratings, or
promote the build. The generator owner fixes material findings and rechecks
affected evidence. Leave publication to the owner.

### Weapon sets

Use the canonical PoB equipment slots: `Weapon 1` and `Weapon 2` are set I main/off hand; `Weapon 1 Swap` and `Weapon 2 Swap` are set II main/off hand. Record only equipment supported by authored data or source evidence. A blank slot is not evidence that the slot is intentionally empty; do not copy set I into set II by default. Keep modifiers and base names intact, and check both sets in the guide and PoB export.
For skill groups, set `weaponSets: [1]`, `[2]` or `[1, 2]` only when the assignment is explicitly supported. Omit unknown assignments rather than guessing. Verify gem compatibility and persistent Spirit reservations separately for each set.

### Reservation evidence

Rebuild the Spirit ledger independently at every checkpoint: base costs of active persistent skills in each weapon set, support-added flat Spirit costs (for example Deadly Herald +20, Clarity I +10 / Clarity II +20, Precision I +10), support reservation multipliers, reservation efficiency and gear Spirit. Do not accept `enabled=true` in a PoB export as proof of in-game activation or persisted reservation state. A missing reservation field in PoB2, RePoE or other extracted data is UNKNOWN, not zero; zero is valid only as an explicit observed value. Distinguish owner-confirmed in-game Skills panel evidence (`verified`, with date and observed value) from extracted `validated` data and require a source for both. Flag any guide that treats a missing field or imported profile as proof of a zero cost.

### Upstream synchronization

Use the committed pins on the guide revision, not an upstream head or pending
automation PR. The centralized [upstream synchronization workflow](../../../docs/upstream-synchronization.md)
proposes independently validated deterministic data and runtime-pin changes;
it does not refresh authored builds or replace historical measurement or
client-probe evidence. Treat review-required movements and failed checks as
review work. A successful current-runtime import check is not a new gameplay
measurement and does not change the original evidence's provenance.

