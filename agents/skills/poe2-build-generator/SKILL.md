---
name: poe2-build-generator
description: Generate practical Path of Exile 2 progression guides from pinned PoB2 measurements and bounded comparisons; evidence-driven correctness without performance cutoffs.
---

# Path of Exile 2 Build Generator

## 1. Mission and ownership

Produce two matching artifacts:

1. a player-facing guide with a coherent route, actionable transitions,
   equipment, skills, passive allocations and measured evidence;
2. a structured seed accepted by `src/poe2/builds/schema/build.schema.json`,
   plus the pinned PoB2 verification report when measurements are available.

The guide explains the structured artifact; it does not replace it. Use the PoE 1
generator for process patterns only. Never copy PoE 1 data, commands, assumptions
or mechanics into a PoE 2 build.

**PoE 2 only.** A PoE 1 request belongs to `poe-build-generator`.

## 2. Pinned scope and evidence

- Game **0.5.0**, PoB2 **v0.23.1**, commit
  `7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`.
- Only the eight supported classes and the entities present in the pinned PoB2
  data and the existing schema allowlists.
- PoB2 is the numerical oracle. Every numerical claim names the checkpoint,
  exact input and code hashes, report and pin. Reuse its measurements; never
  estimate, hand-calculate or round optimistically.
- PoB2 proves the measured configuration only. It does not prove campaign or
  quest timing, vendor availability, drops, item acquisition, live-client
  behaviour or gameplay quality. Source those separately or mark them `UNKNOWN`.
- Treat as technically invalid: rejected code, unresolved enabled gems,
  unparsed required modifiers, unmet attributes or resources, Spirit
  over-reservation, or a mismatch between authored and measured state. Correct
  the configuration; never fabricate a valid input. Missing measurement means
  `UNMEASURED`, not a fabricated pass; it is not a performance threshold.
- A low measured damage, life or defence value is a finding and a prioritized
  recommendation. It is not by itself a reason to stop the build, hide the
  number or refuse to compile it.
- Spark is a development fixture. Never promote or publish it because a local
  exercise succeeded.

**Measure to improve, not to block.** Keep technical validity, measured evidence
and editorial claims separate.

## 3. Workflow

### 3.1 Understand and bound the request

Use supplied preferences. Ask only for a material missing choice; otherwise
state reasonable assumptions. Confirm the supported class, archetype, goal,
budget and acquisition mode, and guide scope. Reject an unsupported patch or
game-data request.

Read the repository contract before designing:

- `AGENTS.md`, `PLAN.md` and `PLAN-BUILDS.md` section 4.1;
- `docs/RATINGS.md`;
- `docs/poe2/pob2-feasibility.md`;
- `src/poe2/builds/schema/build.schema.json` and `src/poe2/builds/seeds/README.md`;
- the current pinned seed, data and verification evidence.

### 3.2 Establish facts before designing

Resolve class and ascendancy, skills, support requirements, equipment bases and
modifiers, attributes, life/mana/Spirit, tree nodes and point facts from pinned
data or explicit reviewed evidence. Record the source and patch.

Level alone does not prove availability. Check quest, vendor, drop, trade and SSF
paths separately. Unknown acquisition is labeled `UNKNOWN` with at least one
realistic alternative; it is not asserted as a recommendation.

### 3.3 Design the v3 progression

A guide has exactly three ROOT phases:

1. **Leveling / Campaign**
2. **Maps**
3. **Endgame**

The roots organise navigation; they are not artificial measured checkpoints.

- Each root contains meaningful playable sub-steps. Use at least five sub-steps
  in total excluding roots, normally 8-12 where useful. Do not pad.
- Create sub-steps for meaningful skill or support unlocks, build-enabling
  ascendancy or equipment, core mapping setup, defensive transitions, major
  upgrades and endgame optimization.
- Use patch-supported level or acquisition conditions. Do not imply that a
  trade-dependent item arrives automatically at a level.
