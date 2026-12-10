/**
 * PoE 2 simulator and behaviour-audit sample clipboard blocks.
 *
 * The first four are owner-captured target-client blocks (Steam/Proton,
 * build 26744644, client 0.5.5h) and remain parser/matcher fixtures rather than
 * proof of in-game visibility. The remaining blocks compose the same evidenced
 * clipboard layouts with names and levels already pinned in this repository for
 * PoE 2 0.5.5: client-load-accepted currency bases, economy currency names,
 * uncut gem levels, pinned build bases, load-accepted class headers and the
 * owner-captured Waystone tiers. They are not captured client blocks and add no
 * claim beyond the offline parser and local candidate matcher.
 */
export type Poe2SimulatorSampleSource =
  | 'owner-target-clipboard'
  | 'pinned-registry-base'
  | 'pinned-economy-currency'
  | 'pinned-gem-material'
  | 'pinned-build-equipment'
  | 'pinned-layout-variant'
  | 'pinned-class-layout'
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
      'src/core/data/poe2-registry-review.json clientLoad-accepted base; src/generated/poe2/economy.json; Stackable Currency layout from the owner capture.',
  },
  {
    text: `Item Class: Stackable Currency
Rarity: Currency
Exalted Orb`,
    source: 'pinned-registry-base',
    evidence:
      'src/core/data/poe2-registry-review.json clientLoad-accepted base; src/generated/poe2/economy.json; Stackable Currency layout from the owner capture.',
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
      "Rare Body Armours layout from the owner capture; no current build seed is bound.",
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
      "Rare Body Armours layout from the owner capture; no current build seed is bound.",
  },
  {
    text: `Item Class: Waystones
Rarity: Normal
Waystone (Tier 15)`,
    source: 'pinned-waystone-tier',
    evidence:
      'The owner capture records pinned Waystone tiers 1, 13 and 15; Normal Waystone layout from the owner capture.',
  },
  // Economy currency names. These are pinned poe.ninja names, not client-load
  // probes, so the source stays separate from the accepted registry bases.
  {
    text: `Item Class: Stackable Currency
Rarity: Currency
Chaos Orb
--------
Stack Size: 7/20`,
    source: 'pinned-economy-currency',
    evidence:
      'src/generated/poe2/economy.json currency tier; Stackable Currency header layout from the owner capture. Name is not a client-load probe.',
  },
  {
    text: `Item Class: Stackable Currency
Rarity: Currency
Regal Orb
--------
Stack Size: 4/20`,
    source: 'pinned-economy-currency',
    evidence:
      'src/generated/poe2/economy.json currency tier; Stackable Currency header layout from the owner capture. Name is not a client-load probe.',
  },
  {
    text: `Item Class: Stackable Currency
Rarity: Currency
Orb of Alchemy
--------
Stack Size: 12/20`,
    source: 'pinned-economy-currency',
    evidence:
      'src/generated/poe2/economy.json currency tier; Stackable Currency header layout from the owner capture. Name is not a client-load probe.',
  },
  {
    text: `Item Class: Stackable Currency
Rarity: Currency
Orb of Annulment
--------
Stack Size: 2/20`,
    source: 'pinned-economy-currency',
    evidence:
      'src/generated/poe2/economy.json currency tier; Stackable Currency header layout from the owner capture. Name is not a client-load probe.',
  },
  {
    text: `Item Class: Stackable Currency
Rarity: Currency
Orb of Chance
--------
Stack Size: 9/20`,
    source: 'pinned-economy-currency',
    evidence:
      'src/generated/poe2/economy.json currency tier; Stackable Currency header layout from the owner capture. Name is not a client-load probe.',
  },
  {
    text: `Item Class: Stackable Currency
Rarity: Currency
Vaal Orb
--------
Stack Size: 3/20`,
    source: 'pinned-economy-currency',
    evidence:
      'src/generated/poe2/economy.json currency tier; Stackable Currency header layout from the owner capture. Name is not a client-load probe.',
  },
  {
    text: `Item Class: Stackable Currency
Rarity: Currency
Mirror of Kalandra
--------
Stack Size: 1/10`,
    source: 'pinned-economy-currency',
    evidence:
      'src/generated/poe2/economy.json currency tier; Stackable Currency header layout from the owner capture. Name is not a client-load probe.',
  },
  {
    text: `Item Class: Stackable Currency
Rarity: Currency
Greater Exalted Orb
--------
Stack Size: 5/20`,
    source: 'pinned-economy-currency',
    evidence:
      'src/generated/poe2/economy.json currency tier; Stackable Currency header layout from the owner capture. Name is not a client-load probe.',
  },
  {
    text: `Item Class: Stackable Currency
Rarity: Currency
Perfect Regal Orb
--------
Stack Size: 1/10`,
    source: 'pinned-economy-currency',
    evidence:
      'src/generated/poe2/economy.json currency tier; Stackable Currency header layout from the owner capture. Name is not a client-load probe.',
  },
  {
    text: `Item Class: Stackable Currency
Rarity: Currency
Scroll of Wisdom
--------
Stack Size: 18/40`,
    source: 'pinned-economy-currency',
    evidence:
      'src/generated/poe2/economy.json currency tier; Stackable Currency header layout from the owner capture. Name is not a client-load probe.',
  },
  // Uncut gem levels. The single-line uncut header is pinned by the parser
  // fixtures; only the level changes, so this is a layout variant.
  {
    text: `Item Class: Uncut Skill Gems
Rarity: Currency
Uncut Skill Gem (Level 9)`,
    source: 'pinned-gem-material',
    evidence:
      'Uncut gem header pinned by src/core/demo/poe2/parse-clipboard.test.ts (Sidekick evidence); class load-accepted in src/core/data/poe2-registry-review.json. Level is a pinned-layout variant, not a client capture.',
  },
  {
    text: `Item Class: Uncut Skill Gems
Rarity: Currency
Uncut Skill Gem (Level 14)`,
    source: 'pinned-gem-material',
    evidence:
      'Uncut gem header pinned by src/core/demo/poe2/parse-clipboard.test.ts (Sidekick evidence); class load-accepted in src/core/data/poe2-registry-review.json. Level is a pinned-layout variant, not a client capture.',
  },
  {
    text: `Item Class: Uncut Skill Gems
Rarity: Currency
Uncut Skill Gem (Level 20)`,
    source: 'pinned-gem-material',
    evidence:
      'Uncut gem header pinned by src/core/demo/poe2/parse-clipboard.test.ts (Sidekick evidence); class load-accepted in src/core/data/poe2-registry-review.json. Level is a pinned-layout variant, not a client capture.',
  },
  {
    text: `Item Class: Uncut Support Gems
Rarity: Currency
Uncut Support Gem (Level 1)`,
    source: 'pinned-gem-material',
    evidence:
      'Uncut gem header pinned by src/core/demo/poe2/parse-clipboard.test.ts (Sidekick evidence); class load-accepted in src/core/data/poe2-registry-review.json. Level is a pinned-layout variant, not a client capture.',
  },
  {
    text: `Item Class: Uncut Support Gems
Rarity: Currency
Uncut Support Gem (Level 3)`,
    source: 'pinned-gem-material',
    evidence:
      'Uncut gem header pinned by src/core/demo/poe2/parse-clipboard.test.ts (Sidekick evidence); class load-accepted in src/core/data/poe2-registry-review.json. Level is a pinned-layout variant, not a client capture.',
  },
  {
    text: `Item Class: Uncut Spirit Gems
Rarity: Currency
Uncut Spirit Gem (Level 16)`,
    source: 'pinned-gem-material',
    evidence:
      'Uncut gem header pinned by src/core/demo/poe2/parse-clipboard.test.ts (Sidekick evidence); class load-accepted in src/core/data/poe2-registry-review.json. Level is a pinned-layout variant, not a client capture.',
  },
  // Rare body armour variants. The base names are pinned in the owner capture
  // and src/builds-poe2/grim-pillars-spell-totem-oracle.json gear; only the
  // item level changes.
  {
    text: `Item Class: Body Armours
Rarity: Rare
Patched Mantle
Tattered Robe
--------
Item Level: 1`,
    source: 'pinned-layout-variant',
    evidence:
      'Base pinned in src/builds-poe2/grim-pillars-spell-totem-oracle.json gear; Rare Body Armours header from the owner capture. Item level is a pinned-layout variant, not a client capture.',
  },
  {
    text: `Item Class: Body Armours
Rarity: Rare
Wisp Mantle
Feathered Robe
--------
Item Level: 6`,
    source: 'pinned-layout-variant',
    evidence:
      'Base pinned in src/builds-poe2/grim-pillars-spell-totem-oracle.json gear; Rare Body Armours header from the owner capture. Item level is a pinned-layout variant, not a client capture.',
  },
  {
    text: `Item Class: Body Armours
Rarity: Rare
Cinder Mantle
Hexer's Robe
--------
Item Level: 14`,
    source: 'pinned-layout-variant',
    evidence:
      'Base pinned in src/builds-poe2/grim-pillars-spell-totem-oracle.json gear; Rare Body Armours header from the owner capture. Item level is a pinned-layout variant, not a client capture.',
  },
  {
    text: `Item Class: Body Armours
Rarity: Rare
Umbral Mantle
Hexer's Robe
--------
Item Level: 30`,
    source: 'pinned-layout-variant',
    evidence:
      'Base pinned in src/builds-poe2/grim-pillars-spell-totem-oracle.json gear; Rare Body Armours header from the owner capture. Item level is a pinned-layout variant, not a client capture.',
  },
  {
    text: `Item Class: Body Armours
Rarity: Rare
Hallowed Mantle
Sacramental Robe
--------
Item Level: 60`,
    source: 'pinned-layout-variant',
    evidence:
      'Owner-captured Rare Body Armours base; item level is a pinned-layout variant, not a client capture.',
  },
  {
    text: `Item Class: Body Armours
Rarity: Rare
Gale Mantle
Feathered Robe
--------
Item Level: 75`,
    source: 'pinned-layout-variant',
    evidence:
      'Base pinned in src/builds-poe2/grim-pillars-spell-totem-oracle.json gear; Rare Body Armours header from the owner capture. Item level is a pinned-layout variant, not a client capture.',
  },
  // Load-accepted weapon and offhand classes. The parser deliberately leaves
  // their base uninterpreted, so these blocks pin class headers and item level
  // only.
  {
    text: `Item Class: Crossbows
Rarity: Rare
--------
Item Level: 40`,
    source: 'pinned-class-layout',
    evidence:
      'Class load-accepted in src/core/data/poe2-registry-review.json; class header from src/core/demo/poe2/parse-clipboard.test.ts. Base is intentionally uninterpreted; item level is a pinned-layout variant, not a client capture.',
  },
  {
    text: `Item Class: Crossbows
Rarity: Rare
--------
Item Level: 65`,
    source: 'pinned-class-layout',
    evidence:
      'Class load-accepted in src/core/data/poe2-registry-review.json; class header from src/core/demo/poe2/parse-clipboard.test.ts. Base is intentionally uninterpreted; item level is a pinned-layout variant, not a client capture.',
  },
  {
    text: `Item Class: Crossbows
Rarity: Rare
--------
Item Level: 82`,
    source: 'pinned-class-layout',
    evidence:
      'Class load-accepted in src/core/data/poe2-registry-review.json; class header from src/core/demo/poe2/parse-clipboard.test.ts. Base is intentionally uninterpreted; item level is a pinned-layout variant, not a client capture.',
  },
  {
    text: `Item Class: Spears
Rarity: Magic
--------
Item Level: 30`,
    source: 'pinned-class-layout',
    evidence:
      'Class load-accepted in src/core/data/poe2-registry-review.json; class header from src/core/demo/poe2/parse-clipboard.test.ts. Base is intentionally uninterpreted; item level is a pinned-layout variant, not a client capture.',
  },
  {
    text: `Item Class: Spears
Rarity: Rare
--------
Item Level: 60`,
    source: 'pinned-class-layout',
    evidence:
      'Class load-accepted in src/core/data/poe2-registry-review.json; class header from src/core/demo/poe2/parse-clipboard.test.ts. Base is intentionally uninterpreted; item level is a pinned-layout variant, not a client capture.',
  },
  {
    text: `Item Class: Bucklers
Rarity: Magic
--------
Item Level: 45`,
    source: 'pinned-class-layout',
    evidence:
      'Class load-accepted in src/core/data/poe2-registry-review.json; class header from src/core/demo/poe2/parse-clipboard.test.ts. Base is intentionally uninterpreted; item level is a pinned-layout variant, not a client capture.',
  },
  {
    text: `Item Class: Waystones
Rarity: Normal
Waystone (Tier 13)`,
    source: 'pinned-waystone-tier',
    evidence:
      'The owner capture records pinned Waystone tiers 1, 13 and 15; Normal Waystone layout from the owner capture.',
  },
] as const satisfies readonly Poe2SimulatorSampleFixture[];

export const POE2_SIMULATOR_SAMPLES: readonly string[] =
  POE2_SIMULATOR_SAMPLE_FIXTURES.map(({ text }) => text);
