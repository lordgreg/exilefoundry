# Spark Sorceress skill and equipment progression

Status: **uncalibrated, draft-only experiment**. The reproducible inputs and
modeled metrics are in
[`src/poe2/builds/experiments/spark-sorceress-skill-equipment-progression.json`](../../src/poe2/builds/experiments/spark-sorceress-skill-equipment-progression.json).

This is a standalone experiment for issue #70 workstream B: campaign/endgame
gem/support and equipment progression options for a Spark Sorceress,
independently of the passive tree. It proves only what pinned PoB2 data and
PoB2 can establish (resolved gem/requirements, item mod parsing, modeled
metrics) and explicitly marks item availability unknown where the source lacks
it.

## Game and measurement pin

- Game: Path of Exile 2 **0.5.0**
- Oracle: Path of Building 2 **v0.23.1**, commit
  `7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`
- Patch hash: `846e6b9bd3176da6864c0abf5e74259cb6108f194b388ba52fa361e246c35aa7`
- All measurements are prior pinned PoB2 oracle runs committed on
  `feat/poe2-spark-point-legality-67`; no new oracle call was made for this
  experiment.

## What is established

Spark is a supported PoB2 gem at both checkpoints, with the same support group
(Rapid Casting I + Controlled Destruction). The enabled supports resolve and
the Intelligence attribute requirement is met at each checkpoint.

| Checkpoint | Gem level | Intelligence requirement | Measured Intelligence | Hit DPS | Mana cost | Mana unreserved | Life |
|---|---:|---:|---:|---:|---:|---:|---:|
| Campaign (level 42 scenario) | 10 | 65 | 65 | 59.8 | 21 | 344 | 582 |
| Endgame (level 90 scenario) | 20 | 157 | 165 | 354.33 | 75 | 756 | 1187 |

Equipment options modeled per checkpoint:

**Campaign (Siphoning Wand)**
- `weaponSet1MainHand`: Siphoning Wand — `+1 to Level of all Spell Skills`
- `amulet`: Lapis Amulet — `+50 Intelligence`

**Endgame (Frigid Wand + Intelligence rings)**
- `weaponSet1MainHand`: Frigid Wand — `+3 to Level of all Spell Skills`, `45% increased Mana Regeneration Rate`
- `amulet`: Lapis Amulet — `+50 Intelligence`
- `ring1`: Sapphire Ring — `+40 Intelligence`
- `ring2`: Ruby Ring — `+40 Intelligence`

Modeled metrics are per-checkpoint PoB2 calculator results. `manaUnreserved`
depends on the assumed equipment and reservation setup at each checkpoint; it is
a modeled value, not an item availability or acquisition claim.

Item mod parsing: parser diagnostics were not retained from the prior
measurement and parsing was not independently re-verified (no PoB2 call was
made; the PoB2 slot is owned by the coordinator). The listed wand and
Intelligence modifiers are pinned-data-supported scenario assumptions only,
not a parsing claim.

## What is NOT established (explicitly unknown)

- **Quest availability:** no per-act quest-reward gem or item source data is in scope.
- **Vendor availability:** no vendor inventory data is established.
- **Drop availability:** no drop-source or area data is established.
- **Market availability:** no poe.ninja or trade data is established; the poe.ninja builds API is closed to third parties.
- **Attainable roll values:** the specific affix rolls above are scenario assumptions for measurement only.
- **Passive tree:** no tree allocation, point-budget, or respec claim is made; tree legality is tracked separately under #67.
- **Live-client behavior / gameplay quality:** PoB2 calculator results are not live-client observations.

These availability statements apply to Siphoning Wand, Frigid Wand, Lapis
Amulet, Sapphire Ring, Ruby Ring, and Spark at level 10 and level 20.

## Spark guide source audit (2026-12-04)

This audit records the smallest useful source-backed subset for the two
existing Spark checkpoints. “Confirmed” below means present in the cited
source; it does not upgrade the draft or prove that a player can acquire the
thing in a particular campaign area. It refers to the current
[`spark-sorceress-chronomancer-draft` lifecycle seed](../../src/poe2/builds/seeds/spark-sorceress-chronomancer-draft.json)
and its level-42/level-90 checkpoints. The earlier metrics in this document
remain a separate historical experiment; no new PoB2 measurement was run for
this source audit.

