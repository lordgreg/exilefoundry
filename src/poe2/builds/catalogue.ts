import type { Poe2ProgressionTransition, Poe2RespecEvidence } from './types.ts';
import type { Poe2AscendancyAllocationContract } from './ascendancy-allocation.ts';
export type {
  Poe2AscendancyAllocationCheckpoint,
  Poe2AscendancyAllocationContract,
} from './ascendancy-allocation.ts';

export const POE2_PRODUCTION_VERSION = '0.5.0';
export const POE2_POB_COMMIT = '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41';
export const POE2_SUPPORTED_CLASSES = [
  'Ranger',
  'Huntress',
  'Warrior',
  'Mercenary',
  'Druid',
  'Witch',
  'Sorceress',
  'Monk',
] as const;

export interface Poe2CheckpointEvidence {
  id: string;
  measurements?: Readonly<Record<string, number>>;
  allocatedNodeIds?: readonly number[];
  weaponSetAssignments?: readonly { weaponSet: 1 | 2; nodeIds: readonly number[] }[];
  pointAccounting?: {
    counts?: {
      ordinary?: number;
      ascendancy?: number;
      weaponSet1?: number;
      weaponSet2?: number;
    };
    observedLevel?: number | null;
  };
  pobCode?: string;
  inputSha256?: string;
  codeSha256?: string;
}

/** Authored, player-facing copy. Never derived from or conflated with evidence. */
export interface Poe2Presentation {
  summary?: string;
  overview?: string;
  tags?: readonly { kind: string; label: string; title?: string }[];
  pros?: readonly { text: string; weight?: 1 | 2 | 3 }[];
  cons?: readonly { text: string; weight?: 1 | 2 | 3 }[];
  playNotes?: { leveling?: string; maps?: string; bossing?: string };
  /** Authored spending order for ascendancy nodes, as PoB2 node ids. */
  ascendancyOrder?: Poe2AscendancyAllocationContract['orderedNodeIds'];
  steps?: Readonly<Record<string, {
    label?: string;
    goal?: string;
    trial?: string;
    changes?: readonly string[];
    nextActions?: readonly string[];
    gearPriorities?: readonly string[];
  }>>;
  changelog?: readonly {
    date: string;
    season: string;
    seasonName?: string;
    notes: readonly string[];
  }[];
}

export interface Poe2BuildArtifact {
  schemaVersion: 1;
  game: 'poe2';
  gameVersion: string;
  lifecycle: 'production' | 'draft';
  id: string;
  name: string;
  presentation?: Poe2Presentation;
  /**
   * Shared Window 1/Window 2 contract. It is derived from the authored order
   * and exact checkpoint evidence; it never supplies tree topology.
   */
  ascendancyAllocation?: Poe2AscendancyAllocationContract;
  scope?: 'campaign' | 'campaign-to-endgame' | 'endgame' | 'single-state';
  acquisitionMode?: 'league-start' | 'trade' | 'any';
  class: string;
  ascendancy: string | null;
  spirit: {
    enabled: boolean;
    allocationNotes?: string;
  };
  charms: readonly {
    slot: number;
    item: string;
    notes?: string;
  }[];
  weaponSets: readonly {
    set: 1 | 2;
    mainHand: string | null;
    offHand: string | null;
    notes?: string;
  }[];
  requirements: {
    attributes: readonly {
      attribute: string;
      amount: number;
      appliesTo: string;
      notes?: string;
    }[];
    resources: readonly {
      resource: string;
      amount: number;
      appliesTo: string;
      notes?: string;
    }[];
  };
  skills: readonly {
    name: string;
    supports: readonly string[];
    weaponSet: 1 | 2 | null;
    notes?: string;
  }[];
  equipment: readonly {
    slot: string;
    item: string;
    notes?: string;
  }[];
  progression: readonly {
    id: string;
    order: number;
    kind: 'campaign' | 'endgame';
    trigger: string;
    description: string;
    expectedNodeIds?: readonly number[];
    expectedGemNames?: readonly string[];
    expectedEquipmentNames?: readonly string[];
    expectedWeaponSetAssignments?: readonly { weaponSet: 1 | 2; nodeIds: readonly number[] }[];
    respecEvidence?: readonly Poe2RespecEvidence[];
    pobCode?: string;
    notes?: string;
  }[];
  transitions?: readonly Poe2ProgressionTransition[];
  evidence: {
    gameVersion: string;
    pobVersion: string;
    pobCommit: string;
    patchHash: string;
    seedSha256: string;
    status: 'draft' | 'verified';
    checkpoints: readonly Poe2CheckpointEvidence[];
    oracleSha256?: string;
    review?: { reviewer: string; evidence: string; seedSha256: string; oracleSha256: string };
    ratings?: readonly {
      axis: string;
      score: number;
      reviewer: string;
      evidence: string;
      seedSha256: string;
      oracleSha256: string;
    }[];
  };
}

