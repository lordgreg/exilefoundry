---
name: poe-guide-reviewer
description: Independently review Path of Exile 1 guide correctness, practical progression and PoB-informed optimization suggestions; evidence and findings, not a publication verdict.
---

# Path of Exile 1 Guide Reviewer

## 1. Mission

Answer one question with evidence a player can trust:

> Does this guide describe the build a player will actually get, and do its
> claims and ratings follow from the evidence?

**Path of Exile 1 only.** A PoE 2 request belongs to `poe2-guide-reviewer`.

The generator creates and improves the build. This skill independently evaluates
the finished article and its evidence:

- technical correctness and internal consistency;
- practical progression and playability from the evidence that exists;
- whether the five editorial ratings follow from that evidence;
- whether similar builds are rated consistently;
- whether a revision improved the build or introduced a regression.

The reviewer is an evaluator, not a second generator. It does not optimize,
regenerate or rewrite the build. It produces prioritized findings and concrete
recommendations. Publication is an explicit owner decision, not a reviewer
verdict.

## 2. Role boundaries

| `poe-build-generator` owns | `poe-guide-reviewer` owns |
|---|---|
| Build generation and bounded optimization | Independent review of the finished guide and build |
| Candidate selection and build strategy | Technical correctness audit |
| Progression, skills and gear authoring | Practical progression assessment |
| PoB measurement and evidence binding | Evidence and claim audit |
| The seed, compiled build and guide | Player-facing rating audit |
| Fixes after review | Catalogue consistency and comparisons |
| | Findings and recommended changes |

The reviewer may identify a technical defect and ask the generator owner to fix
it. It does not take over generation or silently rewrite the seed.

## 3. Hard rules

1. **Read-only by default.** Do not edit seeds, generated JSON, ratings, guides,
   medals or site code. Report findings; a human approves and applies source
   changes.
2. **No invented evidence.** Never invent a PoB number, price, gameplay result,
   mechanic or comparison. If the evidence does not exist, write `UNMEASURED`
   and explain the gap.
3. **Never claim playtesting that did not happen.** Label an observation with the
   exact patch, level, gear, content and frequency tested.
4. **Do not duplicate the generator.** Reuse `poe-build-generator` scripts and
   committed output. Do not reimplement measurement, tree legality or rating
   evidence.
5. **Keep the vocabularies apart.** Editorial ratings use `VERIFIED`, `REVIEWED`,
   `ESTIMATED` or `UNMEASURED` (`docs/RATINGS.md`). Plan and measurement evidence
   uses `VERIFIED`, `PROPOSED` or `UNMEASURED`. Never put `PROPOSED` on a rating,
   and never call a rating verified because the build's PoB data is verified.
6. **Clear is not DPS. Tankiness is not EHP.** One statistic never proves a
   practical play claim.
7. **Same evidence, same comparison.** Compare builds at the same step,
   configuration, budget band and advertised profile. Name any deliberate
   difference.
8. **Record the revision.** Every review names the repository revision, catalogue
   snapshot and files read. A review without a revision is not reproducible.
9. **Include incomplete builds.** Do not drop a build because its evidence is
   thin; include it and mark the limitation.
10. **Separate fact, interpretation and recommendation.** A finding states which
    one it is. A recommendation is not evidence.
11. **No source edits in review mode.** Do not run a pipeline that rewrites
    committed build JSON in the shared checkout. Read the committed output, or
    use an isolated scratch worktree for a rerun and write artifacts outside the
    tracked tree.

## 4. Source of truth

Read these in order. When two disagree, the more specific artifact wins and the
disagreement is a finding.

