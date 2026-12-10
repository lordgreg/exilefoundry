---
name: poe-build-generator
description: Author Path of Exile 1 build guides from reviewed authored data and bounded comparisons.
---

# Path of Exile 1 Build Generator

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
Top-ladder characters are usually level-100 min-maxed snapshots with re-created
trees and expensive gear: use them for direction, never as the leveling plan,
starter budget or a character to copy.

## Output

Create `src/builds-poe1/<id>.yaml`: one stable id per main skill and ascendancy.
Use three roots (Leveling, Maps, Endgame) with at least five meaningful playable
substeps total; target 8–12 where useful. End with a level-100 setup
using a legal point budget; separate aspirational gear from starter needs.
Give each playable step a short milestone for the displayed label
`Lv <level> — <milestone>`, such as `Lv 28 — Sunder`. Use the step's exact
modeled `level`, even if it covers a range, not a gem level, area level,
trial recommendation or estimated trigger. Label-only edits must not change
step IDs or PoB exports.

Reuse existing notes. For each step show the tree, ascendancy, skills/supports,
gear, requirements, meaningful transition and prioritized **What to work on
next**. Explain the ordered legal tree changes, including refunds or no change,
and aim for a major notable per two ascendancy points where legal. Next actions
are advice, not equip or use requirements. Keep step ids stable when updating
a guide. Never hand-edit compiled JSON.

### Point and ascendancy ledger

- Passive points are a budget, not a target: `level - 1 + quest points`, with
  quest points read from the Book of Skill rewards in
  `src/presets/poe1/quest-rewards.yaml`.
- Most books award one point. `An End to Hunger` awards two, `Web of Secrets`
  awards none, and `The Way Forward` is earned after reaching Act 2.
- A `kill-all` bandit choice adds the 24th point; the full campaign total is 24.
- `ascendancyOrder` lists both nodes each lab awards: the notable and its
  partner, two per lab, four labs, eight points in total.
- Lab gates are level 33, 55, 68 and 75; a step that has cleared a lab must have
  reached its level.
- Respecs are allowed at any step without a note. A step may refund points and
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
- **PoB export** in the guide's `pob` block. Publish a real exported code with
  its `ref`, `checkpoint`, `code`, `codeHash` and measured `steps` through the
  existing PoE 1 `builds:*` workflow, then run `npm run builds:build`. Never
  hand-write or guess a code, and never let a label-only edit change the code or
  its steps.

## Checks

Run `npm run yaml:validate` and `npm run builds:build`. Check connected
allocations and budgets, gem/support compatibility, attributes, links,
resource sustain, item parsing and guide facts. Confirm the cover art exists at
the guide id and the `.pob` source/`pob` block is current for the tested
revision. Label unknown acquisition with a realistic fallback. Compare a small
number of promising tree, support or gear alternatives at matched level and
budget. Record source metadata (URL, league, mode, date, rank/level and
character when relevant) and keep ladder-derived choices directional. Label
late-respec trees, mandatory expensive items and any acquisition you could not
verify. Editorial ratings are separate; use the reviewer rubric.

## Handoff

Report the authored path, cover art path, PoB `ref`/`checkpoint`, checks run,
trade-offs and unresolved gaps. Use `poe-guide-reviewer` for one independent
review; fix material findings and recheck affected data. Keep drafts isolated.
Only the owner authorizes publication; preserve asset provenance, patch pinning
and evidence integrity.
