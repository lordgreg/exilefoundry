---
name: poe-build-generator
description: Author Path of Exile 1 build guides from reviewed authored data and bounded comparisons.
---

# Path of Exile 1 Build Generator

## Offline reference evidence

When owner-supplied PoB codes exist, run `npm run evidence:analyze:poe1 -- --build <id>`
and `npm run evidence:compare:poe1 -- --build <id>` (if a guide exists).
Read `.cache/evidence/poe1/<id>/analysis.json` and `comparison.json`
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
Keep raw codes, individual profiles and local reports out of Git; only separately
reviewed, rights-cleared derived summaries may be committed.

## Shared gameplay correctness

Apply the [shared gameplay correctness contract](../references/gameplay-correctness.md) to every checkpoint.
Follow the [shared guide lifecycle policy](../references/guide-lifecycle.md) for adoption audits and retirement decisions.
Write all player-facing copy using the [shared guide editorial style](../references/guide-editorial-style.md).
Keep methodology and diagnostics in evidence/review records, not guide prose.

## Inputs

Read `AGENTS.md`, the guide schema selected by `scripts/yaml-validator.mjs`,
an existing guide in `src/builds-poe1/`, and the pinned PoE 1 data. Use the
repository's PoE 1 quest rewards and gear presets for acquisition and budget
assumptions. Record the patch, playstyle, budget and trade/SSF assumptions. Use
the [shared evidence sources](../references/sources.md) for manual research: the
official ladder, poe.ninja, the wiki, poedb, Maxroll, PoE Vault, poebuilds.cc,
PoB Archives and the official class forums. Public guides and ladder characters
are dated leads, not proof. Do not scrape ladders, call GGG or poe.ninja APIs,
use authenticated sessions or bulk-extract data. Never use PoE 2 data.
Late-league ladder snapshots may contain respecs and luxury gear; use actual
early Time Machine characters instead where available. Never infer power from
rank or copy a character wholesale.

## Reference fidelity and gameplay quality

When the owner supplies a guide, read its exact variant and campaign progression
as the gameplay baseline. Preserve effective skills, supports, weapon types,
mandatory uniques, ascendancy order and passive synergies unless a documented
gameplay improvement or compatibility reason justifies deviation. Independently
author explanations and affordable gear examples; do not change pathing merely
for originality or reproduce a complete guide. Corroborate with independent
patch-matched evidence; record inaccessible sources and never invent a fallback.

At each checkpoint verify actual fresh-character quest/vendor/drop acquisition,
gem levels, attributes, sockets/colors/links, weapon requirements, realistic
gear, mana/life sustain, reservations, damage scaling, clear and boss rotations,
defenses and transition prerequisites. Keep the prior playable setup until the
replacement is functional; document necessary refunds and acquisition costs.
Compare material deviations in pinned PoB at matched levels, budget and
configuration where supported, distinguishing simulation from actual gameplay.
Critical unknowns block recommendation rather than passing on structural checks.

### Historical progression evidence (required when available)

Manually inspect public poe.ninja Time Machine windows for the matching patch,
league, mode and archetype: consider Hour 3, 6, 12, 18, Day 1, later daily/weekly
snapshots and latest as available. Choose relevant windows covering campaign,
maps and endgame; document missing/skipped windows and why. Use actual character
levels and lab/quest milestones, not elapsed time. Include pre-lab class and
temporary leveling skills; final skill/ascendancy filters may exclude them.
Prefer tracking the same characters and several compatible examples per stage
where available. Separate variants, party/twink gear, respecs and luxury gear.

For every checkpoint record source links, window, level, mode, cohort size and
observed skill/support links, gear/mod priorities, ascendancy, passive clusters,
connecting paths and transitions. Use the heatmap for directional consensus,
not a complete tree or performance proof. Where the owner provides permitted
PoB exports, compare full allocations offline by level and variant, including
jewel/cluster/mastery choices and dependencies where applicable. Build connected
legal paths using pinned PoE1 facts, check the normal quest/bandit point and lab
budgets, and compare complete trees and transitions. Do not mechanically union
popular nodes or truncate a late respec tree. When exact levels are absent, use
nearby comparable evidence and explicitly label the intervening route inferred;
level 1 begins from actual fresh-character state. Use dated alternate sources
for gaps, and block when critical evidence remains unknown. No automated
extraction, bulk collection, internal APIs, authenticated data or redistribution
without permission. See https://poe.ninja/docs/api.

## Output

Create `src/builds-poe1/<id>.yaml`: one stable id per main skill and ascendancy.
Use three roots (Leveling, Maps, Endgame) with at least five meaningful playable
substeps total; target 8–12 where useful. End with a level-100 setup
using a legal point budget; separate aspirational gear from starter needs.
Give each playable step a short milestone for the displayed label
`Lv <level> — <milestone>`, such as `Lv 28 — Sunder`. Use the step's exact
modeled `level`, even if it covers a range, not a gem level, area level,
trial recommendation or estimated trigger. Label-only edits must not change
step IDs or the underlying exported allocations and equipment.

