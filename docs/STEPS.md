# Steps: three roots and sub-steps

Reference for the step model (D32–D37, [PLAN-BUILDS.md](../PLAN-BUILDS.md) §9.3).

**Status:** PR 5 of 5, shipped in 0.79.0. All 21 seeds declare `steps`;
`leveling` survives only as the pre-migration shape the schema still accepts.
An unmigrated seed's six checkpoints are projected onto Leveling, Maps and
Endgame (`stepView`), so the navigation never changed while the data moved.

Measured steps carry the band they inherit (`bandFor`): a level-38 step is
measured on the level-28 budget rather than an invented one, which under-points
rather than over-points. A step that needs its real level budget says so with
`points` (see [Points](#points)); Boneshatter's 28-38 step does, so its tree is
not a copy of the level-28 one. Calibration keeps one observation per band per
build, so a second step in the same band does not grow the report.

## What the page shows

- **Step picker** — root first: Leveling, Maps and Endgame; picking a root shows
  its sub-steps. Every playable label starts with the exact modeled snapshot
  level (for example `Lv 28 — Sunder`), followed by its milestone. A leveling
  step may cover a range, but the displayed level is the snapshot level.
- **Until you reach level X** — the section under Gems. It prints the step's
  `watch` line for a migrated seed, or the derived leveling plan for one that
  still has brackets. One section, one job.
- **Numbers on an editorial step** — the nearest measured step at or before it,
  labelled in the gate report (`this step is not measured · showing Lv 13–28`),
  so a reader is never shown a number that belongs to a different step silently.
- **Unknown step ids** — an id that no longer exists falls back to the first
  measured step rather than a blank page. There are no alias tables.

## Why

The six checkpoint ids did nine jobs: guide step, URL `step=`, gate key, tree
checkpoint, calibration observation key, step-plan key,
catalogue strip and filter mapping. `leveling.brackets` and `leveling.swaps`
described the same journey two more times, in different vocabularies.

The visible result was gaps. A bracket said "until 28" and listed Boneshatter, a
gem a level-13 character cannot hold; the switch that actually mattered landed
on a boundary and had nowhere to be written, so it became prose under "Leveling
this step". Meanwhile level 69–79 had no plan of its own because one checkpoint
was level 68 and the next was 80.

`steps` makes the journey one thing: three roots, each an ordered list of
sub-steps, each with a level and a reason it starts.

## Shape

```yaml
steps:
  leveling:
    default: { budget: early, gemQuality: 0, gemLevelCap: 20 }
    sub:
      - id: leveling-1-12
        level: 12
        main: Cleave
        gems:
          - slot: Body Armour
            gems: [Cleave, Added Fire Damage, Faster Attacks]
        flasks: [...]
        watch: "Cleave carries acts 1-2; keep a mana flask, buy no rare axe yet."
        measure: true

      - id: leveling-12-28
        level: 28
        main: Sunder
        trigger: { from: 12, skill: Sunder }
        watch: "Sunder hits harder than Cleave. Stay here until 28."
        measure: true

      - id: leveling-28-38
        level: 38
        main: Sunder
        trigger: { from: 28 }
        watch: "Stay on Sunder until Brutality; Boneshatter starts in the next step."
        measure: true

      - id: leveling-38-68
        level: 68
        main: Boneshatter
        trigger: { from: 38, skill: Boneshatter }
        watch: "Brutality replaces Added Fire Damage; Pulverise is the fifth link at 68."
        measure: true

  maps:
    default: { budget: ssf-start }
    sub:
      - id: maps-white
        level: 80
        main: Boneshatter
        trigger: { from: 68 }
        watch: "5-link clears white maps; start the 6-link."
        measure: true
      - id: maps-red
        level: 90
        main: Boneshatter
        trigger: { from: 80, budget: ssf-week1 }
        measure: true

  endgame:
    sub:
      - id: endgame-pinnacle
        level: 96
        main: Boneshatter
        trigger: { from: 90 }
        measure: true
```

### `level` and `from`

`level` is the exact character level the step is **read and measured at**. It is
the number shown first in the player-facing step label. The step covers up to
the next sub-step's level minus one. `from` is computed by the compiler: the
previous step's level plus one, or 1 for the first leveling step. Gaps are
therefore impossible, and there is no `until`.

### Triggers

| Kind | Meaning | Validated against |
|---|---|---|
| `skill` | the main skill takes over | `gem-levels.json`: usable at `level` |
| `support` | a support swap changes the link | same |
| `link` | the step assumes a socket count | 3–6 |
| `jewel` | a passive-tree jewel is added | the tree view's label (PR 2) |
| `slot` | a gear slot swap changes the build | `ItemSlot` |
| `budget` | a gear budget band starts | `gear/budgets.yaml` |

`from` is required on every trigger and must equal the previous step's level. A
trigger may name **no** kind: that is a level boundary, where the guide has
something to say and nothing else changed.

Only the first leveling step has no trigger — it opens the character.

### Measurement

- `measure: true` gives the step a PoB checkpoint and a gate report.
- Anything else needs `reason`, and the page renders the step without numbers.
- R2 therefore reads "a gate report for every measured sub-step", not "for
  every step".

### Points

A measured step takes `points` from the checkpoint band at or below its level
(`src/builds/config/checkpoints.yaml`, D30). That keeps two steps inside one
band from claiming different budgets, but a step well inside a band would draw
the same tree as the step before it. A step that must show its own points sets
`points` explicitly, reviewed like the band table:

```yaml
- id: leveling-28-38
  level: 38
  points: 42   # 37 level points + quest points by act 5
  measure: true
```

The gate thresholds still come from the band (`until-28` here), so the
override moves the tree, not the floor. Re-run `builds:verify -- --build=<id>`
and republish that build's paste: the tree changes the PoB code.

### Advice

- `watch` is authored inline: what changes *here*. Optional — a step that only
  continues the same setup says nothing, and the step plan carries the gear
  advice. Numbers only through `{{steps.<id>.metrics.*}}`, and only on a
  measured step.
- `lookFor` and `crafting` stay in `src/builds/config/step-plans.yaml`, keyed by
  checkpoint band (`until-12`, `until-28`, `until-68`, `maps-early`,
  `maps-red`, `pinnacle`), so eight minion builds do not repeat themselves. A
  profile may also key a plan by step id; the step-id key wins when two steps
  share a band and need different advice.

## Route: which direction first

A step rarely adds one connected path. Measured on the committed checkpoints,
every one of the 137 step-to-step transitions grows two to twelve separate limbs
off the tree the reader already has, and the median step grows six. Telling the
reader *which way first* is therefore part of the step, not a flourish.

The page says it twice, from the same data:

- **numbers on the tree** — one badge on the first node of each direction, on the
  entry (the node that touches what you already have), never on the payoff;
- **a list under the tree** — rank, notable, direction, points to reach it, and
  the size of the limb. Hover isolates a limb on the map; click pins it. The rows
  are one joined list with no gap, so the pointer never crosses a band where
  nothing is selected.

It is hidden when there is no choice to make: the step that opens the character
(no `previous`), a step whose tree did not change, and a step with fewer than two
directions that reach a notable. Loose points that reach nothing are not a
direction; they are named in one muted line instead of being given a rank.

### Where the order comes from

`src/core/builds/tree-route.ts` derives it at compile time, called from
`scripts/builds/compile-builds.mjs`, and the result is committed inside the build
JSON as `tree.route`, keyed by gate id — the page draws a *gate's* tree, so the
route has to describe the same points, repair included.

The rule, in order:

1. a limb that reaches a **keystone** comes first — it changes the character,
   not a number;
2. then the seed's `tree.targets`, in the order the seed lists them (the same
   patterns the planner weights with `notableTargetPriorities`);
3. then the fewest points to the notable;
4. then the smallest limb;
5. limbs that reach nothing last, unranked.

The order is derived rather than authored because every build gets it today
without 140 hand-written routes. The cost is that it is a reading of the
planner's intent, not a statement of it: where a seed genuinely wants a different
order, the honest fix is to change the seed's `targets` (which also moves the
planner) or to add an authored override then — not to hand-edit generated JSON.

