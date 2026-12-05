# Build Generation v3 owner acceptance evidence (B01–B13)

This records implementation evidence for the owner-supplied acceptance
checklist on #267. It is not a publication approval or a replacement
certification system. Spark remains a draft; no guide is promoted by this
evidence.

## B01 — Playable early progression and legal point budgets

**Status: Pass with acquisition uncertainty explicitly retained.**

- The first measured snapshot is level 9: Spark gem level 3, 8 ordinary points,
  no supports, and no equipment. The level-10 snapshot advances to Spark gem
  level 4, 9 ordinary points, and a plain Lapis Amulet.
- Pinned PoB2 requires character level 6 / 14 Intelligence for Spark level 3
  and character level 10 / 21 Intelligence for level 4. The measured level-10
  character has 25 Intelligence. Both trees are connected and use only earned
  ordinary points.
- Neither snapshot claims a guaranteed Spark gem or Lapis Amulet. Until Spark
  is offered, the player-facing fallback is the equipped weapon's basic attack;
  keep Spark at a lower eligible level if Intelligence is short.
- The level-36 setup separately measures Spark level 10 and its requirements.
- Evidence: `src/poe2/builds/seeds/spark-sorceress-chronomancer-guide-draft.json`,
  `src/poe2/builds/verification-inputs/spark-sorceress-chronomancer-guide-draft.json`,
  `src/poe2/builds/verification/spark-sorceress-chronomancer-guide-draft.json`,
  `scripts/poe2/builds/spark-level-100.test.mjs`.

## B02 — Three-phase progression with meaningful substeps

**Status: Pass for the Spark reference draft.**

- The guide retains the Leveling / Campaign, Maps, and Endgame roots. The
  opening snapshots now cover levels 9 and 10; the draft has ten authored
  checkpoints overall.
  the browser regression checks every authored checkpoint in sequence.
- The steps represent actual skill, trial, mapping, gear-requirement, and
  endgame transitions rather than extra measured ROOT checkpoints.
- Evidence: Spark seed `progression` and `presentation.steps`; `scripts/browser/spark-guide.mjs`.

## B03 — Complete tree snapshots and ordered legal allocation deltas

**Status: Pass for migrated/reference data covered here.**

- Spark verification contains a complete allocation per checkpoint, ordered
  additions/refunds, and exact point accounting. The level-10 regression
  checks the connected tree and nine-point budget.
- Arc and Boneshatter emit checkpoint-bound PoE1 allocations and ordered
  allocation/refund data under the opt-in migration field. The contract and
  examples are documented in `docs/review/window1-allocation-contract.md`.
- The other 22 PoE1 guides remain on their existing allocation behavior until
  migrated; no inferred level-100 band is applied to those legacy seeds.

## B04 — Exact ascendancy, jewel, and checkpoint evidence

**Status: Pass for Arc and Boneshatter; pass for Spark's measured award state.**

- Arc and Boneshatter generated measurements bind ordinary-tree allocations,
  ascendancy node IDs, jewel evidence, and measured checkpoint IDs to their
  PoB configurations.
- Spark's report records 0/2/4/4/8/8 ascendancy points over the relevant
  checkpoints; trial acquisition remains conditional and is not inferred
  from a character level.
- Evidence: `src/generated/builds/arc-elementalist.json`,
  `src/generated/builds/boneshatter-juggernaut.json`, Spark verification JSON,
  and `scripts/builds/pob/verify-build.lua`.

## B05 — Measured configurations and realistic level-100 endpoints

**Status: Pass for the measured checkpoints; acquisition remains scenario-based where stated.**

- Pinned PoB reports Arc level 100 at 685,361 DPS / 7,378 life / 56,629 EHP
  and Boneshatter level 100 at 580,996 DPS / 7,912 life / 46,765 EHP.
- Spark's pinned PoB2 draft ends at level 100 with 99 ordinary points and
  8 Chronomancer points. These are measurements of the authored
  configurations, not proof of global optimality or automatic item/trial
  acquisition.
- Evidence: generated PoE1 build artifacts and
  `src/poe2/builds/verification/spark-sorceress-chronomancer-guide-draft.json`.

## B06 — Correctness and regression validation

**Status: Pass.**

- A regression test prevents legacy level-100 steps from inheriting the new
  `level-100` budget unless a seed opts into allocation-delta migration. This
  addresses the Storm Burst CI oracle failure (`plan swap cannot remove node
  3644`) without weakening tree validation.
- PoE2 verification now supports checkpoint-specific support subsets, allowing
  early Spark snapshots to measure no supports while retaining exact gem and
  compatibility checks.
- Focused Spark verification/compilation tests and the full `npm test` suite
  passed after these changes.
- `npm run build`, `npm run typecheck`, pinned PoB verification, all 25 PoB
  code checks, pinned PoB2 draft verification, and the PoE2 code round-trip
  check passed.
- CI still needs to run on the pushed follow-up commit.

## B07 — Desktop/mobile guide and tree behavior

**Status: Pass.**

- The browser regression covered desktop 1365×900 and mobile 375×812, every
  authored checkpoint including the new level-10 snapshot, tree transitions,
  selected-step synchronization, and viewport behavior.
- Both viewports completed 149 network requests with zero console, page, or
  network errors. Refreshed screenshots are in `docs/review/spark-guide/`.
- Do not expand the catalogue on the basis of this document; owner review of
  the Spark reference remains required.

