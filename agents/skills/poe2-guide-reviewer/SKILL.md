---
name: poe2-guide-reviewer
description: Independently review Path of Exile 2 guide drafts and pinned evidence without editing or deciding publication.
---

# Path of Exile 2 Guide Reviewer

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
Check the major-notable order and the legal level-100 target. Use the
[shared evidence sources](../references/sources.md). Check source
provenance: the guide must name dated creator archives (`poebuilds.cc`,
`pobarchives.com`) or explain a manual, non-automated ladder check. Flag
automated ladder scraping, undocumented GGG endpoints, poe.ninja builds-API use,
authenticated data, and popularity or "top 10" claims. Check that a source from
another patch is not presented as proof for the pinned 1.0 tree or the RePoE
0.5.5.10 gem and item facts. Flag wholesale replication of one external guide or character, particularly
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
invent thresholds, scores or gameplay claims. A historical heatmap is useful
directional evidence only; check cohort level, patch, mode, selection bias,
variant and actual skill/equipment. No scraping or unsupported APIs.

A missing or incompatible required skill, unverified critical acquisition,
impossible reservation or gear, missing boss/clear strategy, premature switch,
unjustified material regression or invented fallback is a blocking finding.
If critical evidence is unavailable, report BLOCKED rather than passing the
guide. Separate technical, source, simulation and in-game evidence; a successful
schema check or import does not demonstrate gameplay quality.

### Point and ascendancy ledger

- Recompute the normal passive budget independently from
  `src/presets/poe2/quest-rewards.yaml`: `level - 1` plus two points per
  `+2 Weapon Set Passive Skill Points` row earned by then. For each row the two
  normal points count; the two weapon-set points do not, and are spent only on
  weapon-set nodes.
- Check that level 1 has an empty tree and that every step holds no more nodes
  than its level and quests pay for.
- Check each step's `ascendancyAllocations` count: two points per award, never
  more than eight at one step. A step may show more than one award if two trials
  fall between steps; each pair needs a notable.
- Check the trial gates: the first step reaching 2, 4, 6 or 8 points must meet
  level 22, 40, 60 or 75.
- Check that every allocated node exists in the pinned tree, belongs to the
  stated ascendancy and connects to the ascendancy start. Check respec instructions and actual transition feasibility separately from
  structural legality.
- Check that every `ascendancyOrder` notable appears in at least one step's
  `ascendancyAllocations`. A later respec is allowed, so the final allocation is
  not required to contain it.
- Quote the step id with each finding. If a fact cannot be checked against the
  pinned data, mark it `UNVERIFIED`, not pass.

Check the delivery assets: `public/builds/<id>.webp` exists at 1400 × 788; the
guide has a `pob` block whose `checkpoint` is a real step, whose `steps` lists
every authored step, whose `codeHash` matches the code and whose decoded build
imports at the pinned PoB2 version; and
the Build Planner id map is current (`npm run build-planner:check:poe2`). The
`.build` export must build for every authored step; `npm test` exercises this.
Flag a missing asset, a code that drops intended nodes, or a planner export whose
passives, gems or inventory hints disagree with the step the page shows.

## Handoff

Review once, read-only. Do not regenerate, repair, add PoE 1 ratings, or
promote the build. The generator owner fixes material findings and rechecks
affected evidence. Leave publication to the owner.
