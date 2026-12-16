---
name: poe-guide-reviewer
description: Independently review Path of Exile 1 guides for correctness, practical progression and supported ratings.
---

# Path of Exile 1 Guide Reviewer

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
Review all player-facing copy using the [shared guide editorial style](../references/guide-editorial-style.md).
Keep methodology and diagnostics in evidence/review records, not guide prose.

## Inputs

Read the authored YAML in `src/builds-poe1/`, its compiled JSON and source PoB
evidence if available, the [generator's guide contract](../poe-build-generator/SKILL.md),
and the cited patch and acquisition sources. Use the
[shared evidence sources](../references/sources.md) and require dated external
references or an explicit manual ladder check. Record the revision, build id,
league, mode, URL, date and character or author behind each claim. For a
catalogue review, use `src/generated/poe1/builds/index.json` as the snapshot and
reconcile the reviewed IDs with its compiled entries. For active recommendations,
also apply the PoE 1 editorial lifecycle manifest; retain deprecated IDs in
historical and technical audits.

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
- Accept a legal respec between steps with transition instructions; a step may refund and respend
  points. Do not require the order list to repeat a node that was refunded.
- PoE 1 connectivity is a manual check: the official ascendancy topology is not
  committed. The compiler checks node existence, two per lab and the lab gates.
- Quote the step id in every finding.
- If a fact cannot be checked against the pinned data, mark it `UNVERIFIED`, not
  pass.

### On-demand Path of Building delivery

Verify that `public/builds/<id>.webp` exists at 1400 × 788, the guide contains no
embedded export code or redundant generated hash, and the browser-generated
PoB1 export opens at level 1 with its first tree, skill and item sets active.
If the authored guide starts later, verify that the empty level-1 opening state
has not replaced or altered the first real checkpoint. Compare each actual
checkpoint against the exported allocations (including masteries and
ascendancy), equipped items/flasks, gem/support socket groups and supported
bandit and Pantheon choices. Run `npm run pob:check:poe1` with the pinned importer to distinguish unsupported
or normalized PoB fields from defects in serialization. Flag missing authored
gear, altered node IDs, incorrect levels or selector order; never accept
invented items, links or connector nodes. The global PoB character level must
be adjusted when inspecting later checkpoint sets. A successful import does
not establish performance or prove gameplay feasibility.

## Handoff

Review once, read-only. Do not repair the build, change ratings, or run a
command that rewrites artifacts in the shared checkout. The author fixes
material findings and rechecks affected evidence; the owner decides publication.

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

