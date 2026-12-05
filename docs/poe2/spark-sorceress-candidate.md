# Spark Sorceress draft candidate

This is the preferred modeled candidate prepared for the existing PoE 2 build
verification lifecycle. It is separate from the historical tree, gear, and
controlled-comparison experiments. It is **uncalibrated, draft-only, and not
eligible for signing or publication**.

The lifecycle seed is
[`spark-sorceress-chronomancer-draft.json`](../../src/poe2/builds/seeds/spark-sorceress-chronomancer-draft.json).
It binds the two checkpoint codes, complete passive allocations, selected
Chronomancer nodes, enabled gem names, equipment requirement names and the
checkpoint-specific equipment profiles below.

## Correction status

A pinned-source audit found material scenario-data defects in the original
candidate. The seed and verification inputs now use the corrected inputs below.
The pre-correction lifecycle seed, verification inputs and report were
overwritten by the correction; only their baseline hashes and metrics are
retained in the evidence sidecar. The historical experiment files and candidate
copies are preserved as historical evidence, subject to PR #230
terminology-only metadata relabeling, and their values are **not** verified
evidence for the corrected candidate.

- **Inevitable Agony is not a support.** Pinned `src/TreeData/0_5/tree.lua`
  node `42035` (`Inevitability`, Chronomancer) grants
  `Grants Skill: Inevitable Agony`; `src/Data/Skills/other.lua` marks
  `InevitableAgonyPlayer` as `fromTree = true`; `src/Data/Gems.lua` marks
  `Metadata/Items/Gems/SkillGemInevitableAgony` as `grants_active_skill`.
  The corrected seed removes it from Spark's supports. Pinned PoB2 still reports
  it as an enabled granted skill because node `42035` is allocated at endgame.
- **Satin Gloves has no pinned 0.5.0 base entry.** The original item was
  unresolved, so its explicit life/resistance modifiers were not applied to the
  old measurement. The corrected campaign base is `Intricate Gloves` (pinned
  level 33, 42 Intelligence, 27 base Energy Shield); the corrected endgame base
  is `Vaal Gloves` (pinned level 75, 94 Intelligence, 51 base Energy Shield).
  The resolved glove bases add Energy Shield the old unresolved item did not
  provide.
- **The original endgame Intelligence rolls exceeded pinned affix caps.**
  `Intelligence8` (suffix, level 74) caps explicit Intelligence at `+31-33` on
  rings, amulets and wands. The original `+50` amulet and `+40` rings are
  replaced with `+33` on the amulet and `+33` on each ring.
- **Capped rolls alone fail Spark's level-20 requirement.** Spark requires 157
  Intelligence. The capped amulet and rings measure 139 Intelligence without a
  wand Intelligence suffix, or 154 with the Lapis Amulet implicit. The corrected
  rare endgame wand adds a legal third suffix, `+33 Intelligence`
  (`Intelligence8`, item level 79), and measures 172. Adding that suffix is a
  modeled design correction, not an acquisition claim. If the design change is
  rejected, the candidate fails closed on Spark's 157 Intelligence requirement.
- **Requirement identity was re-audited.** The corrected pinned oracle output
  includes `Ash Tread, Silk Slippers` at both checkpoints; the historical
  comparison's `equipmentRequirements` omitted the boot. The evidence sidecar
  records the full actual gem and equipment requirement arrays, and the seed
  expectations are tested against that independent fixture, including negative
  mismatch cases.
- **The original wands were invalid magic items.** Both the spell-level and
  Mana Regeneration modifiers are suffixes, while magic permits one suffix. The
  corrected campaign and endgame wands are rare items; the campaign wand has two
  suffixes and the endgame wand has three.
- **Acquisition is still unknown.** Pinned `src/Data/QuestRewards.lua` contains
  quest stat rewards only and no gem or item acquisition rows. Quest, vendor,
  drop and trade availability remain unestablished; no acquisition or
  feasibility claim is made.

The detailed audit, pinned file hashes, corrected profile hash, recorded oracle
gem/equipment requirement fixtures and fail-closed counterfactuals are in
[`spark-sorceress-corrected-candidate-evidence.json`](../../src/poe2/builds/experiments/spark-sorceress-corrected-candidate-evidence.json).

## Preferred setup

- **Class / ascendancy:** Sorceress / Chronomancer.
- **Tree:** the optimized connected campaign allocation is a subset of the
  endgame allocation. It contains 41 ordinary allocations at level 42 and 89 at
  level 90; these are authored allocations, not evidence that those point totals
  are available or legal at those levels. The Chronomancer comparison adds four
  modeled ascendancy points in campaign and eight in endgame.
- **Ascendancy route:** campaign nodes `1579, 18678, 43128, 54194`; endgame
  extends this to `1579, 10731, 18678, 27990, 42035, 43128, 50219, 54194`.
- **Skill:** Spark with Rapid Casting I and Controlled Destruction. Inevitable
  Agony is granted by Chronomancer node `42035`, not socketed as a support.
