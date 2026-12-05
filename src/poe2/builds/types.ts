import type {
  AcquisitionMode,
  GuideScope,
  ProgressionAction,
  ProgressionPath,
  ProgressionState,
} from '../../core/builds/progression.ts';

export type Poe2Attribute = 'strength' | 'dexterity' | 'intelligence';
export type Poe2ProgressionKind = 'campaign' | 'endgame';
export type Poe2ProgressionState = ProgressionState;
export type Poe2ProgressionAction = ProgressionAction;
export type Poe2ProgressionTransition = ProgressionPath;
export type Poe2Spirit = {
  enabled: false;
  allocationNotes?: string;
} | {
  enabled: true;
  allocationNotes?: string;
};
export type Poe2ClassAscendancy =
  | { class: 'Ranger'; ascendancy: 'Deadeye' | 'Pathfinder' | null }
  | { class: 'Huntress'; ascendancy: 'Amazon' | 'Spirit Walker' | 'Ritualist' | null }
  | { class: 'Warrior'; ascendancy: 'Titan' | 'Warbringer' | 'Smith of Kitava' | null }
  | { class: 'Mercenary'; ascendancy: 'Tactician' | 'Witchhunter' | 'Gemling Legionnaire' | null }
  | { class: 'Druid'; ascendancy: 'Oracle' | 'Shaman' | null }
  | { class: 'Witch'; ascendancy: 'Infernalist' | 'Blood Mage' | 'Lich' | 'Abyssal Lich' | null }
  | { class: 'Sorceress'; ascendancy: 'Stormweaver' | 'Chronomancer' | 'Disciple of Varashta' | null }
  | { class: 'Monk'; ascendancy: 'Martial Artist' | 'Invoker' | 'Acolyte of Chayula' | null };
export type Poe2Ascendancy = Poe2ClassAscendancy['ascendancy'];
export interface Poe2Charm {
  slot: number;
  item: string;
  notes?: string;
}
export type Poe2WeaponSet = {
  set: 1;
  mainHand: string | null;
  offHand: string | null;
  notes?: string;
} | {
  set: 2;
  mainHand: string | null;
  offHand: string | null;
  notes?: string;
};
export type Poe2Skill = {
  name: string;
  supports: string[];
  weaponSet: 1 | 2;
  notes?: string;
} | {
  name: string;
  supports: string[];
  weaponSet: null;
  notes?: string;
};
export type Poe2EquipmentSlot =
  | 'helmet' | 'bodyArmour' | 'gloves' | 'boots' | 'belt' | 'amulet' | 'ring1' | 'ring2'
  | 'weaponSet1MainHand' | 'weaponSet1OffHand'
  | 'weaponSet2MainHand' | 'weaponSet2OffHand';
export interface Poe2Equipment {
  slot: Poe2EquipmentSlot;
  item: string;
  notes?: string;
}
export type Poe2Requirement = {
  amount: number;
  appliesTo: string;
  notes?: string;
};
export type Poe2AttributeRequirement = Poe2Requirement & {
  attribute: Poe2Attribute;
};
export type Poe2ResourceRequirement = Poe2Requirement & {
  resource: string;
};
export interface Poe2RespecEvidence {
  nodeId: string | number;
  reviewed: true;
  evidence?: string;
}
export type Poe2ProgressionStep = {
  id: string;
  order: number;
  trigger: string;
  description: string;
  /** Registry phase used by the shared scope-coverage validator. */
  phase?: string;
  /** Complete normalized-comparable state; required when transitions are authored. */
  state?: Poe2ProgressionState;
  expectedNodeIds?: number[];
  expectedGemNames?: string[];
  /** Exact support subset measured at this checkpoint, if it differs from the seed default. */
  expectedSupports?: string[];
  expectedEquipmentNames?: string[];
  expectedWeaponSetAssignments?: Array<{ weaponSet: 1 | 2; nodeIds: number[] }>;
  respecEvidence?: Poe2RespecEvidence[];
  pobCode?: string;
  notes?: string;
} & (
  | { kind: 'campaign' }
  | { kind: 'endgame' }
);

type Poe2BuildSeedFields = {
  schemaVersion: 1;
  game: 'poe2';
  gameVersion: '0.5.0';
  id: string;
  name: string;
  spirit: Poe2Spirit;
  charms: Poe2Charm[];
  weaponSets: Poe2WeaponSet[];
  skills: Poe2Skill[];
  equipment: Poe2Equipment[];
  requirements: {
    attributes: Poe2AttributeRequirement[];
    resources: Poe2ResourceRequirement[];
  };
} & Poe2ClassAscendancy;

export type Poe2ScopedProgressionStep = Poe2ProgressionStep & {
  phase: string;
  state: Poe2ProgressionState;
};

type Poe2LegacyDraft = Poe2BuildSeedFields & {
  lifecycle: 'draft';
  progression: [Poe2ProgressionStep, ...Poe2ProgressionStep[]];
  scope?: never;
  acquisitionMode?: never;
  transitions?: never;
};

type Poe2SingleStateSeed = Poe2BuildSeedFields & {
  lifecycle: 'production' | 'draft';
  scope: 'single-state';
  acquisitionMode: AcquisitionMode;
  progression: [Poe2ScopedProgressionStep];
  transitions?: never;
};

type Poe2TransitionSeed = Poe2BuildSeedFields & {
  lifecycle: 'production' | 'draft';
  scope: Exclude<GuideScope, 'single-state'>;
  acquisitionMode: AcquisitionMode;
  progression: [Poe2ScopedProgressionStep, ...Poe2ScopedProgressionStep[]];
  transitions: [Poe2ProgressionTransition, ...Poe2ProgressionTransition[]];
};

export type Poe2BuildSeed = Poe2LegacyDraft | Poe2SingleStateSeed | Poe2TransitionSeed;
