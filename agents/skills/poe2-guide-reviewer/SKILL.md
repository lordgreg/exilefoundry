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
Check that each playable label starts with the selected snapshot's exact
`steps[].level` and names its milestone.
Check the major-notable order and the legal level-100 target. Validate claimed
measurements against the exact pinned configuration and report. While the
verifier is paused, record unavailable checks and accept `UNMEASURED` as an
honest draft limitation, not proof. Schema validation and feasibility fixtures
do not verify the guide. Low measurements are suggestions, not defects.

## Handoff

Review once, read-only. Do not regenerate, repair, add PoE 1 ratings, or
promote the build. The generator owner fixes material findings and rechecks
affected evidence. Leave publication to the owner.