- **Equipment:** checkpoint-specific rare Siphoning Wand / Frigid Wand, Lapis
  Amulet, Sapphire and Ruby Rings, life/resistance body armour, helmet, gloves,
  boots and belt. Exact modeled modifiers, rarities, item levels and pinned
  affix-cap provenance are recorded in the evidence JSON.

Campaign enables Spark level 10 with Rapid Casting I and Controlled
Destruction. Endgame enables Spark level 20 with those supports plus the
tree-granted Inevitable Agony. The seed records this distinction instead of
implying every support is active at both checkpoints.

## Pinned PoB2 results (corrected draft)

| Checkpoint | Ordinary / ascendancy points | Hit DPS | EHP | Physical max hit | Mana regen / spend | Elemental resistances |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Campaign, level 42 | 41 ordinary · 4 modeled ascendancy | 112.66 | 2,786.03 | 1,437 | 42.4 / 30.0 | 75% each |
| Endgame, level 90 | 89 ordinary · 8 modeled ascendancy | 1,081.29 | 4,613.75 | 2,501 | 123.4 / 93.03 | 75% each |

These are modeled calculations using PoE 2 0.5.0 and PoB2 v0.23.1 commit
`7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`; they are not gameplay results.

### Before/after correction

The “before” column records the superseded draft lifecycle measurements and
original code point counts; the “corrected” column records the pinned
remeasurement. The original seed/input/report were overwritten, so historical
values and hashes are preserved in the evidence sidecar rather than represented
as current lifecycle files.

| Checkpoint | Measure | Before (superseded draft) | Corrected draft | Change |
| --- | --- | ---: | ---: | ---: |
| Campaign, level 42 | Spark hit DPS | 112.66 | 112.66 | unchanged |
|  | Life / Energy Shield | 1,023 / 273 | 1,107 / 330 | +84 / +57 |
|  | Modeled EHP / physical max hit | 2,513.78 / 1,296 | 2,786.03 / 1,437 | +272.25 / +141 |
|  | Mana regen / spend rate | 42.4 / 30.00 | 42.4 / 30.00 | unchanged |
|  | Ordinary used / global; ascendancy; weapon sets | 41 / 41; 4; 0 / 0 | 41 / 41; 4; 0 / 0 | unchanged |
| Endgame, level 90 | Spark hit DPS | 1,081.2857 | 1,081.2857 | unchanged |
|  | Life / Energy Shield | 1,880 / 353 | 2,027 / 474 | +147 / +121 |
|  | Modeled EHP / physical max hit | 4,147.20 / 2,233 | 4,613.75 / 2,501 | +466.55 / +268 |
|  | Mana regen / spend rate | 122.9 / 93.0282 | 123.4 / 93.0282 | +0.5 / unchanged |
|  | Ordinary used / global; ascendancy; weapon sets | 89 / 89; 8; 0 / 0 | 89 / 89; 8; 0 / 0 | unchanged |

The survivability changes are primarily from replacing unresolved `Satin
Gloves`: the corrected glove bases resolve and their explicit modifiers now
apply, and they contribute base Energy Shield. The endgame `+0.5` mana
regeneration change follows the corrected equipment profile; DPS and mana spend
are unchanged. The passive allocation counts are PoB2 model counts for these
codes, not proof that the levels, quest awards or ascendancy trials are
game-legal.

The pre-correction values (campaign EHP 2,513.78 and endgame EHP 4,147.20)
remain historical. They are not retitled as verified evidence and are not
interchangeable with the corrected draft. The old Satin-based Stormweaver
comparison remains historical.

## Corrected route comparison (separate draft experiment)

[`spark-sorceress-corrected-ascendancy-comparison.json`](../../src/poe2/builds/experiments/spark-sorceress-corrected-ascendancy-comparison.json)
compares Chronomancer with Stormweaver using the corrected candidate's same
checkpoint-specific gear, the same Spark / Rapid Casting I / Controlled
Destruction setup and the same ordinary allocation. Only the ascendancy class
identity, start node and selected route nodes differ. The corrected lifecycle
seed, verification inputs/report and historical artifacts are not modified.

The method and source search are bounded: the route node sets are the
previously approved internal comparison sets, with no exhaustive ascendancy,
passive-tree or gear search. Both checkpoints are measured with pinned PoB2
v0.23.1 / game 0.5.0. The artifact records exact codes, code/input hashes, gem
and equipment requirement arrays, allocations, metrics, errors/unsupported
mechanics and route-granted skill outcomes.

Measured trade-offs:

