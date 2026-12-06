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
acquisition `UNKNOWN` and give a fallback. The guide verifier is paused:
label new measurements `UNMEASURED` and don’t present feasibility fixtures
as evidence for this build. When measurement is available, bind numbers to
the exact step, input and report, and compare only useful alternatives with
matched settings. Low measurements are advice, not gates.

## Handoff

Report the guide path, checks completed and evidence still needed. Use
`poe2-guide-reviewer` once and fix material findings. Keep the candidate
unmeasured while verification is paused; never verify or publish without
owner authorization, valid pinned evidence and permitted asset provenance.