## B08 — Draft isolation, migration boundary, and publication safety

**Status: Pass.**

- Spark remains draft-only and is excluded from catalogue-eligible output.
- Allocation-delta emission is opt-in. The remaining 22 PoE1 guides are
  deferred; existing stable guide IDs and legacy allocation behavior are
  preserved.
- No publication, merge, or automatic promotion is authorized by this work.
- Evidence: draft compilation output, opt-in seed fields, PR #269 draft state,
  and the repository's existing publication controls.

## B09 — Spark acquisition research and fallback

**Status: Pass with source uncertainty retained.**

- The bounded source check confirms Spark and Flame Wall are Tier 1 Sorceress
  gems in the current PoE2DB listing, and pinned PoB2 records their gem-level
  requirements. Neither source establishes a specific campaign reward/drop
  time for 0.5.0.
- Guidance is conditional on the actual Uncut Skill Gem offer. It does not
  claim an exact reward, unlock quest, or acquisition level; weapon basic attack
  remains the practical early fallback.
- Evidence: `docs/poe2/spark-skill-equipment-progression.md`, pinned
  `.cache/poe2-spike/upstream/src/Data/Skills/act_int.lua`, and Spark seed notes.

## B10 — Spark skills, requirements, and Spirit

**Status: Pass for measured modeled configurations; acquisition remains conditional.**

- From level 36, Spark checkpoints include Flame Wall for projectile support and
  Arctic Armour as a defensive Spirit skill. Flame Wall gem levels are capped
  to the checkpoint's character-level and Intelligence requirements; both
  utility skills progress at gem levels 10/11/13/17/20.
- Arctic Armour reserves 30 of the measured 100 Spirit, leaving 70 unreserved.
  The pinned oracle checks actual gem/equipment character levels and attributes;
  PoB2 draft verification passes every authored checkpoint.
- Supports stay bound to Spark. The early level-9/10 snapshots intentionally
  have no supports. No unsupported or Dexterity-short Ghost Dance is included.

## B11 — Arc and Boneshatter preservation

**Status: Measurements preserved; v3 correctness follow-up required.**

- The existing PoE1 Arc Elementalist and Boneshatter Juggernaut seeds,
  checkpoint evidence, skill presentation, and level-100 endpoints remain
  unchanged. The pinned PoB verification remeasured both as part of the full
  25-build run.
- Level-100 evidence remains Arc: 685,361 DPS / 7,378 life / 56,629 EHP;
  Boneshatter: 580,996 DPS / 7,912 life / 46,765 EHP.
- The generated reports still record enabled-gem attribute shortfalls for Arc
  and Boneshatter. The verifier tolerates these through the legacy
  `gem-attribute-exceptions.yaml` debt list, so “verified” is not evidence that
  those specific snapshots are playable. See the dated re-audit below.

## B12 — Desktop/mobile progression review

**Status: Pass for the local reference draft; owner review remains required.**

- `node scripts/browser/spark-guide.mjs` covered all ten selected steps at
  1365×900 and 375×812, including tree and viewport behavior. Both viewports
  completed 149 requests with zero console, page, or network errors.
- Refreshed screenshots are in `docs/review/spark-guide/`. This is not owner
  acceptance and does not authorize catalogue expansion.

## B13 — Issue handoff and release boundary

**Status: Pass; issue handoff comments are posted, while project states remain unchanged.**

- PR #270 remains a separate Window 1 renderer/topology change. No renderer or
  asset files were changed, and this work does not assume its merge.
- Handoff comments were posted on #67, #69, #74, #229, and #267. Their project
  states remain In Progress; #258 remains Backlog.
- Spark remains draft-only. No guide was published, no PR was merged, and no
  release was created.

## Re-audit on 2026-12-05

- PR #269 head `d9f28bdb4b953ea0280043fbc1f1a2ee98a28232` has successful
  `validate`, `oracle`, `offline`, and `check` CI runs. The separate `pob`
  check was skipped. PR #270 remains open and draft; it has not been merged.
- A fresh local `npm run builds:verify` completed for all 25 builds, but this
  command honors the legacy attribute exception list. Arc's reports still show
  enabled-gem shortfalls at `leveling-12-28`, `leveling-28-38`,
  `leveling-38-68`, `maps-white`, `maps-red`, `endgame-pinnacle`, and
  `endgame-level-100`. Boneshatter's reports still show shortfalls at
  `leveling-12-28`, `leveling-28-38`, `leveling-38-68`, and `maps-white`.
  The affected gem names are listed under those builds in
  `src/builds/config/gem-attribute-exceptions.yaml`.
- Boneshatter `maps-yellow` has no measurement; its authored reason says it
  repeats the white-map setup and defers the six-link measurement to red maps.
  That is not yet a complete measured playable snapshot under the v3 contract.
- A source scan also finds legacy gate terminology and gate-addressed rating
  facts in `src/core/builds`. This audit did not establish that active
  performance/progression gate enforcement and gate-derived scores have been
  fully removed.
- These are unresolved v3 acceptance items, not reasons to fabricate passing
  measurements. Arc/Boneshatter gem requirements, the Boneshatter
  `maps-yellow` snapshot, and the active gate migration need correction and
  their affected evidence must be regenerated before claiming the three-guide
  audit is complete.
- Keep PR #269 draft-only. Do not merge or publish. Do not integrate #270
  without its merge and explicit owner confirmation.
