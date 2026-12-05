# Spark Sorceress → Chronomancer

**Draft for PoE 2 0.5.0 · PoB2 v0.23.1. Not a verified or production guide.**

This is a no-trade, level-1-to-endgame draft built around the existing Spark
Sorceress candidate. It now has nine meaningful, reproducible PoB2 scenarios:
level 1, Spark level-10 eligibility, pre-ascendancy and ascendancy milestones,
the level-42 campaign scenario, a campaign-to-maps handoff, the level-75
endgame-glove requirement, the level-90 Spark level-20 endpoint, and an
aspirational level-100 tree extension.

**These are calculator checkpoints, not nine proven playable milestones.**
The first Spark/support gem sources, the player's trial completion, campaign
completion/map unlock timing, and exact item availability are not established
for 0.5.0. The ordinary-point budget is one point per character level after
level 1; each modeled tree stays within that level-based budget. Use only what
the client has actually granted. A checkpoint marked unverified must not be
read as a claim that its full PoB2 tree, gem group, or items can be assembled
at that time.

The shared draft guide renders all nine exact PoB2 snapshots, their tree,
skills, gear, attributes and measured values at the PoE 2 Builds page in a
local development build. The branch does not add the draft to the verified
catalogue.

Player-facing navigation groups the snapshots under **Campaign**, **Maps** and
**Endgame**. Short labels ("Start", "Spark level 10", "Pre-trial tree", "First
trial", "Second trial", "Maps handoff", "Endgame gear", "Level 90", "Level 100
optimization") keep the
internal evidence ids but do not expose them in the reading flow. Each step
carries an authored goal, concise changes, a trial note where a Chronomancer
award set is required, and slot-specific gear priorities. Measurements
remain in the collapsed Measurements report; internal node ids, hashes and the exact
code stay available for verification when diagnostics are explicitly enabled.

## The nine progression checkpoints

| # | Checkpoint | Why this landmark | Status |
|---:|---|---|---|
| 1 | Character creation, level 1 | Starting state; no passive spend or equipment assumed | **Unverified Spark setup** |
| 2 | Level 36, Spark level 10 requirement | Pinned PoB2 records the character-level requirement; all 35 level-based ordinary points are allocated | **Spark/support acquisition and gear availability unknown** |
| 3 | Level 42, before an Ascension Trial award set | Uses all 41 level-based ordinary points and no paid Chronomancer nodes | **Trial completion remains player-specific** |
| 4 | First two-point Chronomancer award set received | Event-driven milestone after a qualifying trial completion | **0.5.0 trial availability/completion unverified** |
| 5 | Second two-point award set received | Adds two more modeled Chronomancer nodes to the same level-42 scenario | **0.5.0 trial availability/completion unverified** |
| 6 | Campaign-to-maps handoff, level-66 scenario | Uses all 65 level-based ordinary points; 66 is not a map-unlock claim | **Campaign completion/map access unknown** |
| 7 | Second trial award set plus level 75 and 94 Intelligence | Uses all 74 level-based ordinary points; pinned Vaal Gloves base requirements | **Exact items unavailable/unverified** |
| 8 | Endgame min-max target, all four trial award sets, level 90 and 157 Intelligence | Uses all 89 level-based ordinary points; pinned Spark level-20 requirements | **Aspirational rares; trial completion and exact acquisition unknown** |
| 9 | Level 100 optimization, all four trial award sets | Uses all 99 level-based ordinary points; adds a measured ten-point route while keeping the level-90 gear and skill setup fixed | **Optional tree comparison; trial completion and exact acquisition unknown** |

### Skills used throughout

- **Main:** Spark. The measured PoB2 scenarios use levels 1, 10 and 20 as
  specified below. GGG documents Uncut Skill Gems as the skill access object,
  but the first Spark reward/drop and checkpoint timing are not established for
  the pinned patch.
- **Supports:** Rapid Casting I and Controlled Destruction are in every
  calculator profile because the verifier requires one stable authored skill
  group. Use each only after the client gives you a compatible Uncut Support
  Gem. The level-1 profile must not be mistaken for proof that these gems are
  available at character creation.
- **Secondary skill:** None is prescribed before the final tree. Pinned tree
  node 42035 (Inevitability) grants Inevitable Agony in the level-90 model; it
  is not socketed or supported, and the guide makes no rotation or gameplay
  claim for it. No campaign utility gem is recommended without version-matched
  acquisition evidence.
- **Spirit/resources:** no Spirit reservation or charm is modeled. The oracle
  reports 100 Spirit unreserved in each profile. This is a calculation input,
  not an instruction to reserve Spirit.

### 1. Character creation — level 1 (`character-level-1`)

- **Main/supports:** Spark level 1 + Rapid Casting I + Controlled Destruction
  exist in the calculator profile only. Start with whichever skill/supports the
  client actually grants; do not assume any of these have been awarded.
- **Tree:** Sorceress start only (no paid ordinary points); the PoB2 identity
  includes the planned Chronomancer class marker but no paid Chronomancer
  passive. This is not an ascendancy selection/reward instruction.
- **Gear:** empty slots; use any currently equippable item you find. No base or
  modifier is required.
- **Requirements/resources:** measured Strength/Dexterity/Intelligence 7/7/15;
  Spark level 1 requirement is 0 Intelligence in pinned PoB2. Life 65, Mana
  regeneration 2.7, mana spend 8.21, Spirit 100. These are modeled outputs.
- **Do:** use an actually available starter skill until Spark and the support
  gems are in your inventory. Do not follow the empty-slot calculator tree as
  proof of a playable level-1 Spark setup.
- **PoB2:** hit DPS 8.05; modeled EHP 56.35.

### 2. Spark level-10 requirement — character level 36 (`spark-level-10-unlock`)

- **Main/supports:** Spark level 10 with Rapid Casting I and Controlled
  Destruction. Pinned PoB2 records level 36 and 65 Intelligence for Spark 10;
  this does not establish when the gem can be levelled or obtained.
- **Tree:** connected 35-point ordinary allocation plus the automatic class
  markers. This uses the level-based budget at character level 36; the pinned
  tree does not prove that Spark or its supports are available.
- **Gear:** the code carries the campaign scenario rares, including a Siphoning
  Wand and low-level bases. Do not farm or wait for these. An ordinary usable
  wand and found armour with useful life, resistance or Intelligence are the
  practical alternative; keep whatever already works.
- **Requirements/resources:** measured attributes 7/7/95; Spark 10 needs 65
  Intelligence. Life/ES 1,031/267; Fire/Cold/Lightning Resistance 75/75/75;
  mana regeneration/spend 50.3/38.1; Spirit 100 unreserved.
- **Do:** if Spark level 10 or either support is not actually available, keep
  your usable lower gem/support setup. Do not treat the item-level-42 rares or
  20-node allocation as a level-36 availability claim.
- **PoB2:** Spark hit DPS 121.285; modeled EHP 2,517.81.

### 3. Campaign tree before paid ascendancy — level 42
(`ordinary-tree-before-ascendancy`)

- **Main/supports:** Spark 10 + both supports in the calculator profile;
  acquisition remains unverified.
- **Tree:** 41 ordinary points, the level-based budget at character level 42;
  no paid Chronomancer nodes. This is the pre-trial baseline for the next two
  distinct trial-award snapshots.
- **Gear:** campaign scenario rares (one Siphoning Wand, Lapis Amulet, rings,
  and Life/resistance armour). These are calculator items, not an expected
  self-found set. Replace with items you already have; prioritise meeting Spark
  Intelligence and practical survival needs.
- **Requirements/resources:** measured attributes 7/7/95; Spark 10 needs 65
  Intelligence. Life/ES 1,107/353; resistances 75/75/75; mana regeneration/
  spend 50.8/28.01; Spirit 100 unreserved.
- **Do:** keep the lower gem level if you cannot meet its requirements. Skip
  any equipment recommendation that is not in your inventory; no trade or
  crafting step is required.
- **PoB2:** Spark hit DPS 121.285; modeled EHP 2,809.22.

### 4. First Chronomancer trial award set — two points
(`chronomancer-first-point`)

- **Main/supports:** same modeled Spark 10 group; supports remain conditional
  on actual acquisition.
- **Tree change:** after the first two-point award set, add **54194 — Cast
  Speed** and the major notable **10987 — Now and Again** to the 41-point
  ordinary tree. Now and Again is the first major ascendancy pickup. The
  committed route table
  lists Sekhemas floor 1 or seven Trial of Chaos rounds; its minimum area-level
  facts do not prove that either route is available/completed in 0.5.0.
- **Gear/alternatives:** retain your usable campaign gear. The code repeats the
  campaign scenario items; there is no ascendancy-specific item requirement.
- **Requirements/resources:** same modeled 7/7/95 attributes, 1,107 Life,
  353 ES, 75% elemental resistances and 100 unreserved Spirit.
- **Do:** remain unascended until an eligible trial is completed and the client
  visibly awards both points. Spend them on Cast Speed and Now and Again; if
  this trial evidence is missing, skip this model state.
- **PoB2:** Spark hit DPS 127.015; modeled EHP 2,809.22. This event snapshot
  differs from checkpoint 3 by two modeled ascendancy allocations, including a
  major notable; it is not evidence of a particular player's trial completion.

### 5. Campaign snapshot — level 42 (`campaign-level-42`)

- **Main/supports:** Spark 10 + Rapid Casting I + Controlled Destruction.
- **Tree change:** after the second two-point award set, add **18678 — Buff
  Expiry Rate** and the major notable **28153 — Phased Form**. Phased Form is
  the second major ascendancy pickup and the main defensive gain in the
  campaign. The committed route table lists Sekhemas floor 2 or four Trial of
  Chaos rounds for this set.
  The level-42 character level is only a calculator scenario, not trial
  availability evidence.
- **Gear:** the same campaign scenario rares as checkpoint 3. Realistic
  fallback: keep found gear and replace one slot at a time; don't chase those
  names, capped affixes or exact rolls.
- **Requirements/resources:** Intelligence 95 vs 65 required; Life/ES
  1,107/353; elemental resistances 75/75/75; mana regeneration/spend 50.8/29.34;
  Spirit 100 unreserved.
- **Do:** only copy the measured tree portions actually unlocked in your game.
  Leave unearned ascendancy nodes unallocated; if the point count differs, use
  the client state, not this modeled snapshot.
- **PoB2:** Spark hit DPS 127.015; modeled EHP 4,006.35; physical maximum hit
  2,086.

### 6. Campaign-to-maps handoff — level-66 scenario
(`campaign-to-maps-level-66`)

- **Main/supports:** keep Spark 10 and the same two supports when obtained.
  No secondary skill is assumed.
- **Tree change:** spend all 65 ordinary points available by the level-based
  rule. The added connected route covers cast speed, mana sustain, energy
  shield, projectile chance and lightning penetration; retain the four modeled
  Chronomancer points (Now and Again and Phased Form) only if both trial award
  sets were actually completed.
- **Gear:** retain campaign gear if it is still usable. Replace items only when
  found and their level/attribute requirements are met. There is no exact
  mapping kit in evidence.
- **Requirements/resources:** modeled 7/7/95 attributes; Spark 10 needs 65.
  Life/ES 1,409/353; elemental resistances 75/75/75; mana regeneration/spend
  63.8/29.34; Spirit 100 unreserved.
- **Do:** finish the campaign and enter maps according to what the client
  actually unlocks. Level 66 is only this checkpoint's PoB2 input; no source
  confirms a campaign completion level or first-map requirement. If the
  transition is not yet available, continue the campaign using the prior
  usable setup.
- **PoB2:** Spark hit DPS 226.1; modeled EHP 4,788.95; physical maximum hit
  2,517. This is a carried-gear scenario, not a mapping-safety claim.

### 7. Endgame base requirement — level 75 and 94 Intelligence
(`endgame-gear-requirements-level-75`)

- **Main/supports:** Spark stays level 10 in this code with both supports; the
  character is below Spark level 20's level-90 requirement.
- **Tree change:** spend all 74 ordinary points available by the level-based
  rule, adding lightning penetration, Overload, attribute support and Energy
  Shield recoup to the level-66 tree. Keep the four-point ascendancy state
  (Now and Again and Phased Form) only after the second two-point trial award
  set.
- **Gear:** scenario uses the level-75 Vaal Gloves base and high-roll rares,
  including a Frigid Wand, Intelligence jewellery and Life/resistance armour.
  These are not realistic guaranteed drops. Use any found item meeting its
  requirements; keeping the prior gear is valid when no replacement is
  available.
- **Requirements/resources:** Vaal Gloves base requires level 75 and 94
  Intelligence in the available export; the modeled character has 172
  Intelligence. Spark 10 needs 65. Life/ES 1,817/474; resistances 75/75/75;
  mana regeneration/spend 96.7/39.99; Spirit 100 unreserved.
- **Do:** change one slot at a time. Preserve enough Intelligence for your
  current Spark level and use actual resistances/survival as your check. Do not
  infer that the level-79 item-level profile or any modifier combination is
  obtainable.
- **PoB2:** Spark hit DPS 313.221; modeled EHP 6,170.30; physical maximum hit
  3,273.

### 8. Endgame min-max target — level 90 (`endgame-level-90`)

- **Main/supports:** Spark 20 + Rapid Casting I + Controlled Destruction.
  The tree grants Inevitable Agony, but it is not a socketed support and no
  gameplay rotation is prescribed.
- **Tree change:** extend the nested allocation without removing nodes: 89
  ordinary points (the level-based budget at level 90) and eight Chronomancer
  points after all four two-point trial award sets. The third award set adds
  Skill Speed/Area of Effect and **Quicksand Hourglass**; the fourth adds Area
  of Effect and **Inevitability**. Each pair reaches a major notable. The
  committed source table lists Sekhemas floor 4 for the final award set. Actual
  completion remains unverified.
- **Gear:** this is an aspirational rare-gear min-max target, not a proven
  best-in-slot claim or starter requirement. The Frigid Wand (+3 spell levels,
  mana regeneration and Intelligence) and rare Life/resistance
  armour/jewellery are measurement assumptions. Use usable found items; do not
  wait for a particular base or roll.
- **Requirements/resources:** Spark 20 requires level 90 and 157 Intelligence;
  this code measures 172. Life/ES 2,027/474; elemental resistances 75/75/75;
  mana regeneration/spend 123.4/93.03; Spirit 100 unreserved.
- **Do:** make the level-20 gem change only after both requirements are met.
  If Intelligence is short, keep the lower Spark level and replace one
  available item at a time.
- **What to work on next:** finish any unearned trial sets; continue the legal
  ordered tree toward the final cast-speed and projectile allocations; keep
  Spark's Intelligence requirement met; improve life, Energy Shield and
  elemental resistances on usable rares; compare mana regeneration against
  actual sustain needs. These are priorities, not prerequisites to keep playing.
- **PoB2:** Spark hit DPS 1,081.29; modeled EHP 6,775.29; physical maximum hit
  3,573.

### 9. Level-100 min-max endpoint (`endgame-level-100`)

- **Main/supports:** retain Spark 20, Rapid Casting I and Controlled
  Destruction from the level-90 scenario. Inevitable Agony remains granted by
  the tree, not socketed.
- **Tree change:** spend the ten additional level-based ordinary points through
  Skill Speed, Flow State, Cast Speed, Elemental Damage, Energy Shield and
  Energy Shield Recharge. The added node IDs are 1543, 4748, 14725, 32545,
  34006, 34058, 34233, 56935, 59376 and 60230; the three Attribute nodes and
  both Skill Speed nodes are included. The complete added allocation is connected in the
  pinned tree and uses 99 ordinary points plus the same eight modeled
  Chronomancer points. This is the required measured level-100 endpoint, not
  proof of global optimality or automatic trial/item acquisition.
- **Gear:** deliberately retain the exact level-90 equipment profile to isolate
  the tree extension. It remains an aspirational rare setup, not a proven
  best-in-slot claim. Use available upgrades only when their requirements are
  met, and remeasure the resulting configuration.
- **Requirements/resources:** Spark 20 requires level 90 and 157 Intelligence;
  this code measures 172. Life/ES 2,153/504; elemental resistances 75/75/75;
  mana regeneration/spend 134.5/102.01; Spirit 100 unreserved; chaos resistance
  0%.
- **Do:** compare the extra allocations with your current tree and respec cost.
  Leave trial nodes unallocated until those points are actually awarded, and
  replace the modeled gear only with usable items you have obtained.
- **What to work on next:** preserve Spark's Intelligence requirement; keep
  elemental resistances capped; improve chaos resistance and life/ES on real
  gear; compare mana sustain after each equipment or support change. The
  level-100 tree is one measured candidate, not an exhaustive optimization.
- **PoB2:** Spark hit DPS 1,223.16; modeled EHP 7,224.72; physical maximum hit
  3,796.

All measurements above are exact pinned PoB2 outputs for the attached code and
configuration. They are not gameplay results, thresholds, or proof that
checkpoint gear, quest rewards or points are obtainable. No pinnacle-boss
configuration was measured.

## Evidence limits and unknowns

| Topic | What this draft can support | What remains unknown |
|---|---|---|
| Gem use | Pinned PoB2 resolves Spark and both supports and supplies their modeled requirements. GGG documents uncut gems as the skill/support access object. | No version-appropriate source establishes the first campaign quest/vendor/drop source for Spark, Rapid Casting I or Controlled Destruction. |
| Passive tree | All nine exact allocations pass the bounded pinned-tree topology/progression check. Ordinary allocations are exactly level minus one: 0/35/41/41/41/65/74/89/99. The level-100 tree extends the prior allocation without removing nodes. | The ordinary budget is source-backed; actual Chronomancer trial completion remains player-specific. The committed #254 route table records four two-point reward sets and their trial routes, but does not prove 0.5.0 availability or a character's completion. |
| Gear | The pinned PoB2 code resolves the supplied bases/modifiers and measures the exact items. The #69 audit records base requirements and exported modifier tiers. | RePoE's available export is 0.5.5.10, not the 0.5.0 pin, and neither it nor PoB proves actual campaign/endgame drops, crafting access or checkpoint availability. |
| Respecs | The authored level-42 nodes are a subset of the level-90 nodes; this transition removes none. | NPC availability and respec price are not needed for this route, but remain unknown if the player deviates. |
| Progression coverage | Nine exact calculator checkpoints and eight authored transitions now render through the shared draft page. | The level-1 Spark/support setup, the campaign-to-maps unlock and all unverified availability claims still need patch-0.5.0 evidence; full gameplay continuity is not established. |
| Gameplay and ratings | No gameplay-quality or editorial rating claim is made. | Human playthrough and editorial rating evidence are absent; no rating is inferred from PoB2. |

### Sources

- [GGG PoE 2 Build Planner file format](https://www.pathofexile.com/developer/docs/game#buildplanner) — uncut skill/support gem access.
- [Pinned PoB2 v0.23.1 skill data](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/Data/Skills) — gem resolution and modeled character-level/attribute requirements.
- [Pinned PoB2 tree data](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/TreeData/0_5/tree.lua) — Chronomancer node names and granted skills.
- [PoB2 0.5.0 quest reward data](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/Data/QuestRewards.lua) — its recorded quest-point rows are weapon-set rewards; it does not provide the required ordinary-point or ascendancy-trial schedule. #67 documents the limits.
- [`scripts/poe2/tree/points.mjs`](../../../scripts/poe2/tree/points.mjs) — committed #254 source-backed ordinary point rule and trial reward-route table. The ordinary budget is one point per character level after level 1; the route table's trial facts do not establish player completion or patch-specific availability.
- [Spark on PoE2DB](https://poe2db.tw/us/Spark), [Rapid Casting I](https://poe2db.tw/us/Rapid_Casting_I), [Trial of the Sekhemas](https://poe2db.tw/us/Trial_of_the_Sekhemas) — pages were reachable during research, but are not an immutable 0.5.0 snapshot. They are not used to assert 0.5.0 campaign availability or trial awards.
- [`spark-skill-equipment-progression.md`](../spark-skill-equipment-progression.md) and [`passive-tree-validation.md`](../passive-tree-validation.md) — source audit, #254 point rules and remaining evidence limits.

## Reproduction

The machine-readable seed, checkpoint input codes and exact oracle report are:

- [`spark-sorceress-chronomancer-guide-draft.json`](../../../src/poe2/builds/seeds/spark-sorceress-chronomancer-guide-draft.json)
- [`spark-sorceress-chronomancer-guide-draft.json` inputs](../../../src/poe2/builds/verification-inputs/spark-sorceress-chronomancer-guide-draft.json)
- [`spark-sorceress-chronomancer-guide-draft.json` report](../../../src/poe2/builds/verification/spark-sorceress-chronomancer-guide-draft.json)

Run the draft verifier with the repository's pinned PoB2 runtime:

```sh
scripts/spikes/pob2/run-docker.sh node scripts/poe2/builds/verify.mjs --drafts
```

The report remains `draft`. This command does not validate campaign availability,
make a gameplay claim, or promote the guide.