A geometry whose `version` does not match the pipeline's `treeVersion` drops the
route instead of describing a tree the page is not drawing.

### What keeps it honest

`src/core/builds/tree-route.test.ts` pins the rule on a synthetic tree and then
checks the committed data: every point a step adds belongs to exactly one limb,
ranks are 1..n with no holes and only on limbs that reach a notable, `points`
equals the node count, and `cost <= points`.

## Rules the compiler enforces

`src/core/builds/steps.ts`, `resolveSteps`:

1. each declared root has at least one sub-step;
2. ids are unique build-wide; levels ascend inside a root and across roots;
3. only the first leveling step may omit a trigger;
4. `trigger.from` equals the previous step's level;
5. a trigger names at most one kind;
6. `main` and every listed gem are usable at `level`;
7. an unmeasured step has a `reason`; a `budget` names a real budget.

## Cost

Measured on this repo: one build's measured steps take **14.5 s** through the
real PoB oracle, and CI drives the same scripts against the pinned PoB, so a
local run and a CI run agree. `builds:verify` over 21 builds is therefore a
~5-minute job with a 45-minute ceiling; three times the measured steps still
fits. Calibration samples one measured step per root band per build (D37), so it
does not grow with the step count.

## Migrating a seed (PR 4, done)

The mechanical mapping used for the catalogue:

| Old bracket | Step read at |
|---|---|
| `until: 12` | `leveling-1-12` (12) |
| `until: 28` | `leveling-12-28` (28) |
| `until: 68` | `leveling-38-68` (68) |
| `bracketFor(80)` | `maps-white` (80) |
| `bracketFor(90)` | `maps-red` (90) |
| `bracketFor(96)` | `endgame-pinnacle` (96) |

The step keeps the bracket's gem groups and flasks, so the gate measures what it
measured before; only the id and the band lookup are new. A swap's
own `note` becomes the `watch` line of the step whose level covers it: the
migration invents no prose.

Boneshatter is the reference build and the one place the split is authored
rather than mechanical. Its `until-28` bracket listed Boneshatter to a level-13
reader, and the switch that mattered lived in `swaps`. It is now
`leveling-1-12` (Cleave), `leveling-12-28` (Sunder, measured at 28),
`leveling-28-38` (Sunder, four links, CWDT and the curse at 38) and
`leveling-38-68` (Boneshatter from 39, Brutality and the fifth link at 68).
The 28-38 step is its own measurement, which is what makes the playtest's "the
switch is a pain" a number instead of a feeling.
Brutality is already usable at 38; the 39 swap is the guide's step boundary, not
a gem-level restriction. The two Sunder steps get their own step-plan keys so
neither inherits the other's advice.