### Confirmed facts

| Fact | Source and conclusion | Boundary |
|---|---|---|
| Skill/support access object | GGG's [PoE 2 Build Planner file format](https://www.pathofexile.com/developer/docs/game#buildplanner) says build skills are accessible from an **Uncut Skill Gem and/or Uncut Spirit Gem**, and support skills from an **Uncut Support Gem and/or Uncut Spirit Gem**. The official page does not state a game-patch version. | Confirms documented access-item types only. It does not show that Spark or either authored support is awarded, sold, or drops by any campaign checkpoint; exact acquisition timing remains unknown. |
| Spark level requirements | Pinned PoB2 v0.23.1 `src/Data/Skills/act_int.lua` records Spark level 10 at character level 36 and level 20 at character level 90 ([pinned source](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/Data/Skills/act_int.lua#L19893-L19928)). Thus the authored level-42 and level-90 checkpoints meet those modeled level gates. | PoB2 game-data evidence, not an acquisition or live-client observation. The separate Intelligence requirements are the existing pinned oracle facts in the seed/report. |
| Support level requirements | The same pinned PoB2 source records Rapid Casting I and Controlled Destruction as level-1 supports with `levelRequirement = 0` ([Rapid Casting I](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/Data/Skills/sup_int.lua#L7534-L7563), [Controlled Destruction](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/Data/Skills/sup_int.lua#L2178-L2190)). | This is the support level gate, not evidence that the campaign has granted either support gem by a given checkpoint. |
| 0.5.0 campaign changes and passive refund | GGG's [0.5.0 Return of the Ancients announcement and patch notes](https://www.pathofexile.com/forum/view-thread/3932540) say some campaign areas were shortened/reordered, the Tribal Medicine quest reward was improved, and a free passive-tree refund was granted to characters from the Early Access launch. | The announcement does not enumerate the updated Tribal Medicine reward or ordinary-point rewards. The refund is expressly for existing characters during the update; it does not establish a repeatable respec system, a new character's point budget, or any of the Spark checkpoints. |
| Campaign side-quest point rewards represented in PoB2 | Pinned PoB2 [`src/Data/QuestRewards.lua`](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/Data/QuestRewards.lua) records +2 **Weapon Set Passive Skill Points** for Crowbell (Hunting Grounds), Una's Lute (Ogham Farmlands), Kabala (Keth), The Final Letter (Deshar), Mighty Silverfist (Jungle Ruins), Blood Sacrifice (Aggorat), Blind Beast (Isle of Kin), Hinekora (Trial of the Ancestors), Oswin (Wolvenhold), Clearing the Way (Khari Bazaar), Abominable Yeti (Howling Caves), and Siege of Oriath (Kingsmarch). The pinned [point model](../../src/poe2/builds/experiments/pob2-point-model.json) classifies these as weapon-set points and totals 24 across all 12 rows. | These are PoB2-maintained quest facts, not an official GGG reward table or proof the quest/reward is available/completed in the 0.5.0 client. The Spark seed assigns no weapon-set nodes, so it does not spend them. |
| Equipment base requirements | Pinned RePoE PoE 2 `base_items.json` (commit `4eb0262760c83dde068921479bfa689bb9d576cd`, export `0.5.5.10`) lists the exact bases and base requirements below. ([Siphoning Wand](https://github.com/repoe-fork/poe2/blob/4eb0262760c83dde068921479bfa689bb9d576cd/data/base_items.json), [Frigid Wand](https://github.com/repoe-fork/poe2/blob/4eb0262760c83dde068921479bfa689bb9d576cd/data/base_items.json), other rows in the same pinned file.) | `drop_level` and `release_state` are source metadata; neither proves a base drops in a campaign area or is purchasable. Character level/attribute requirements are not acquisition evidence. |
| Relevant modifier tiers | Pinned PoB2 `src/Data/ModItem.lua` records modifier classes and roll ranges; pinned RePoE `mods_by_base.json` records per-base modifier pools and item-level tier thresholds. The candidate's model item levels 42/79 meet the exported thresholds for its chosen rolls: campaign +50 Life (24), +80 Life (38), +24% resistance (36–38), +20 Intelligence (33), +30–38% mana regeneration (29), and +1 spell level (5); endgame +140–195 Life (60–75), +35% resistance (60), +33 Intelligence (74), +45–55% mana regeneration (42–55), and +3 spell levels (55). Sources: [PoB2 ModItem.lua](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/Data/ModItem.lua) and [RePoE mods_by_base.json](https://github.com/repoe-fork/poe2/blob/4eb0262760c83dde068921479bfa689bb9d576cd/data/mods_by_base.json). | This establishes that the pinned exports contain compatible base/modifier pools and tiers for the authored scenario. It does not prove a drop, crafting-material availability, market availability, or obtaining the combination at a checkpoint. |
| Respec need for this route | Comparing the authored node arrays in the Spark seed, every level-42 allocated node remains allocated at level 90 (zero removed nodes). | This specific route therefore does not call for a passive refund to move between these two authored allocations. It does not establish respec NPC availability/cost for a changed route. |

#### Spark equipment base requirements from the pinned RePoE export

“Base level” below is the exported character-level requirement; `drop_level` is
the export's base metadata. They are intentionally not described as an
acquisition location.

| Checkpoint / base | `drop_level` | Character level requirement | Intelligence requirement |
|---|---:|---:|---:|
| Campaign — Siphoning Wand | 11 | 11 | 23 |
| Campaign — Hexer's Robe | 11 | 11 | 21 |
| Campaign — Wicker Tiara | 10 | 10 | 17 |
| Campaign — Intricate Gloves | 33 | 33 | 42 |
| Campaign — Silk Slippers | 27 | 27 | 38 |
| Campaign — Lapis Amulet | 8 | none listed | none |
| Campaign — Sapphire Ring | 12 | none listed | none |
| Campaign — Ruby Ring | 8 | none listed | none |
| Campaign — Linen Belt | 1 | none listed | none |
| Endgame — Frigid Wand | 45 | 45 | 80 |
| Endgame — Silk Robe | 22 | 22 | 37 |
| Endgame — Vaal Gloves | 75 | 75 | 94 |

All listed bases meet the modeled character-level/Intelligence values at the
seed's level-42/Intelligence-95 and level-90/Intelligence-172 checkpoints.
This only checks requirements against the exported base rows.

### Facts still unavailable for this first guide

| Requested fact | What was checked | Result |
|---|---|---|
| Quest/vendor/drop source and first available checkpoint for Spark, Rapid Casting I and Controlled Destruction | GGG Build Planner schema; pinned PoB2 gem/skill records; pinned RePoE `skill_gems.json`. RePoE rows contain identifiers, `crafting_level`, tags and `release_state`, but no campaign quest/vendor reward mapping. | The uncut-gem acquisition object and level gates are confirmed; act/quest/vendor availability is **unknown**. Do not infer it from `release_state` or `crafting_level`. |
| Ordinary passive-point rules and the legal budget at levels 42 and 90 | The pinned PoB2 point model accounts for an `ordinaryBase` of 99 and modeled level-minus-one allocations of 41/89; neither is a GGG rule source. The 0.5.0 announcement does not enumerate ordinary point gains/rewards, and GGG's [data-export policy](https://www.pathofexile.com/developer/docs/data) says it does not publish general in-game data outside supported APIs, except passive trees. | The base level-up rule, quest reward schedule, and legal available-point total at either checkpoint remain **unconfirmed**. The 41/89 values remain modeled/authored counts, not proven budgets. Do not mark either checkpoint legal from PoB2 alone. |
| Ordinary passive quest rewards and character completion | PoB2's pinned `QuestRewards.lua` lists the 12 +2 weapon-set-point rewards above. GGG's 0.5.0 notes say only that the Act 4 Tribal Medicine reward was improved; the official [0.5.0b notes](https://www.pathofexile.com/forum/view-thread/3935437) later mention a bug with the updated reward but do not name it. | No exact 0.5.0 ordinary-point quest schedule, per-quest completion record, or point count for the level-42/90 character was found. Do not reinterpret weapon-set points as ordinary points or infer reward completion from level. |
| Which ascendancy trials, entry requirements/timing, and awards grant the 4/8 modeled Chronomancer points | The 0.5.0 announcement includes Chronomancer passive changes and a Sekhemas Honour change, but does not state campaign ascendancy trial entry conditions, trial sequence, award timing, or points per completion. PoB2 measures selected nodes but its report marks `ascendancyTrialAwards: unknown`. | Trial prerequisites, required item/area/character level, exact point awards, and the player's completion remain **unknown**. Do not state that either 4 or 8 points is attainable at these checkpoints. |
| Base/mod acquisition at level-42 and level-90 progression checkpoints | Pinned base and modifier tables were checked as above. GGG's [0.5.0 announcement](https://www.pathofexile.com/forum/view-thread/3932540) describes the Runes of Aldur Runeforging unlocks and league crafting, but does not identify a source for the authored rare bases or their exact affix combinations. The exported `drop_level`, item-level thresholds and spawn-pool metadata are not area/drop observations. | The profile's exact bases and rolls are valid as **scenario inputs**, but their campaign/endgame acquisition and checkpoint availability remain **unknown**. In the Runes of Aldur league, use an armour actually found and the Act 1 Runeforging unlock only as an optional defense upgrade; do not treat it as proof of the modeled rares or attributes. |
| Repeatable respec NPC/feature availability, requirements, and cost | The 0.5.0 announcement confirms only a free tree refund for characters that existed from Early Access launch. The two authored Spark allocations retain all level-42 nodes at level 90, so the authored transition removes no nodes. | The legacy-character refund is not evidence for a new character or repeatable respec. Respec NPC/access conditions and costs remain **unknown** if another route requires refunds; this exact tree transition needs none. |

### Sources checked and version boundary

- **GGG official:** checked the exact [0.5.0 Return of the Ancients announcement
  and patch notes](https://www.pathofexile.com/forum/view-thread/3932540),
  [0.5.0b patch notes](https://www.pathofexile.com/forum/view-thread/3935437),
  the [Build Planner file format](https://www.pathofexile.com/developer/docs/game#buildplanner),
  and [data-export policy](https://www.pathofexile.com/developer/docs/data).
  The 0.5.0 notes cover campaign area changes, the unspecified Tribal Medicine
  reward improvement, a legacy-character passive refund, and Chronomancer node
  changes; they do not supply the missing ordinary-point schedule, trial
  requirements/awards, or Spark/support/equipment acquisition tables. The 0.5.0b
  notes are explicitly a later patch, not a substitute for 0.5.0 facts.
- **Pinned local data:** PoB2 v0.23.1 commit
  `7d6f530cbdab20389ff8bc6ba97a37ac27f74e41`; RePoE export 0.5.5.10 commit
  `4eb0262760c83dde068921479bfa689bb9d576cd`. The PoB2 point-model source
  evidence pins `src/Data/QuestRewards.lua` at SHA-256
  `66429f8ef76747aecf0a449dc898fc749a499f066711b08a4e5cd7a6690b35af`.
- **PoE 2 Wiki:** direct article, raw-page, and API reads were attempted for
  [Spark](https://www.poe2wiki.net/wiki/Spark),
  [Rapid Casting I](https://www.poe2wiki.net/wiki/Rapid_Casting_I),
  [Controlled Destruction](https://www.poe2wiki.net/wiki/Controlled_Destruction),
  [campaign quests](https://www.poe2wiki.net/wiki/Campaign_quest),
  [passive skill points](https://www.poe2wiki.net/wiki/Passive_skill_point),
  [Trial of the Sekhemas](https://www.poe2wiki.net/wiki/Trial_of_the_Sekhemas),
  [Trial of Chaos](https://www.poe2wiki.net/wiki/Trial_of_Chaos),
  [Siphoning Wand](https://www.poe2wiki.net/wiki/Siphoning_Wand),
  [Frigid Wand](https://www.poe2wiki.net/wiki/Frigid_Wand),
  [modifiers](https://www.poe2wiki.net/wiki/Modifiers), [respec](https://www.poe2wiki.net/wiki/Respec),
  and [gold](https://www.poe2wiki.net/wiki/Gold). The article, raw-page, and
  API requests returned the site's Anubis JavaScript anti-bot interstitial
  rather than article content; no claim below is sourced from those pages. No
  anti-bot workaround or scraper was used.

The repo contract remains pinned to game version **0.5.0**. The official 0.5.0
announcement was inspected directly, but it does not contain the missing
checkpoint reward/acquisition schedules; later official 0.5.0b and 0.5.5h
notes were not treated as 0.5.0 evidence. The available RePoE export is
**0.5.5.10**, and the oracle is **PoB2 v0.23.1**. Equivalence among those data
versions and game 0.5.0 is not established. They support pinned-source and
modeled-requirement statements only, not the missing campaign facts.
Changing that target requires explicit patch approval under the repository
policy. Until then, the Spark candidate remains draft-only.

## Boundary

This experiment does not calibrate gates, set ratings, promote a build, or
make any publication claim. It is draft-only and does not satisfy production
verification eligibility. No GitHub status, PR, or publication was produced
for it.

## Reproduction

The experiment JSON is pure data and requires no runtime. To re-run the
underlying PoB2 measurements the pinned PoB2 checkout, LuaJIT, and `lua-utf8`
runtime would be needed (the Docker/PoB2 slot is owned by the coordinator and
was not used here).

## Reconciliation after merged #254 and #255

The dated source-audit tables above are retained as historical evidence. The
ordinary-point conclusion is superseded by merged PR #254: the committed
`scripts/poe2/tree/points.mjs` records the source-backed rule of one ordinary
point per character level after level 1, with no ordinary quest-point bonus.
The Spark guide now allocates exactly 0/35/41/41/41/65/74/89 ordinary points at
levels 1/36/42/42/42/66/75/90. These allocations pass the existing point
assessment and remain separate from PoB2's minimum-level estimate.

The same #254 source table records four Chronomancer trial reward sets worth
two points each and their Sekhemas/Chaos trial routes. The guide now places its
2-, 4- and 8-point snapshots after the corresponding award sets. This does not
prove that a route is available in game version 0.5.0 or that a character
completed it; the snapshots remain conditional.

Merged PR #255 makes the shared guide inventory display item rarity and exact
requirements only when the decoded PoB2 item text supplies them. The Spark
inputs remain unchanged in this respect: no requirement strings were invented
for their modeled items. The #69 RePoE base-requirement audit remains an export
fact, not a 0.5.0 drop/acquisition claim.

## Bounded Spark acquisition and skill check (2026-12-05)

This update is limited to the Spark reference draft on #269. It does not replace
the historical source audit above or establish live-client availability.

- Current PoE2DB pages list Spark and Flame Wall as Tier 1 Sorceress gems.
  These pages are live references, not immutable 0.5.0 snapshots.
- Pinned PoB2 v0.23.1 confirms Spark level 3 requires character level 6 and
  14 Intelligence; level 4 requires character level 10 and 21 Intelligence;
  level 10 requires character level 36 and 65 Intelligence. The measured
  level-9 snapshot has 15 Intelligence. At level 10, the modeled plain Lapis
  Amulet brings Intelligence to 25.
- From level 36, the measured setup includes Flame Wall as a separate active
  projectile utility and Arctic Armour as a separate defensive skill. Flame
  Wall and Arctic Armour progress at gem levels 10/11/13/17/20, bounded by the
  checkpoint's character-level and Intelligence requirements. Arctic Armour
  reserves 30 of the modeled 100 Spirit, leaving 70 unreserved. Pinned PoB2
  verification checks each enabled gem's character level and attributes;
  unavailable gem acquisition remains conditional.
- Exact 0.5.0 Uncut Skill Gem reward, vendor, drop, or first-access timing for
  Spark, Flame Wall, or Arctic Armour remains unknown. Until Spark is actually
  offered, use the equipped weapon's basic attack; do not infer availability
  from gem tier, `crafting_level`, or character-level eligibility.

Sources: [Spark](https://poe2db.tw/us/Spark),
[Flame Wall](https://poe2db.tw/us/Flame_Wall), pinned PoB2
[`act_int.lua`](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/Data/Skills/act_int.lua),
and exact checkpoint evidence in
`src/poe2/builds/verification/spark-sorceress-chronomancer-guide-draft.json`.