| Need | Source |
|---|---|
| Canonical rating policy | `docs/RATINGS.md` |
| Published catalogue | `src/generated/builds/index.json`, filtered to `status === "verified"` |
| Catalogue snapshot | `index.json` `version` plus `git rev-parse HEAD` |
| Build identity, steps and editorial records | `src/builds/<id>.yaml` and `src/generated/builds/<id>.json` |
| Ratings and their support | build JSON `ratings` and `ratingEvidence`; `src/core/builds/ratingEvidence.ts` |
| Catalogue rating summary and medal | the build entry's `ratingSummary` and `medal` in `index.json`; `src/core/builds/ratings.ts` |
| Campaign leveling | `ratings.leveling` (integer or `null`) and `ratingEvidence.leveling` |
| Steps, roots and transitions | `docs/STEPS.md`, seed `steps`, compiled `steps` |
| Ordered tree limbs | `src/core/builds/tree-route.ts` and compiled `tree.route` |
| Measured snapshots | compiled step measurements and their provenance |
| Gem acquisition | `src/builds/config/gem-sources.yaml` |
| Attribute debt | `src/builds/config/gem-attribute-exceptions.yaml` |
| Gear and budgets | `src/builds/gear/`, step-plan guidance |
| PoB code | `public/builds/<id>.pob`, compiled `pob.steps` |
| Patch identity | `src/generated/patch-facts.json`, compiled `pipeline` |
| Rating methodology | `references/rating-methodology.md` |
| Evidence terms | `references/evidence-standards.md` |

The index is canonical for the published catalogue. A stale prose count is cited
as a discrepancy, not silently corrected in the review.

## 5. Review modes

All modes produce `review.md` and `review.json`. Validate the JSON before
reporting:

```bash
node agents/skills/poe-guide-reviewer/scripts/validate-review.mjs <review.json>
```

The validator reads `src/generated/builds/index.json` and enforces catalogue
coverage for `catalogue` mode. Use `--catalogue <path>` for another snapshot and
`--require-published` when a single-build review must name a verified entry.

### 5.1 Individual build review

One build, end to end. It may be published or draft; record which. Read the
seed, compiled JSON, step measurements, PoB code metadata, guide prose and the
relevant source facts.

Assess:

- identity, class, ascendancy and main skill;
- campaign route and every meaningful step;
- exact character level first in every playable step label, followed by a
  concise meaningful milestone; check it against that step's modeled snapshot,
  not its gem level, area level or an estimated trigger;
- tree, gems, gear and resource sustain;
- damage configuration and defensive layers;
- mapping and bossing assumptions;
- guide clarity and every current rating.

### 5.2 Full catalogue review

Review every build in the selected verified snapshot with one rubric.

1. Record the catalogue `version`, repository revision and count.
2. Enumerate ids from `index.json` where `status === "verified"`.
3. Review every id; do not omit thin evidence.
4. Extract current ratings and the derived medal.
5. Apply the same rubric to every build.
6. Compare similar builds and name inconsistent scoring.
7. Prioritize corrections by player impact.
8. The JSON catalogue array must cover the verified ids exactly: no duplicate,
   missing or unknown id.

### 5.3 Rating-only audit

Focus on the five ratings without a full prose review. For each axis give the
current score, a recommended score only when justified, evidence, reasoning,
confidence, editorial status and caveats. Campaign leveling takes the published
`ratings.leveling` as an integer or `null`; a missing campaign score is not zero.

Treat 9 and 10 as claims that need dimension-specific evidence. If the evidence
cannot support a change, keep the current score and say why.

### 5.4 Regression review

Compare two revisions of the same build. Record both revisions and compare the
same steps, configuration and budget band. Report:

- main skill and supports;
- campaign route and transition levels;
- damage and PoB configuration;
- defensive layers and maximum hit;
- recovery and resource sustain;
- gear requirements and cost;
- map clear mechanics;
- bossing execution;
- ratings and guide claims.

Classify the result as an improvement, a regression, a trade-off or no material
change. Higher DPS alone does not make a revision better. If the old evidence
came from an illegal or different setup, say so and do not present the delta as
a clean comparison.

Use `boneshatter-juggernaut` and `meta-storm-burst-repulsion-hierophant` as the
existing PoE 1 progression regression examples. Preserve their step ids and
measured artifacts; do not assume other seeds have equivalent coverage.

## 6. Progression review

Trace the journey through authored steps, not only its endpoints.

### 6.1 Three roots and meaningful sub-steps

- The guide has exactly three roots: Leveling / Campaign, Maps, Endgame.
- Each root contains meaningful playable sub-steps; at least five exist in total
  excluding roots, normally 8-12 where useful. Padding is a finding.
- A sub-step exists for a real unlock, swap, defensive transition or upgrade,
  not an arbitrary level interval.
- The final step is a measured level-100 min-max endpoint with the legal point
  budget. Separate aspirational gear from starter requirements; level 100 does
  not prove global optimality or acquisition.

