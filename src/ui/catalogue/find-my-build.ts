import type { GameId } from '../../core/games/types.ts';
import type { BuildRatings } from '../../core/builds/ratings.ts';
import { titleCase } from '../poe2/guide-chips.ts';

export const PLAYSTYLES = {
  melee: { label: 'Melee', description: 'Get close and hit hard' },
  spells: { label: 'Spellcasting', description: 'Cast spells to control the fight' },
  ranged: { label: 'Ranged attacks', description: 'Fight from a distance' },
  minions: { label: 'Minions', description: 'Let summons do the damage' },
  dot: { label: 'Damage over time', description: 'Apply damage that keeps ticking' },
  traps: { label: 'Traps', description: 'Set traps to damage enemies' },
  totems: { label: 'Totems', description: 'Let placed totems deal damage' },
  mines: { label: 'Mines', description: 'Place and detonate mines' },
  other: { label: 'Other playstyles', description: 'Explore other combat mechanics' },
} as const;

export type Playstyle = keyof typeof PLAYSTYLES;

/** The small common input; game-specific catalogue adapters supply these facts. */
export interface WizardGuide {
  game: GameId;
  id: string;
  name: string;
  className: string;
  ascendancy: string;
  family?: string;
  mainSkill: string;
  summary: string;
  tags: readonly string[];
  firstStepId?: string;
  tradeoff?: string;
  ratings?: BuildRatings;
}

export interface Candidate {
  guide: WizardGuide;
  firstStepId: string;
  playstyles: Playstyle[];
  preferences: string[];
}

// Only player-facing damage and mechanic tags, rather than implementation
// tags such as repeatable or persistent. The signature skill is always an
// option, even for granted skills that have no entry in the gem registry.
const PREFERENCE_TAGS = new Set([
  'physical', 'fire', 'cold', 'lightning', 'chaos', 'plant', 'companion',
  'sword', 'ammunition', 'channelling', 'chaining', 'command',
]);

export function wizardCandidates(guides: readonly WizardGuide[]): Candidate[] {
  return guides.flatMap(guide => {
    if (!guide.firstStepId) return [];
    const tags = new Set(guide.tags);
    const skill = guide.mainSkill;
    const playstyles = new Set<Playstyle>();

    // The authored family covers granted skills and broad archetypes; pinned
    // main-skill tags refine them without classifying unrelated utility gems.
    if (guide.family === 'melee' || tags.has('melee')) playstyles.add('melee');
    if (guide.family === 'minion' || tags.has('minion')) playstyles.add('minions');
    if (guide.family === 'caster' || tags.has('spell')) playstyles.add('spells');
    if (guide.family === 'bow' || (tags.has('attack') && tags.has('projectile'))) {
      playstyles.add('ranged');
    }
    // Some granted skills, including traps, have no gem registry entry.
    if (tags.has('trap') || /\btraps?\b/i.test(skill)) playstyles.add('traps');
    if (tags.has('totem') || tags.has('totems')) playstyles.add('totems');
    if (tags.has('mine') || /\bmines?\b/i.test(skill)) playstyles.add('mines');
    if (tags.has('damage_over_time') || tags.has('poison') ||
      /poison|bleed|ignite|drain|righteous fire/i.test(`${skill} ${guide.name}`)) playstyles.add('dot');
    if (playstyles.size === 0) playstyles.add('other');

    return [{
      guide,
      firstStepId: guide.firstStepId,
      playstyles: [...playstyles],
      preferences: [...new Set([skill, ...[...tags].filter(tag => PREFERENCE_TAGS.has(tag)).map(titleCase)])],
    }];
  });
}

export function availablePlaystyles(candidates: readonly Candidate[]): Playstyle[] {
  return (Object.keys(PLAYSTYLES) as Playstyle[]).filter(style =>
    candidates.some(candidate => candidate.playstyles.includes(style)));
}

export function availablePreferences(candidates: readonly Candidate[], style: Playstyle): string[] {
  return [...new Set(candidates.filter(candidate => candidate.playstyles.includes(style))
    .flatMap(candidate => candidate.preferences))].sort((a, b) => a.localeCompare(b));
}

/** Exact preference matches first; the existing editorial ratings break ties.
 * Keep every build of the chosen playstyle visible as an alternative. */
export function rankCandidates(
  candidates: readonly Candidate[], style: Playstyle, preference?: string,
): Candidate[] {
  return candidates.filter(candidate => candidate.playstyles.includes(style)).sort((a, b) => {
    const match = (candidate: Candidate) => Number(!!preference && candidate.preferences.includes(preference));
    const ratings = (candidate: Candidate) => candidate.guide.ratings;
    return match(b) - match(a)
      || (ratings(b)?.leveling ?? 0) - (ratings(a)?.leveling ?? 0)
      || (ratings(b)?.cost ?? 0) - (ratings(a)?.cost ?? 0)
      || (ratings(b)?.tankiness ?? 0) - (ratings(a)?.tankiness ?? 0)
      || a.guide.name.localeCompare(b.guide.name)
      || a.guide.id.localeCompare(b.guide.id);
  });
}

export function surpriseCandidate(
  candidates: readonly Candidate[], previousId?: string, random = Math.random,
): Candidate | undefined {
  const others = candidates.filter(candidate => candidate.guide.id !== previousId);
  const pool = others.length ? others : candidates;
  return pool[Math.floor(random() * pool.length)];
}

/** Keep game and authored checkpoint in every recommendation link. */
export function recommendationHref(candidate: Candidate): string {
  return `./build.html?game=${candidate.guide.game}#build=${encodeURIComponent(candidate.guide.id)}&step=${encodeURIComponent(candidate.firstStepId)}`;
}
