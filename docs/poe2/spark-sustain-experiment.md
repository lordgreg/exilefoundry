# Spark Sorceress mana-sustain experiment

Status: **uncalibrated, draft-only experiment**. The reproducible inputs,
exported PoB2 codes, measurement hashes, and complete before/after metrics are
in
[`spark-sorceress-ring-sustain-experiment.json`](../../src/poe2/builds/experiments/spark-sorceress-ring-sustain-experiment.json).

## Result

Measurements use PoB2 v0.23.1 at commit
`7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`, scoped to PoE 2 0.5.0. Before
and after comparisons use the same checkpoint tree topology. The saved
candidate tree contained non-Sorceress ascendancy nodes and foreign class-start
nodes; those allocations were removed from the experimental inputs before
measurement. The corrected allocations pass the bounded
`validateProgression` topology check.

| Checkpoint | Life | EHP | Physical max hit | Spark hit DPS | Fire/Cold/Lightning resists | Mana regen | Modeled spend |
|---|---:|---:|---:|---:|---|---:|---:|
| Campaign baseline | 918 | 2,092.21 | 1,087 | 93.17 | 75/75/75 | 24.7 | 36.3 |
| Campaign, two 30% rings | 918 | 2,092.21 | 1,087 | 93.17 | 75/75/75 | 34.0 | 36.3 |
| Campaign, two 35% rings | 918 | 2,092.21 | 1,087 | 93.17 | 75/75/75 | 35.5 | 36.3 |
| Campaign ring/amulet scenario | 1,023 | 2,304.00 | 1,192 | 93.17 | 75/75/75 | 43.3 | 36.3 |
| Endgame baseline | 1,880 | 3,986.88 | 2,074 | 491.49 | 75/75/75 | 87.0 | 100.05 |
| Endgame ring scenario | 1,880 | 3,986.88 | 2,074 | 491.49 | 75/75/75 | 121.2 | 100.05 |

The campaign scenario assumes a level-42 amulet with +20 Intelligence and 30%
increased Mana Regeneration Rate, plus level-42 rare Ruby/Sapphire rings with
+50 maximum Life, +20 Intelligence, and 38% increased Mana Regeneration Rate
each. The endgame scenario assumes level-79 rare Ruby/Sapphire rings with +40
Intelligence and 55% increased Mana Regeneration Rate each. The endgame rings
change neither measured damage nor defenses; the campaign equipment scenario
raises measured Life, EHP, and physical max hit without reducing measured hit
DPS or capped elemental resistances.

The 30% and 35% campaign ring-only probes are retained as tuning evidence; both
remain below the modeled spend estimate. The selected campaign scenario adds
life and Intelligence to the rings and regeneration on the amulet, improving
measured survivability and clearing the estimate without reducing measured
damage or resistances.

`manaSpendRate` is a modeled mana-cost-times-cast-speed estimate, not observed
gameplay uptime or proof of in-game sustain. These measurements do not show
quest/vendor availability, drop likelihood, market availability, client
behavior, or gameplay quality. Item acquisition and external gameplay
validation remain unresolved; neither prevents recording these bounded
calculator comparisons.

## Validation and publication boundary

The corrected tree was checked with the existing progression helper against
the pinned PoB tree. The 41/89 values below use the authored level-minus-one
convention; they are not outputs of PoB2 v0.23.1's `EstimatePlayerProgress` and
do not establish the live ordinary-point pool. That pinned minimum-level
estimate is recorded separately in the verification report. It subtracts all
cumulative weapon-set quest points even when none are spent, so it is not a
game-rule legality check. `CountAllocNodes`'s `used` count includes weapon-set
allocations; the report derives global ordinary spend separately. Its returned
node-ID counts below remain conservative upper bounds rather than point counts.

| Checkpoint | Measured level | Authored level-minus-one value (not a budget) | Raw allocated-node count (upper bound) | Difference from convention |
|---|---:|---:|---:|---:|
| Campaign | 42 | 41 | 24 | 17 |
| Endgame | 90 | 89 | 37 | 52 |

The level values are read from the exact decoded PoB2 checkpoint codes during
the Docker-based check, not inferred from checkpoint names. Counts are raw
allocated node IDs, deliberately used as a conservative upper bound rather than
claimed `CountAllocNodes` counts; therefore the difference is only a lower bound
relative to the authored convention, not game-available headroom.
Both weapon-set assignment lists are empty. Offline tests independently compute
campaign/endgame set inclusion and verify the empty assignments. Campaign
allocations are a subset of endgame allocations, so the authored route removes
no nodes. This does not establish in-game respec requirements, quest completion,
or point legality. The broader #67 acceptance criteria remain open.

The archived report's `status: "pass"` records an oracle result. Its empty
`gateChecks`, missing authored production gates, absent human review, and
empty editorial ratings do not satisfy publication eligibility. The
production compiler therefore keeps this candidate draft-only. This experiment
does not calibrate gates, set ratings, promote a build, or relax any production
publication restriction.

## Reproduction

With the pinned PoB2 checkout and LuaJIT/lua-utf8 runtime available:

```sh
POB2_SOURCE=/path/to/clean/pinned-poe2-checkout \
POB2_LUA_UTF8_DIR=/path/to/lua/5.1 \
npm run poe2:builds:spark-experiment:check
```

The checker re-imports each committed before/after code, compares its
measurements, diagnostics, gem requirements, node allocations, and hashes with
the recorded evidence, reruns the bounded progression check, compares raw-node
counts with the authored convention, and confirms the authored route requires
no node removals. It does not establish in-game respec requirements or
live-client point legality.
