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

/** The guide's family and season as catalogue-style chips. */
export function guideChips(guide: Poe2Guide): BuildChip[] {
  const chips: BuildChip[] = [];
  if (guide.family) chips.push({ kind: 'playstyle', label: titleCase(guide.family) });
  if (guide.season) chips.push({ kind: 'season', label: titleCase(guide.season) });
  return chips;
}