- End with a measured level-100 min-max endpoint and distinguish aspirational
  gear from starter requirements. Use the complete legal point budget supported
  by the pinned game data; level 100 is a required endpoint, not a claim that the
  exact setup is globally optimal or that every trial/item is acquired.
- Step ids are authored and stable. Never derive them from a level, trigger,
  skill or item.

Each playable sub-step is a complete character snapshot:

- level and campaign context;
- complete passive tree and ascendancy allocation;
- skills, supports and weapon-set assignment;
- equipment by slot with acquisition assumptions;
- attributes, life, mana and Spirit, including reservation;
- PoB2 configuration and measured damage, life and relevant defences;
- transition rationale and a prioritized **What to work on next** list.
- Give each playable step a concise meaningful milestone label, displayed as
  `Lv <modeled character level> — <milestone>`. Use the exact
  `state.fields.characterLevel` value for this snapshot, not a gem level, area
  level, trial recommendation or estimated future level. A range still displays
  its exact modeled snapshot level.

Keep a measured checkpoint distinct from a player-facing step. A step without
its own measurement may show another step's numbers only when the guide labels
which step they belong to. There are no arbitrary performance cutoffs to clear
before advancing.

The existing schema describes progression states and transitions. Map the
authored states onto the three roots and keep ids stable. If a phase field is not
yet exposed, record the root mapping in the presentation and notes rather than
adding a parallel schema.

### 3.4 Passive tree and ascendancy

The tree is the primary guide feature.

- Show the complete tree for every sub-step and the ordered legal allocation
  delta from the previous one.
- Include refunds and reallocations, keystones, masteries and weapon-set points.
- Explain an unchanged tree explicitly.
- Validate connected intermediate allocations, point budgets, attribute
  requirements and ascendancy points with the pinned tree data.
- Compare useful alternative paths at comparable levels, budgets and
  configurations; consider leveling smoothness and respec cost.
- Use the existing progression and tree tooling. Do not build a second renderer
  or make a new interactive control a prerequisite for guide delivery.

**Ascendancy order is mandatory.** Treat every two-point ascendancy award as one
meaningful upgrade and reach at least one major ascendancy notable with each
award: 2 points -> first major notable, 4 -> second, 6 -> third, 8 -> fourth.
Choose notables from the build's actual requirements and intended playstyle.
Verify branch connectivity, point availability and the resulting allocation
against the pinned tree and existing progression tooling. If the pinned topology
makes the pattern impossible, record the concrete exception and evidence; never
invent an illegal route.

Reflect the order, notables and point totals in the guide, seed, PoB2 codes and
report. Do not add a separate ascendancy validator.

### 3.5 Author the structured seed

Reuse the canonical schema and typed progression model. Prefer authored `scope`,
`acquisitionMode`, checkpoint states and transitions where the seed uses that
model. Keep ids stable. Do not add a parallel schema or validation framework.

Use the existing path fields (`id`, `from`, `to`, `required`, `condition`,
`allowNoRoute`, `actions`, `fallbackIds`) and action fields (`changes`,
`preconditions`, `postconditions`, `evidence`, `availability`, `atomicity`) as
defined by the schema. Use `presentation.steps` for player-facing `goal`, `trial`,
`changes` and `gearPriorities`; present them as a prioritized **What to work on
next** list, not as prerequisites.

Preserve the existing note surfaces and full-journey PoB export. Avoid duplicate
notes or a second notes system.

### 3.6 Measure and validate

Use the existing commands:

```sh
node scripts/poe2/builds/validate.mjs <seed.json>
npm run poe2:builds:build       # compile production outputs
npm run poe2:builds:drafts      # draft-only compilation
npm run builds:verify:poe2      # writes the configured verification reports
npm run builds:check:poe2       # read-only code/report consistency
npm run poe2:builds:patch-facts # only when the pinned patch facts change
```

`verifyPoe2Seeds` accepts alternate seed, input and report directories. Use
scratch copies for an exercise or review, and do not overwrite committed reports
unintentionally. Draft compilation writes only to `.cache/poe2-builds/drafts`.

A measurement run must confirm:

