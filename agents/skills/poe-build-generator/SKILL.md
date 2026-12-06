---
name: poe-build-generator
description: Author Path of Exile 1 build guides from pinned PoB measurements and bounded comparisons.
---

# Path of Exile 1 Build Generator

## Inputs

Read `AGENTS.md`, the guide schema selected by `scripts/yaml-validator.mjs`,
an existing guide in `src/builds-poe1/`, and the pinned PoE 1 data. Use the
repository's PoE 1 quest rewards and gear presets for acquisition and budget
assumptions. Record the patch, playstyle,
budget and trade/SSF assumptions. Use public guides as manual research leads,
not proof; no ladder or GGG API calls, cookies, or scraping. Never use PoE 2 data.

## Output

Create `src/builds-poe1/<id>.yaml`: one stable id per main skill and ascendancy.
Use three roots (Leveling, Maps, Endgame) with at least five meaningful playable
substeps total; target 8–12 where useful. End with a measured level-100 setup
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

## Checks

Run `npm run yaml:validate`, `npm run builds:build`,
`npm run builds:verify -- --build=<id>` with the pinned PoB, and
`npm run builds:check -- --build=<id>` when a bound export exists. Check
connected allocations and budgets, gem/support compatibility, attributes,
links, resource sustain, item parsing and code/report agreement. Bind numbers
to the exact step and PoB configuration; label missing measurements `UNMEASURED`
and unknown acquisition with a realistic fallback. Compare a small number of
promising tree, support or gear alternatives at matched level, budget, enemy
and settings. Low damage or defenses inform recommendations, not pass/fail.
Editorial ratings are separate; use the reviewer rubric, not PoB scores.

## Handoff

Report the authored path, checks run, measured trade-offs and unresolved gaps.
Use `poe-guide-reviewer` for one independent review; fix material findings and
remeasure affected setups. Keep drafts isolated. Only the owner authorizes
publication; preserve asset provenance, patch pinning and evidence integrity.
