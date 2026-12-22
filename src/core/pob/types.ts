export type PobGame = 'poe1' | 'poe2';

export type PobRarity = 'NORMAL' | 'MAGIC' | 'RARE' | 'UNIQUE';

export interface PobGem {
  name: string;
  level: number;
  quality: number;
}

/** One Path of Building skill group: one socket link (or a labelled group in PoB 2). */
export interface PobSkillLink {
  slot: string;
  gems: PobGem[];
  /** PoE 2 weapon-set activation flags, when the code records them. */
  weaponSets?: (1 | 2)[];
}

export interface PobItem {
  slot: string;
  /** Base type used for slot artwork and armour classification. */
  base: string;
  /** Unique or rare name from the item text, when it is not a placeholder. */
  name?: string;
  rarity: PobRarity;
  ilvl?: number;
  mods: string[];
}

export interface PobFlask {
  slot: 'life' | 'mana' | 'utility';
  name: string;
}

export interface PobJewel {
  /** Tree socket holding the jewel, when the spec records one. */
  nodeId?: number;
  item: PobItem;
}

export interface PobStep {
  id: string;
  /** The exact PoB set title shared by the aligned tree, skill and item sets. */
  title: string;
  level: number;
  treeNodes: number[];
  skills: PobSkillLink[];
  gear: PobItem[];
  jewels: PobJewel[];
  flasks: PobFlask[];
  charms: PobItem[];
  mainSkill?: string;
}

export interface PobBuild {
  game: PobGame;
  title: string;
  className: string;
  ascendancy?: string;
  mainSkill?: string;
  steps: PobStep[];
  defaultStepId: string;
  /** First non-empty Notes line, used to link a PoB exported by ExileFoundry back to its guide. */
  sourceTitle?: string;
  /** True when the Notes carry the ExileFoundry export signature. */
  generatedByExileFoundry: boolean;
  warnings: string[];
}