- seed schema validity and stable ids;
- game version and supported class/ascendancy;
- declared weapon sets and every skill's weapon-set assignment;
- skills, supports and gem availability;
- attributes and life/mana/Spirit, including over-reservation;
- passive and ascendancy node ids against the pinned tree;
- ordinary, ascendancy and weapon-set point accounting;
- respec evidence where points move;
- code decode and round trip, input/report hashes and authored/measured state
  agreement;
- absence of unresolved required modifiers.

A schema acceptance, compilation, PoB2 run or code round trip alone does not make
a verified guide.

### 3.7 Bounded comparison

Compare a small set of promising alternatives, not an exhaustive search:

- passive route or ascendancy choice;
- one support or skill link;
- one equipment slot or unique.

Hold level, point budget, gear tier, enemy, configuration and gem assumptions
fixed; change one variable and remeasure. Record the appropriate damage metric,
life, energy shield, relevant defences, Spirit and reservation, cost and
usability. Keep the best result for the advertised playstyle.

Record rejected alternatives, their measured cost and what stopped the search.
Do not claim global optimality.

### 3.8 Write the guide and hand off

Cover identity, assumptions and evidence status; what the player will do; each
sub-step's level, context, skills, equipment and fallback; attributes and
resources; passive, ascendancy and weapon-set changes; every transition in
actionable order; measured results with checkpoint and provenance; and known
evidence gaps.

The Markdown, seed and report must agree. Mark unavailable, unmeasured or
unknown claims explicitly. Hand off once for independent review, fix material
findings, and recheck only the affected evidence.

## 4. Output and lifecycle

- The seed is the source for identity, loadout, progression states, transitions
  and requirements.
- The verification report is the source for measured values and evidence hashes.
- Do not duplicate measurements in prose without naming their report and
  checkpoint. Do not put an unsupported acquisition or gameplay claim in a field
  that makes it appear verified.
- Label absent facts `UNKNOWN` or `not established`, measurements `UNMEASURED`,
  and known invalid states explicitly.
- Keep a candidate draft while a technical check is unresolved, the guide
  contradicts the seed/report, or a required acquisition claim has neither
  evidence nor a disclosed alternative.
- A draft may be review-ready with labeled uncertainty and measured weaknesses.
  Publication and promotion remain explicit owner decisions.
- Do not claim gameplay testing that did not occur.

PoE 2 does not yet publish the five editorial rating fields. Do not invent a
rating or copy the PoE 1 field. When the catalogue exposes ratings, follow
`docs/RATINGS.md`; until then keep editorial judgement in presentation prose and
label it as editorial.

## 5. Boundaries

- Reuse existing schemas, PoE 2 data, progression contracts, validators, scripts
  and guide surfaces. Do not add a skill-document validator, a new scoring or
  certification system, speculative cutoffs or a separate guide/build framework.
- Treat current gaps as named dependencies, not invitations to build parallel
  systems. #67 tracks point-budget, quest/ascendancy award, attribute/resource
  and complete legality evidence; #69 tracks authoritative game-data extraction
  and lifecycle capabilities. Record unknowns and keep affected candidates
  draft-only.
- Do not edit the reviewer's findings to make a candidate look better. Do not
  publish Spark.

## 6. Completion checklist

- [ ] Game 0.5.0 and PoB2 v0.23.1 scope preserved; no PoE 1 data or commands.
- [ ] Three roots with at least five meaningful sub-steps and a measured
  level-100 final min-max setup using the legal point budget.
- [ ] Each sub-step is a complete playable snapshot.
- [ ] Every tree delta is connected, legal, ordered and explicitly unchanged
  where it did not move.
- [ ] Each ascendancy pair reaches a major notable or has a pinned exception.
- [ ] Weapon sets, attributes, life/mana/Spirit and reservation are checked.
- [ ] Unknown acquisition is labeled with an alternative.
- [ ] Bounded alternatives were measured at comparable inputs.
- [ ] The seed validates, compiles and matches the PoB2 report.
- [ ] Unknown, unmeasured and editorial claims are labeled.
- [ ] No draft was promoted and no gameplay testing was invented.
