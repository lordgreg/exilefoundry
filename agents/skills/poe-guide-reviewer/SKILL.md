---
name: poe-guide-reviewer
description: Independently review Path of Exile 1 guides for correctness, practical progression and supported ratings.
---

# Path of Exile 1 Guide Reviewer

## Inputs

Read the authored YAML in `src/builds-poe1/`, its compiled JSON and bound PoB
evidence if available, the [generator's guide contract](../poe-build-generator/SKILL.md),
and the cited patch and acquisition sources. Use the
[shared evidence sources](../references/sources.md) and require dated external
references or an explicit manual ladder check. Record the revision, build id,
league, mode, URL, date and character or author behind each claim. For a
catalogue review, use `src/generated/builds/index.json` as the snapshot and
reconcile the reviewed IDs with its verified entries.

## Output

Return one Markdown report with prioritized findings, useful optimization
suggestions, checks run and evidence gaps. Each finding names the step or
transition, evidence, player impact and recommended correction. Separate
correctness defects, preferences and missing evidence. No machine-readable
report or publication verdict is required.

## Checks

Trace the full route, not just the endgame: ordered legal tree deltas and
respecs, point budgets, skills/supports, gear, attributes, resources, real
acquisition and usable fallbacks. Check that each playable label starts with
the selected snapshot's exact character level and names its milestone.
Check that guide claims match the committed
tree, gear, gems and prose facts. Check that ladder and guide evidence is dated
and matches the reviewed patch. Flag popularity or "top 10" claims, a starter
step that assumes a level-100 re-created tree or luxury gear, and any verbatim
copy of one character or guide. State what was not reproduced. Review ratings
separately by dimension:
tankiness, single target, map clear, cost (10 = cheapest), and campaign
leveling. Don’t infer clear from single target or survivability from ratings alone. A new 9/10
needs dimension-specific evidence, a named lower-scoring comparator, limits
and human sign-off; a 10 also needs evidence that no published peer clearly
does better on that axis.

## Handoff

Review once, read-only. Do not repair the build, change ratings, or run a
command that rewrites artifacts in the shared checkout. The author fixes
material findings and rechecks affected evidence; the owner decides publication.
