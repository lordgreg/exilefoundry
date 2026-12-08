import gemData from '../../generated/poe2/gems.json';

export type Poe2GemKind = 'skill' | 'support';
export type Poe2GemColour = 'red' | 'green' | 'blue' | 'white';
export type Poe2GemRole = 'main' | 'link';

export interface Poe2GemRequirements {
  strength: number;
  dexterity: number;
  intelligence: number;
}

export interface Poe2GemFact {
  /** Guide-facing name, which may be a pinned pre-1.0 alias. */
  name: string;
  /** Source record name when the guide uses an older name. */
  sourceName?: string;
  /** RePoE BaseItemTypes id, used as the Build Planner fallback. */
  id?: string;
  kind: Poe2GemKind;
  gemType: string;
  colour: Poe2GemColour;
  attribute: string;
  tags: string[];
  category?: string;
  tier?: number;
  maxLevel?: number;
  requirements: Poe2GemRequirements;
}

interface GemData {
  schemaVersion: number;
  game: 'poe2';
  gameVersion: string;
  source: {
    repository: string;
    commit: string;
    path: string;
    sha256: string;
    dataExport?: string;
    rule: string;
    scope: string;
    aliases: Record<string, string>;
  };
  gems: Record<string, Poe2GemFact[]>;
}

export const POE2_GEM_DATA = gemData as GemData;

export const POE2_GEM_COLOURS: Record<Poe2GemColour, string> = {
  red: '#ff8a8a',
  green: '#8fe08f',
  blue: '#8fb4ff',
  white: '#e6e6e6',
};

const COLOUR_NAMES: Record<Poe2GemColour, string> = {
  red: 'Red',
  green: 'Green',
  blue: 'Blue',
  white: 'Neutral',
};

export function poe2GemColourHex(colour: Poe2GemColour): string {
  return POE2_GEM_COLOURS[colour];
}

export function poe2GemColourName(colour: Poe2GemColour): string {
  return COLOUR_NAMES[colour];
}

/**
 * Resolve a guide gem name to its pinned metadata. A link position prefers the
 * support variant when a name exists as both a skill and a support (Unleash).
 * Unknown names are handled by the caller with a neutral fallback.
 */
export function poe2GemFact(
  name: string,
  role: Poe2GemRole = 'link',
): Poe2GemFact | undefined {
  const facts = POE2_GEM_DATA.gems[name];
  if (!facts || facts.length === 0) return undefined;
  if (role === 'link') {
    return facts.find((fact) => fact.kind === 'support') ?? facts[0];
  }
  return facts.find((fact) => fact.kind === 'skill') ?? facts[0];
}

/** All known variants for a name; useful for tests and future role changes. */
export function poe2GemFacts(name: string): readonly Poe2GemFact[] {
  return POE2_GEM_DATA.gems[name] ?? [];
}