export interface Poe2BuildIndex {
  game: string;
  gameVersion: string;
  pobVersion: string;
  pobCommit: string;
  patchHash: string;
  builds: readonly {
    id: string;
    file: string;
    seedSha256: string;
  }[];
}

export interface Poe2CatalogueResult {
  builds: Poe2BuildArtifact[];
  rejected: string[];
}

/** Rechecks generated catalogue membership in the browser; it never trusts the index alone. */
export async function selectVerifiedPoe2Builds(
  index: Poe2BuildIndex,
  artifacts: Readonly<Record<string, unknown>>,
  digestText = hashEvidenceText,
): Promise<Poe2CatalogueResult> {
  const rejected: string[] = [];
  const builds: Poe2BuildArtifact[] = [];
  if (
    index?.game !== 'poe2' ||
    index.gameVersion !== POE2_PRODUCTION_VERSION ||
    index.pobCommit !== POE2_POB_COMMIT ||
    !isHash(index.patchHash) ||
    !Array.isArray(index.builds)
  ) {
    return { builds, rejected: ['PoE 2 catalogue pin or shape is unsupported.'] };
  }
  const seen = new Set<string>();
  let loadoutValidator: Promise<(value: unknown) => boolean> | undefined;
  for (const entry of index.builds) {
    if (!entry || typeof entry.id !== 'string' || seen.has(entry.id)) {
      rejected.push('Catalogue contains an invalid or duplicate build identity.');
      continue;
    }
    seen.add(entry.id);
    const candidate = artifacts[entry.file];
    if (!isEligibleArtifact(candidate, entry.id, entry.seedSha256, index.patchHash)) {
      rejected.push(`Build "${entry.id}" failed the production evidence check.`);
      continue;
    }
    loadoutValidator ??= import('./loadout-validation.ts')
      .then(({ isValidPoe2Loadout }) => isValidPoe2Loadout);
    if (!(await loadoutValidator)(candidate) || !(await hasValidEvidenceDigests(candidate, digestText))) {
      rejected.push(`Build "${entry.id}" failed the production evidence check.`);
      continue;
    }
    builds.push(candidate);
  }
  return { builds, rejected };
}

