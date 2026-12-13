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
report or publication verdict is required; report BLOCKED for critical evidence gaps.

## Checks

Trace the full route, not just the endgame: ordered legal tree deltas and
respecs, point budgets, skills/supports, gear, attributes, resources, real
acquisition and usable fallbacks. Check that each playable label starts with
the selected snapshot's exact character level and names its milestone.
Check that guide claims match the committed
tree, gear, gems and prose facts. Check that ladder and guide evidence is dated
and matches the reviewed patch. Flag popularity or "top 10" claims, a starter
step that assumes a level-100 re-created tree or luxury gear, and wholesale replication of one character or guide. Do not penalize shared optimal skills, links, ascendancy choices or effective paths. State what was not reproduced. Review ratings
separately by dimension:
tankiness, single target, map clear, cost (10 = cheapest), and campaign
leveling. Don’t infer clear from single target or survivability from ratings alone. A new 9/10
needs dimension-specific evidence, a named lower-scoring comparator, limits
and human sign-off; a 10 also needs evidence that no published peer clearly
does better on that axis.

### Reference fidelity and historical progression review (required when available)

Independently read the exact owner-provided reference or record access failure.
Compare each fresh-character checkpoint against its leveling strategy: actual
acquisition, gem levels, attributes, socket colors/links, resource sustain,
reservations, attainable gear, clear and boss rotations, damage scaling, and
transition readiness. Verify meaningful deviations using matched-level/budget
PoB comparisons where supported. Do not treat successful imports or structural
checks as gameplay evidence. A missing required skill, unverified critical
acquisition, impossible gear/reservation, absent rotation, premature transition,
invented fallback or unexplained material regression blocks recommendation.

Check that available Time Machine windows were considered and comparable
campaign, maps and endgame snapshots used; explain missing windows. Validate
actual levels, patch, mode, build variant, cohort size, pre-lab class, temporary
skills and same-character progression where possible. Compare observed passives,
masteries/jewels where applicable, ascendancies, skills/supports and gear at
each checkpoint. Verify independently derived tree paths and respecs against
pinned PoE1 rules, quest/bandit budgets and lab gates. Heatmaps alone cannot
establish an optimal or connected tree; check representative complete permitted
exports and distinguish inferred intermediate steps from observed allocations.
Require documented gaps and independent evidence for missing acquisition or
rotation facts. Skipped available comparable research is blocking; genuinely
unavailable research may use dated alternatives, but critical unknowns remain
BLOCKED. No scraping, unsupported API use or bulk extraction.

### Point and ascendancy ledger

- Recompute the budget independently from the quest-reward data: `level - 1`
  plus the Book of Skill points earned by then, including the two-point
  `An End to Hunger`, the zero-point `Web of Secrets` and the Act 2 placement of
  `The Way Forward`, plus the bandit point when the guide takes `kill-all`.
- Check that `ascendancyOrder` holds exactly two nodes per lab, both real nodes
  of the stated ascendancy, and eight in total; every published guide takes all
  four labs, so the compiler requires the full plan.
- Check that each step that has cleared a lab meets the lab gate: 33, 55, 68 and
  75.
- Accept a respec between steps with no note; a step may refund and respend
  points. Do not require the order list to repeat a node that was refunded.
- PoE 1 connectivity is a manual check: the official ascendancy topology is not
  committed. The compiler checks node existence, two per lab and the lab gates.
- Quote the step id in every finding.
- If a fact cannot be checked against the pinned data, mark it `UNVERIFIED`, not
  pass.

## Handoff

Review once, read-only. Do not repair the build, change ratings, or run a
command that rewrites artifacts in the shared checkout. The author fixes
material findings and rechecks affected evidence; the owner decides publication.
