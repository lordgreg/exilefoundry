# Spark Sorceress tree and gear comparison

Status: **uncalibrated, draft-only**. The baseline, validated tree-only and
combined campaign/endgame measurements are recorded in
[`spark-sorceress-validated-comparison-measurements.json`](../../src/poe2/builds/experiments/spark-sorceress-validated-comparison-measurements.json).
The older
[`spark-sorceress-passive-optimization.json`](../../src/poe2/builds/experiments/spark-sorceress-passive-optimization.json)
and its separate measurements remain historical; their point totals are
annotated as superseded and are not used in this comparison.
The separate `spark-sorceress-combined-measurements.json` is retained as a
preliminary diagnostic of the old XML inputs: only its PoB2-returned
Chronomancer node IDs seeded validation. None of its metric values are used
below; the six final baseline/tree-only/combined states were freshly measured
again from exact accepted node lists.

## Why the earlier 38/84 totals were wrong

The old artifact mixed raw node-array sizes and an authored point-count convention:

- It claimed 38 campaign nodes and 84 endgame nodes for every candidate, but
  its XML builder actually submitted 29/31/31 campaign IDs and 48/46/48
  endgame IDs for Stormweaver/Chronomancer/Disciple.
- PoB2 silently discarded unallocatable requested nodes. For example, campaign
  Chronomancer dropped regular nodes `2732` and `3823`; other candidates also
  had ascendancy nodes discarded. The old all-candidate requested arrays must
  not be reported as allocated trees.
- PoB2's returned Chronomancer arrays are 29 campaign and 46 endgame IDs,
  including class/ascendancy starts. They are **not** 29/46 points.

The pinned `PassiveSpec:CountAllocNodes` excludes class starts, ascendancy
starts and free allocations. Its `used` return includes weapon-set allocations;
ascendancy counts are separate, and global ordinary spend can be derived by
subtracting the two weapon-set counts. The selected validated Chronomancer
allocation measures:

| Checkpoint | Ordinary allocations / level-minus-one convention (not a budget) | Ascendancy allocations / modeled cap | Returned IDs |
|---|---:|---:|---:|
| Campaign, level 42 | 23 / 41 (difference: 18) | 4 / 8 | 29 |
| Endgame, level 90 | 36 / 89 (difference: 53) | 8 / 8 | 46 |

The 41/89 figures use the authored level-minus-one convention; they are not
outputs of PoB2's `EstimatePlayerProgress` and do not establish the live
ordinary-point pool. Differences are comparisons with the authored convention,
not available headroom. Pinned quest rewards are weapon-set points; this candidate
assigns none. PoB2's minimum-level estimate is recorded separately and is not a
game-rule legality check. Ascendancy point capacity is eight, but trial
completion by a checkpoint is not established here.

The exact allocations used for the fresh tree-only and combined measurements
are the IDs returned by PoB2 for Chronomancer. They pass the pinned tree
connectivity validator and progression validator; campaign is a subset of
endgame, so the authored path requires no removals. The measurement harness
rejects any subsequent oracle result whose allocated IDs differ from those
inputs.

## Direct comparison

Baseline and tree-only use identical scenario equipment: campaign Siphoning
Wand (+1 spell level) and Lapis Amulet (+50 Intelligence); endgame Frigid Wand
(+3 spell levels), Lapis Amulet and two +40 Intelligence rings. Combined uses
the exact same allocation and items, adding only the B experiment's 45%
increased Mana Regeneration Rate on the endgame wand. All six states were
freshly measured under the same pinned runtime.

| Checkpoint | Variant | Hit DPS | Life | ES | EHP | Physical max hit | Mana regen | Mana spend/sec |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Campaign | Baseline | 93.17 | 582 | 26 | 437.13 | 608 | 20.1 | 36.3 |
| Campaign | Tree-only | 100.87 | 582 | 26 | 437.13 | 608 | 20.1 | 39.3 |
| Campaign | Combined | 100.87 | 582 | 26 | 437.13 | 608 | 20.1 | 39.3 |
| Endgame | Baseline | 491.49 | 1208 | 26 | 910.98 | 1234 | 59.1 | 100.05 |
| Endgame | Tree-only | 530.19 | 1208 | 26 | 910.98 | 1234 | 59.1 | 107.93 |
| Endgame | Combined | 530.19 | 1208 | 26 | 910.98 | 1234 | 73.0 | 107.93 |

All three variants have the same measured checkpoint resistances and
attributes: campaign fire/cold/lightning `-50`, chaos `0`, Str/Dex/Int
`7/7/85`; endgame fire/cold/lightning `-47`, chaos `0`, Str/Dex/Int
`7/7/165`. Spirit and unreserved Spirit are both `100` at both checkpoints.
PoB2 resolves Spark and both supports, and its attribute checks pass. The
machine-readable report retains the per-variant gem requirements, equipment,
all metrics, point counts, allocations, code/input hashes, and diagnostics.
Pinned base requirements also pass: Siphoning Wand requires level 11 and 23
Intelligence; Frigid Wand requires level 45 and 80 Intelligence; Lapis Amulet
requires level 8; Sapphire Ring level 12; Ruby Ring level 8. Measured
Intelligence is 85 campaign and 165 endgame. Spark's measured Intelligence
requirements are 65 and 157 respectively.

This comparison supersedes the earlier candidate totals only. It does not
establish item availability, attainable rolls, lab/trial completion,
live-client tree legality, gameplay quality, calibrated gates or ratings.
No production build was changed or promoted.

## Reproduction

```bash
scripts/spikes/pob2/run-docker.sh node scripts/poe2/builds/measure-spark-comparison.mjs
node --test scripts/poe2/builds/spark-validated-comparison.test.mjs
```

The script writes to a separate comparison file and does not overwrite the
historical tree-only measurements.