async function hashEvidenceText(text: string): Promise<string> {
  const bytes = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function hasValidEvidenceDigests(
  value: Poe2BuildArtifact,
  digest: (text: string) => Promise<string>,
): Promise<boolean> {
  const { evidence } = value;
  try {
    const facts = {
      seedSha256: evidence.seedSha256,
      gameVersion: evidence.gameVersion,
      pobCommit: evidence.pobCommit,
      patchHash: evidence.patchHash,
      checkpoints: evidence.checkpoints,
    };
    if (await digest(JSON.stringify(facts)) !== evidence.oracleSha256) return false;
    for (const checkpoint of evidence.checkpoints) {
      if (typeof checkpoint.pobCode !== 'string' ||
          await digest(checkpoint.pobCode) !== checkpoint.codeSha256) return false;
    }
  } catch {
    return false;
  }
  return true;
}

function isEligibleArtifact(
  value: unknown,
  id: string,
  seedSha256: string,
  patchHash: string,
): value is Poe2BuildArtifact {
  if (!isRecord(value) || value.schemaVersion !== 1 || !isRecord(value.evidence)) return false;
  const { evidence } = value;
  return value.game === 'poe2' &&
    value.gameVersion === POE2_PRODUCTION_VERSION &&
    value.lifecycle === 'production' &&
    value.id === id &&
    typeof value.name === 'string' &&
    typeof value.class === 'string' &&
    POE2_SUPPORTED_CLASSES.includes(value.class as (typeof POE2_SUPPORTED_CLASSES)[number]) &&
    evidence.status === 'verified' &&
    evidence.gameVersion === POE2_PRODUCTION_VERSION &&
    evidence.pobVersion === 'v0.23.1' &&
    evidence.pobCommit === POE2_POB_COMMIT &&
    evidence.patchHash === patchHash &&
    evidence.seedSha256 === seedSha256 &&
    isHash(evidence.oracleSha256) &&
    isHumanEvidence(evidence.review, seedSha256, evidence.oracleSha256) &&
    Array.isArray(evidence.ratings) && evidence.ratings.length === 5 &&
    new Set(evidence.ratings.map((rating: any) => rating.axis)).size === 5 &&
    evidence.ratings.every((rating: any) =>
      ['tankiness', 'singleTarget', 'mapClear', 'cost', 'campaignLeveling'].includes(rating.axis) &&
      Number.isFinite(rating.score) && rating.score >= 1 && rating.score <= 5 &&
      isHumanEvidence(rating, seedSha256, evidence.oracleSha256)) &&
    Array.isArray(evidence.checkpoints) &&
    evidence.checkpoints.length === value.progression?.length &&
    evidence.checkpoints.every((checkpoint) => {
      if (!isRecord(checkpoint)) return false;
      return Array.isArray(checkpoint.allocatedNodeIds) &&
      Array.isArray(checkpoint.weaponSetAssignments) &&
      isRecord(checkpoint.measurements) &&
      isHash(checkpoint.inputSha256) && isHash(checkpoint.codeSha256) &&
      typeof checkpoint.pobCode === 'string' &&
      checkpoint.pobCode.length > 0;
    }) &&
    Array.isArray(value.skills) &&
    value.skills.every((skill) => isRecord(skill) &&
      typeof skill.name === 'string' &&
      Array.isArray(skill.supports) &&
      (skill.weaponSet === null || skill.weaponSet === 1 || skill.weaponSet === 2)) &&
    Array.isArray(value.equipment) &&
    Array.isArray(value.progression) &&
    value.progression.every((step, index) => isRecord(step) &&
      typeof step.id === 'string' && typeof step.description === 'string' &&
      evidence.checkpoints[index]?.id === step.id &&
      Array.isArray(step.expectedNodeIds) &&
      Array.isArray(step.expectedWeaponSetAssignments) &&
      typeof step.pobCode === 'string' &&
      evidence.checkpoints[index]?.pobCode === step.pobCode &&
      JSON.stringify(evidence.checkpoints[index]?.allocatedNodeIds) === JSON.stringify(step.expectedNodeIds) &&
      JSON.stringify(evidence.checkpoints[index]?.weaponSetAssignments) === JSON.stringify(step.expectedWeaponSetAssignments));
}

function isHash(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
}

function isHumanEvidence(value: any, seedSha256: string, oracleSha256: string): boolean {
  return isRecord(value) && typeof value.reviewer === 'string' && value.reviewer.trim().length > 0 &&
    typeof value.evidence === 'string' && /^https:\/\/\S+/.test(value.evidence) &&
    value.seedSha256 === seedSha256 && value.oracleSha256 === oracleSha256;
}

function isRecord(value: unknown): value is Record<string, any> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
