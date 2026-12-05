/**
 * PoE 2 simulator and behaviour-audit sample clipboard blocks.
 *
 * The first four are owner-captured target-client blocks (Steam/Proton,
 * build 26744644, client 0.5.5h) and remain parser/matcher fixtures rather than
 * proof of in-game visibility. The remaining blocks compose the same evidenced
 * clipboard layouts with exact names and levels already pinned in this
 * repository for PoE 2 0.5.0. They are not captured client blocks and add no
 * claim beyond the offline parser and local candidate matcher.
 */
export type Poe2SimulatorSampleSource =
  | 'owner-target-clipboard'
  | 'pinned-registry-base'
  | 'pinned-build-equipment'
  | 'pinned-waystone-tier';

export interface Poe2SimulatorSampleFixture {
  readonly text: string;
  readonly source: Poe2SimulatorSampleSource;
  readonly evidence: string;
}

export const POE2_SIMULATOR_SAMPLE_FIXTURES = [
  {
    text: `Item Class: Stackable Currency
Rarity: Currency
Orb of Transmutation
--------
Stack Size: 22/40
--------
Upgrades a Normal item to a Magic item with 1 modifier
--------
Right click this item then left click a normal item to apply it.
Shift click to unstack.`,
    source: 'owner-target-clipboard',
    evidence: 'Owner Steam/Proton capture, build 26744644, client 0.5.5h.',
  },
  {
    text: `Item Class: Uncut Skill Gems
Rarity: Currency
Uncut Skill Gem (Level 6)
--------
Creates a Skill Gem or Level an existing gem to level 6
--------
Right Click to engrave a Skill Gem.`,
    source: 'owner-target-clipboard',
    evidence: 'Owner Steam/Proton capture, build 26744644, client 0.5.5h.',
  },
  {
    text: `Item Class: Body Armours
Rarity: Rare
Honour Shroud
Sacramental Robe
--------
Energy Shield: 449 (augmented)
--------
Requires: Level 75, 121 Int
--------
Item Level: 81`,
    source: 'owner-target-clipboard',
    evidence: 'Owner Steam/Proton capture, build 26744644, client 0.5.5h.',
  },
  {
    text: `Item Class: Waystones
Rarity: Normal
Waystone (Tier 1)
--------
Revives Available: 5
--------
Item Level: 80
--------
Can be used in a Map Device, allowing you to enter a Map.`,
    source: 'owner-target-clipboard',
    evidence: 'Owner Steam/Proton capture, build 26744644, client 0.5.5h.',
  },
  {
    text: `Item Class: Stackable Currency
Rarity: Currency
Divine Orb`,
    source: 'pinned-registry-base',
    evidence:
      'docs/poe2/registry-review.json clientLoad-accepted base; src/generated/poe2/economy.json; Stackable Currency layout from the owner capture.',
  },
  {
    text: `Item Class: Stackable Currency
Rarity: Currency
Exalted Orb`,
    source: 'pinned-registry-base',
    evidence:
      'docs/poe2/registry-review.json clientLoad-accepted base; src/generated/poe2/economy.json; Stackable Currency layout from the owner capture.',
  },
  {
    text: `Item Class: Body Armours
Rarity: Rare
Hexer Mantle
Hexer's Robe
--------
Item Level: 42`,
    source: 'pinned-build-equipment',
    evidence:
      "Spark draft bodyArmour entry, campaign item level 42: src/poe2/builds/seeds/spark-sorceress-chronomancer-draft.json. Rare Body Armours layout from the owner capture.",
  },
  {
    text: `Item Class: Body Armours
Rarity: Rare
Vast Mantle
Silk Robe
--------
Item Level: 79`,
    source: 'pinned-build-equipment',
    evidence:
      "Spark draft bodyArmour entry, endgame item level 79: src/poe2/builds/seeds/spark-sorceress-chronomancer-draft.json. Rare Body Armours layout from the owner capture.",
  },
  {
    text: `Item Class: Waystones
Rarity: Normal
Waystone (Tier 15)`,
    source: 'pinned-waystone-tier',
    evidence:
      'docs/poe2/clipboard.md records pinned Waystone tiers 1, 13 and 15; Normal Waystone layout from the owner capture.',
  },
] as const satisfies readonly Poe2SimulatorSampleFixture[];

export const POE2_SIMULATOR_SAMPLES: readonly string[] =
  POE2_SIMULATOR_SAMPLE_FIXTURES.map(({ text }) => text);
