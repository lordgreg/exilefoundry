# PoE 2 preset and family evidence

Before family-selector captures are hosted DEV at baseline
`1c3153786a8e74d3cd40570abcbd3a6f1c10fae5`; after captures use the local
candidate at the tested revision. Both selector captures use the same initial
state. The after-controls captures use Wand & Focus / Maps / Strict, Rarity
theme. Viewports are 1365×900 and 375×812.

## Measured coverage and bounded changes

- PoE 1 Caster / Endgame / Strict: 116 rules across 83 bases.
- PoE 2 Wand & Focus: 14 rules across 4 reviewed bases at each phase and
  strictness. Those controls change visual emphasis, not filtering; Gold and
  unlisted items remain visible.
- The PoE 2 exact-probe registry remains limited to 13 accepted classes and
  4 bases. No broader family or rule expansion is supported by the existing
  reviewed evidence. Do not infer functional parity from rule counts.
- Existing offline matcher coverage exercises 7 selection profiles × 9
  phase/strictness combinations, including currency, Gold, Waystones and an
  unlisted item. No generated rules or PoE 1 output changed.
- Combined `AreaLevel` + `StackSize` Gold behavior remains unverified in a live
  client and is not enabled. PoE 2 remains a development candidate.
