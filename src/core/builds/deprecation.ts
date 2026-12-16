/** Editorial lifecycle metadata, separate from the evidence-derived build status. */
export interface Poe1Deprecation {
  readonly date: string;
  readonly reason: string;
  readonly tradeCharacters: number;
  readonly ssfCharacters: number;
  readonly observedSkill: string;
  readonly ascendancy: string;
  readonly tradeUrl: string;
  readonly ssfUrl: string;
  readonly replacementId?: string;
}

const date = '2026-12-16';

function retired(
  observedSkill: string,
  ascendancy: string,
  tradeCharacters: number,
  ssfCharacters: number,
  replacementId?: string,
): Poe1Deprecation {
  const filters = new URLSearchParams({ class: ascendancy, skills: observedSkill });
  return {
    date,
    reason: `Low observed adoption of ${observedSkill} ${ascendancy} in the Covens of Umbra poe.ninja ladders (${tradeCharacters} Trade / ${ssfCharacters} SSF characters). Retired from active recommendations; this is not proof of gameplay invalidity.`,
    tradeCharacters,
    ssfCharacters,
    observedSkill,
    ascendancy,
    tradeUrl: `https://poe.ninja/poe1/builds/covens?${filters}`,
    ssfUrl: `https://poe.ninja/poe1/builds/covensssf?${filters}`,
    ...(replacementId ? { replacementId } : {}),
  };
}

/**
 * The dated, owner-approved PoE1 editorial retirement decisions. Keep IDs and frozen evidence
 * intact: verified evidence remains verified even when a guide is retired.
 * Counts are observations of matching ladder characters, not player totals,
 * leveling availability, or a validated historical trend. Time Machine
 * coverage was incomplete, so these decisions do not claim a decline across
 * every snapshot. The linked live counts may change as the ladders refresh.
 */
export const POE1_DEPRECATIONS: Readonly<Record<string, Poe1Deprecation>> = {
  'animate-weapon-necromancer': retired('Animate Weapon', 'Necromancer', 33, 11, 'meta-animate-weapon-ranged-arms-necromancer'),
  'arc-elementalist': retired('Arc', 'Elementalist', 66, 19),
  'arc-totem-hierophant': retired('Lightning Tendrils of Eccentricity', 'Hierophant', 75, 44, 'meta-storm-burst-repulsion-hierophant'),
  'boneshatter-juggernaut': retired('Boneshatter', 'Juggernaut', 19, 32),
  'crushing-fist-gladiator': retired('Crushing Fist', 'Gladiator', 38, 10),
  'cyclone-juggernaut': retired('Cyclone', 'Juggernaut', 40, 16, 'meta-cyclone-of-tumult-slayer'),
  'ice-nova-elementalist': retired('Ice Nova', 'Elementalist', 82, 12),
  'ice-shot-deadeye': retired('Ice Shot', 'Deadeye', 73, 11, 'lightning-arrow-deadeye'),
  'skeletons-of-mages-necromancer': retired('Summon Skeletons of Mages', 'Necromancer', 38, 2),
  'summon-golem-elementalist': retired('Summon Stone Golem', 'Elementalist', 6, 2),
  'summon-skeletons-necromancer': retired('Summon Skeletons', 'Necromancer', 68, 19),
};

export function getPoe1Deprecation(id: string | undefined): Poe1Deprecation | undefined {
  return id !== undefined && Object.hasOwn(POE1_DEPRECATIONS, id) ? POE1_DEPRECATIONS[id] : undefined;
}

export function isPoe1Deprecated(id: string | undefined): boolean {
  return getPoe1Deprecation(id) !== undefined;
}