| Checkpoint | Route | Hit DPS | Life / ES | EHP | Mana regen / spend | Cast speed |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Campaign, level 42 | Chronomancer | 112.66 | 1,107 / 330 | 2,786.03 | 42.4 / 30.0 | 1.871 |
| Campaign, level 42 | Stormweaver | 104.06 | 1,107 / 330 | 2,786.03 | 44.1 / 27.71 | 1.729 |
| Endgame, level 90 | Chronomancer | 1,081.29 | 2,027 / 474 | 4,613.75 | 123.4 / 93.03 | 2.071 |
| Endgame, level 90 | Stormweaver | 1,006.71 | 2,027 / 474 | 4,613.75 | 126.9 / 86.61 | 1.929 |

Chronomancer has higher Spark hit DPS at both checkpoints; Stormweaver has
slightly higher mana regeneration and lower estimated mana spend but lower cast
speed. Stormweaver DPS is 8.60 lower in campaign (−7.63%) and 74.57 lower in
endgame (−6.90%). EHP, life, Energy Shield, resistances and attributes are
identical because the gear and ordinary allocation are held fixed. These are
modeled deltas, not a global or gameplay ranking.

Chronomancer's endgame route grants **Sands of Time** (node `10731`; pinned
PoB2 does not report it as an enabled gem) and **Inevitable Agony** (node
`42035`; oracle-reported granted skill). It is not socketed as a support. The
owner-approved Stormweaver route grants no route active skill; `Elemental Storm`
(Tempest Caller, node `12882`) is not allocated. Recorded hit DPS is Spark hit
DPS, so the comparison is not a pure ascendancy-stat comparison.

The old Satin-based comparison remains historical. Its measurement identity is
pinned, but PR #230 may relabel terminology-only metadata; it is not reused as
corrected evidence. No route is declared a global optimum.

This correction addresses essential PoE 2 correctness tracked by #67 and keeps
the Spark candidate as a local draft fixture for the first-guide work in #74.

## Evidence and limits

- [`spark-sorceress-optimized-strong-candidate.json`](../../src/poe2/builds/experiments/spark-sorceress-optimized-strong-candidate.json)
  preserves the non-ascendancy optimized candidate and fresh source baseline.
- [`spark-sorceress-ascendancy-comparison.json`](../../src/poe2/builds/experiments/spark-sorceress-ascendancy-comparison.json)
  preserves the Chronomancer and Stormweaver comparisons, PoB2 codes, and
  measurement hashes.
- [`spark-sorceress-strong-equipment-candidate.json`](../../src/poe2/builds/experiments/spark-sorceress-strong-equipment-candidate.json)
  records the historical checkpoint-specific equipment profiles and provenance.
- [`spark-sorceress-corrected-candidate-evidence.json`](../../src/poe2/builds/experiments/spark-sorceress-corrected-candidate-evidence.json)
  records the correction audit, pinned data hashes, corrected profile hash,
  exact checkpoint measurements and the fail-closed attribute counterfactuals.
- [`spark-sorceress-corrected-ascendancy-comparison.json`](../../src/poe2/builds/experiments/spark-sorceress-corrected-ascendancy-comparison.json)
  records the separate corrected Chronomancer-vs-Stormweaver route comparison:
  same gear, base skills and ordinary allocation, with only the ascendancy
  identity/start/route nodes swapped. It is an uncalibrated draft experiment,
  not an ascendancy ranking or global optimum.

Pinned PoB2 data resolves the bases, modifiers and gem requirements only. It
does not establish quest, vendor, drop or trade availability, attainable rolls,
trial completion, live-client legality or gameplay quality. Attribute and item
requirements are checked against measured character attributes; that does not
prove acquisition. Base implicits are not modeled: the corrected profile uses
explicit modifiers only, consistent with the original candidate, so it
understates the Lapis Amulet's real Intelligence implicit and does not claim an
implicit-free item. Rare-item prefix and suffix counts are bounded by the
pinned parser (three each); a live-client minimum-prefix rule is not
established by the pin.

## Lifecycle boundary

- `npm run poe2:builds:drafts` compiles the authored seed with empty verification
  checkpoints and an empty catalogue index. The artifact remains unverified.
- `npm run builds:verify:poe2 -- --drafts` performs pinned PoB2 code, identity,
  allocation, gem-name and equipment-requirement checks without evaluating
  gates. Its report is marked `draft`, with checkpoints not passed and no gate
  checks; the compiler cannot promote that report.
- The production verifier still requires authored gates. No thresholds are
  calibrated for this candidate, so production verification, signing and
  publication remain blocked. Review evidence and five editorial ratings are
  also absent.
- `BuildGuide` can render the compiled draft directly for local review. The
  production guide route selects only entries in the verified catalogue index;
  this candidate is deliberately absent from that index.
- Pin-based verification requires the separately installed PoB2 source and
  Lua-UTF8 runtime. The draft-only command must be run in that environment;
  code shape validation and draft compilation are not substitutes.

PoB2's ability to model four/eight ascendancy points does not establish trial
availability or completion at these checkpoints. Item availability, legality,
attainable rolls, acquisition, and actual gameplay performance also remain
unverified. Gem and modeled equipment level/attribute requirements are checked
against the measured character attributes; this does not prove item acquisition.