Reuse existing notes. For each step show the tree, ascendancy, skills/supports,
gear, requirements, meaningful transition and prioritized **What to work on
next**. Explain the ordered legal tree changes, including refunds or no change,
and select legal ascendancy allocations for gameplay value. Next actions
are advice, not equip or use requirements. Keep step ids stable when updating
a guide. Never hand-edit compiled JSON.

### Point and ascendancy ledger

- Passive points are a budget, not a target: `level - 1 + quest points`, with
  quest points read from the Book of Skill rewards in
  `src/presets/poe1/quest-rewards.yaml`.
- Most books award one point. `An End to Hunger` awards two, `Web of Secrets`
  awards none, and `The Way Forward` is earned after reaching Act 2.
- A `kill-all` bandit choice adds the 24th point; the full campaign total is 24.
- `ascendancyOrder` lists both nodes each lab awards: the selected connected nodes, two per completed lab. No mandatory notable.
- Lab gates are level 33, 55, 68 and 75; a step that has cleared a lab must have
  reached its level.
- Respecs are allowed at any step; explain material transitions. A step may refund points and
  spend them elsewhere as long as the total stays legal.
- Never exceed the budget. `npm run builds:build` fails a step that spends more
  points than its level and quests pay for, lists a lab early or assigns the
  wrong number of ascendancy nodes.

### Delivery assets

A guide is not ready for review without both assets:

- **Cover art** at `public/builds/<id>.webp`, 1400 × 788, generated for this
  guide's class, ascendancy and main skill. The guide header and OG metadata
  load it, so a missing file is a broken guide. Use only permitted artwork and
  check it on desktop and mobile.
- **PoB export** generated on demand in the browser from the current compiled
  guide. Never add a `pob` block, share code, generated hash or `.pob` delivery
  file to a guide. Keep the source evidence and the frozen canonical checkpoints;
  use the actual authored character levels, allocations, item and flask slots,
  socket/link groups, gems/supports, ascendancies, bandit and Pantheon choices.
  The full code starts at level 1 with matching first tree, skill and item sets.
  Author an actual fresh-character checkpoint when evidence supports it; if the
  earliest authored checkpoint is later, the export starts with an empty
  unallocated opening state rather than inventing a level-1 loadout. All authored
  checkpoints remain intact.

## Checks

Run `npm run yaml:validate` and `npm run builds:build`. Check connected
allocations and budgets, gem/support compatibility, attributes, links,
resource sustain, item parsing and guide facts. Confirm the cover art exists at
the guide id and validate the on-demand PoB1 code with the pinned importer (`npm run pob:check:poe1`),
including every authored checkpoint, not just the default selection. Compare
normal and ascendancy node IDs, mastery choices, item/flask slots, gem/support
identities and socket groups, and supported quest choices against the canonical
snapshots. Record importer limitations distinctly from genuine export defects;
never add connecting nodes or fabricate equipment to conceal a discrepancy.
Label unknown acquisition and use only evidenced, obtainable fallbacks; block critical unknowns. Compare a small
number of promising tree, support or gear alternatives at matched level and
budget. Record source metadata (URL, league, mode, date, rank/level and
character when relevant) and keep ladder-derived choices directional. Label
late-respec trees, mandatory expensive items and any acquisition you could not
verify. Editorial ratings are separate; use the reviewer rubric.

## Handoff

Report the authored path, cover art path, pinned PoB1 import results, checks run,
trade-offs and unresolved gaps. Use `poe-guide-reviewer` for one independent
review; fix material findings and recheck affected data. Keep drafts isolated.
Only the owner authorizes publication; preserve asset provenance, patch pinning
and evidence integrity.

### Weapon sets

Use the canonical PoB equipment slots: `Weapon 1` and `Weapon 2` are set I main/off hand; `Weapon 1 Swap` and `Weapon 2 Swap` are set II main/off hand. Record only equipment supported by authored data or source evidence. A blank slot is not evidence that the slot is intentionally empty; do not copy set I into set II by default. Keep modifiers and base names intact, and check both sets in the guide and PoB export.

### Upstream synchronization

Use the committed pins on the guide revision, not an upstream head or pending
automation PR. The centralized [upstream synchronization workflow](../../../docs/upstream-synchronization.md)
proposes independently validated deterministic data and runtime-pin changes;
it does not refresh authored builds or replace historical measurement or
client-probe evidence. Treat review-required movements and failed checks as
review work. A successful current-runtime import check is not a new gameplay
measurement and does not change the original evidence's provenance.

