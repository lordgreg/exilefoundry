import type { BuildChip } from '../../core/builds/types.ts';
import type { Poe2Guide } from '../../compiled-data/poe2-guides.ts';

const MINOR_WORDS = new Set(['a', 'an', 'and', 'of', 'on', 'the', 'to']);

/** `forbidden-rites` → `Forbidden Rites`, `conquerors-of-wraeclast` → `Conquerors of Wraeclast`. */
export function titleCase(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part, index) => {
      const word = part.toLowerCase();
      if (index > 0 && MINOR_WORDS.has(word)) return word;
      return `${part[0]?.toUpperCase() ?? ''}${part.slice(1)}`;
    })
    .join(' ');
}

/**
 * Required uniques authored in the guide. Optional upgrades carry a non-unique
 * fallback and do not gate the SSF claim, matching the tier list's SSF rule.
 */
export function poe2RequiredUniques(guide: Pick<Poe2Guide, 'gear'>): string[] {
  return [
    ...new Set(
      Object.values(guide.gear ?? {})
        .flat()
        .filter((item) => item.rarity === 'UNIQUE' && !item.optional)
        .map((item) => item.base),
    ),
  ];
}

/** The guide's SSF claim, family and season as catalogue-style chips. */
export function guideChips(guide: Poe2Guide): BuildChip[] {
  const chips: BuildChip[] = [];
  if (poe2RequiredUniques(guide).length === 0) {
    chips.push({
      kind: 'ssf',
      label: 'SSF',
      title: 'No required unique; self-found gear can supply the setup.',
    });
  }
  if (guide.family) chips.push({ kind: 'playstyle', label: titleCase(guide.family) });
  if (guide.season) chips.push({ kind: 'season', label: titleCase(guide.season) });
  return chips;
}