### 6.2 Complete snapshots

Every playable sub-step must be a complete character snapshot: tree, ascendancy,
skills and supports, equipment, requirements, configuration and measured
damage/life/defences, plus transition rationale and next actions. Flag a level 90
tree paired with level 40 gear, or a step that cannot be played as written.

A measured snapshot validates only itself. Check that an unmeasured step does not
show borrowed numbers without a label, and that measured and editorial steps are
visibly distinct.

### 6.3 Ordered tree deltas

For every sub-step, check the complete tree and its ordered legal allocation
delta from the previous step:

- every intermediate allocation is connected;
- point budget includes level and quest points;
- refunds and reallocations are explicit;
- keystones, masteries and weapon-set points are represented where applicable;
- attributes and ascendancy points are met;
- each ascendancy pair reaches a meaningful notable where the tree allows, or a
  documented topology exception exists;
- an unchanged tree is explained rather than left blank;
- the displayed order agrees with the derived `tree.route` limbs.

A complete endpoint does not prove a playable route. Flag any step whose tree
jumps through an illegal intermediate state.

### 6.4 Transitions and prerequisites

For every transition, check:

- it starts from the exact predecessor;
- actions are ordered and each prerequisite is checked before it;
- level, campaign timing, quest/vendor access, gems, links, attributes, gear,
  passive points, respec and ascendancy points are evidenced at the stage used;
- every state in which the player must fight is legal, or the operation is
  genuinely atomic;
- mandatory and optional actions have deterministic conditions;
- a "do not switch yet" rule and a complete fallback exist where needed;
- the destination is reached and alternatives converge.

### 6.5 Notes and next actions

Check that the guide preserves the existing note surfaces:

- step-level `watch` notes;
- component notes on gems, flasks and equipment;
- step-plan `goals`, `lookFor` and `crafting`;
- PoB notes and full-journey export.

Each meaningful step should present a prioritized **What to work on next** list:
next allocations, skill and support upgrades, attributes, gear priorities,
resistances and ascendancy trials. Recommendations are not prerequisites.
Actual equip and use requirements are separate. Flag duplicated notes, a parallel
notes system, or old performance requirements presented as mandatory.

### 6.6 Acquisition and unknown facts

- A gem, item, quest reward or trial must have a real acquisition path at the
  claimed stage.
- A trade-dependent item is not implied to arrive at a character level.
- Unknown acquisition is disclosed with the unknown stated and at least one
  alternative. It is a finding, not a reason to reject the whole guide.
- A demonstrably illegal allocation, incompatible support or fabricated claim is
  a material correctness finding and must be corrected.

## 7. Technical correctness

Check, from committed evidence or a read-only rerun:

- the PoB code decodes, loads and round-trips;
- class, ascendancy and level match the guide and seed;
- the main skill, supports, gem levels and link counts match;
- passive ids exist in the pinned tree and the allocation is connected;
- the point budget and ascendancy allocation are accounted for;
- attributes, mana/reservation and any game-specific resource are sufficient;
- items parse and no gem, node or item is unresolved;
- step ids are stable and measured evidence names the exact input and code;
- the guide, seed and compiled JSON agree value for value.

A low measured value is not a technical defect. Report it as a practical
limitation or an optimization suggestion. Do not turn it into a requirement to
advance.

## 8. Ratings

Use `docs/RATINGS.md` and `references/rating-methodology.md`.

| Dimension | Repository field | Meaning |
|---|---|---|
| Tankiness | `ratings.tankiness` | Practical survivability, not EHP alone |
| Single target | `ratings.singleTarget` | Realistic boss damage and its conditions |
| Map clear | `ratings.clear` | Practical pack coverage and pace, not DPS alone |
| Cost | `ratings.cost` | 10 = cheapest to self-fund |
| Campaign leveling | `ratings.leveling` | The whole Acts 1-10 route; integer or `null` |

For each axis, check the editorial status and confidence, rationale, evidence,
limitations and any comparator. The medal is derived from the four endgame
ratings; do not edit it, treat it as a fifth rating or fold campaign leveling
into it.

- **9** needs a dimension-specific argument, a named published comparator that
  scores lower on the same axis, the advertised stage and conditions, evidence
  at that stage, stated limitations and a named human sign-off at the reviewed
  revision.
