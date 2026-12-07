---
name: poe2-build-generator
description: Author Path of Exile 2 guides with pinned PoE 2 facts and explicit evidence limits.
---

# Path of Exile 2 Build Generator

## Inputs

Read `AGENTS.md`, the guide schema selected by `scripts/yaml-validator.mjs`,
and the repository's PoE 2 data and quest rewards. Use
`src/builds-poe2/grim-pillars-spell-totem-oracle.json` for shape only. Stay on game 0.5.0 and PoB2 v0.23.1
(`7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`). The
[scoped oracle approval](https://github.com/lordgreg/exilefoundry/issues/65#issuecomment-7358636634)
does not authorize publication. Follow the [catalogue backlog](references/catalogue.md):
Spark Chronomancer first, with owner acceptance on desktop and mobile before
expansion. Never substitute PoE 1 facts or commands.

## Sources and evidence

Use creator-submitted build archives for comparison: `poebuilds.cc` and
`pobarchives.com`. Treat their builds as dated editorial references, not as
ladder truth. Record the URL, author, league, date read and the exact variant
used. Keep the repository pin: game 0.5.0 and PoB2 v0.23.1. If a source is
0.5.5, say so and do not present its numbers as 0.5.0 proof.

Do not scrape poe.ninja, `pathofexile2.com/ladders`, GGG APIs or any character
ladder. Do not use undocumented internal endpoints. Do not add popularity or
"top 10" claims. A manual, non-automated look at public ladder rank and level is
allowed only as context, never as build data.

Re-author gear, gems and tree from at least two independent references when they
agree. Keep mandatory interactions, but change rare item names, rolls and pathing
so the guide is not a copy of one source. Mark any unverified acquisition or
interaction `UNKNOWN` and give a fallback.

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

## Checks

Run `npm run yaml:validate` and confirm your guide is in scope for the check.
Report missing guide validation rather than assuming it passed. Check pinned availability, ordinary and
weapon-set points, connected allocations, skills/supports, gear, attributes,
life/mana, Spirit and reservation. Reach one major notable per two-point
ascendancy award where legal; cite any pinned topology exception. Label unknown
acquisition `UNKNOWN` and give a fallback. There is no PoE 2
verifier, and feasibility fixtures are not evidence for this build. Compare
only useful alternatives at matched levels and budgets.

## Handoff

Report the guide path, checks completed and evidence still needed. Use
`poe2-guide-reviewer` once and fix material findings. Never verify or publish
without owner authorization, valid pinned evidence and permitted asset
provenance.