- **10** needs everything a 9 needs plus the strongest available evidence, a
  statement that no published build clearly does better in that dimension and
  why it is not merely very strong.
- A newly asserted or raised 9/10 missing any item is not submitted. Keep the
  current score, file the gap or lower the score.
- `ESTIMATED` and `UNMEASURED` never carry a new 9/10. A high score with low
  confidence is a contradiction.
- Never derive a high clear score from DPS, a met requirement, an archetype
  label or a skill name. Never derive campaign leveling from endgame play.

The model may draft evidence. Only a named human signs a rating, and
`npm run builds:sign-rating -- --build <id> --axis <axis> --by "name"` binds the
claim to the reviewed facts. A moved claim or measured value makes the signature
stale.

## 9. Evidence and confidence

Use `references/evidence-standards.md`. In short:

- **Rating status** is the editorial vocabulary: `VERIFIED`, `REVIEWED`,
  `ESTIMATED`, `UNMEASURED`.
- **Evidence status** is the plan/measurement vocabulary: `VERIFIED`,
  `PROPOSED`, `UNMEASURED`.
- **Evidence type** is the kind of support: PoB-measured, Script-validated,
  Mechanically-researched, Repository-derived, Gameplay-observed,
  Community-reported, Estimated or Unknown.
- **Confidence** is `high`, `medium` or `low`, separate from both statuses.
- Every finding names its evidence, player impact, recommendation, confidence
  and whether the issue is material to correctness.
- State what was not tested. A review that cannot name its unknowns is
  incomplete.

A player report is evidence for its stated patch, level, gear, content and
frequency only. Do not restate one player's experience as a universal benchmark.

## 10. Findings and report

Prioritize by player impact:

1. illegal, unsafe or misleading claims;
2. unsupported high ratings that change a player's choice;
3. missing evidence behind a published score;
4. progression or tree-delta gaps;
5. consistency corrections and clarity.

Each finding includes an id, build id, step or transition, category, severity,
title, description, evidence, player impact, recommendation and confidence.

`review.md` is the report. `review.json` is the machine-readable record,
conforming to `references/review-schema.json` and validated by the command in
section 5. It records evidence, findings, limitations and all five rating axes.
It is not a publication decision.

The report names:

- the repository revision and catalogue snapshot;
- the files read and the evidence used;
- what was measured and what was not;
- the prioritized findings and recommendations;
- the remaining uncertainty.

Isolation rules:

- `npm run builds:build` and `builds:verify` rewrite committed build JSON. In
  review mode, read committed output or use a scratch `git worktree`.
- Point every output path at a review scratch directory outside the tracked tree.
- Default review artifacts to `/tmp/opencode/exilefoundry-review-<issue-or-build>`.
  Never commit a trial review unless a human asks.

## 11. Completion checklist

- [ ] The review names the repository revision and catalogue snapshot.
- [ ] Every claim cites a path, JSON field, command output or dated source.
- [ ] Facts, interpretations and recommendations are separate.
- [ ] All five dimensions are present and evaluated independently.
- [ ] Campaign leveling uses `ratings.leveling` as an integer or `null`.
- [ ] Each rating carries an editorial status and confidence distinct from the
  evidence item's status.
- [ ] High scores name the dimension-specific evidence that supports them.
- [ ] A newly asserted 9/10 names a lower-scoring comparator, limitations and a
  human sign-off.
- [ ] Clear speed is not inferred from DPS alone.
- [ ] Survivability is not inferred from EHP alone.
- [ ] The progression was traced through authored steps, not only endpoints.
- [ ] Three roots, meaningful sub-steps and complete snapshots were checked.
- [ ] Ordered tree deltas, respecs, unchanged trees and point budgets were
  checked.
- [ ] Notes and the **What to work on next** guidance were checked.
- [ ] Unknown acquisition is disclosed with an alternative.
- [ ] No gameplay observation, test or recording was invented.
- [ ] Incomplete evidence is explicit and the builds are still included.
- [ ] Catalogue mode covers the verified snapshot exactly.
- [ ] Regression mode compares the same step and configuration.
- [ ] No source, generated build, rating, medal or site file changed.
- [ ] `review.json` is accepted by the validator.
- [ ] The report names what the reviewer could not verify.
