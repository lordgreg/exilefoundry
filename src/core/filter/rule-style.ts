import { themeColors, type ThemeColorRole, type ThemeId } from './themes.ts';
import type { Rule, Style } from './types.ts';

const GEM_CLASSES = new Set([
  'Skill Gems',
  'Support Gems',
  'Uncut Skill Gems',
  'Uncut Support Gems',
  'Uncut Spirit Gems',
]);
const MAP_CLASSES = new Set(['Maps', 'Waystones']);
const ABYSS_BASES = /(?:Gnawed|Preserved|Ancient) (?:Collarbone|Cranium|Jawbone|Rib|Vertebrae)/;
const LEAGUE_BASES = /^(?:Breach Splinter|Ritual Splinter|Ritual Vessel|Ritual Tablet|Breach Tablet|Delirium Tablet|Viscera Cauldron|Visceral Reliquary Key|Breachlord.*|.*Breachstone)$/;

function specificRole(rule: Rule): ThemeColorRole | null {
  const bases = rule.baseTypes ?? [];
  const classes = rule.classNames ?? [];
  if (classes.includes('Viscera')) return 'league';
  if (bases.some((name) => LEAGUE_BASES.test(name))) return 'league';
  if (classes.some((name) => GEM_CLASSES.has(name))) return 'gem';
  if (classes.some((name) => MAP_CLASSES.has(name))) return 'map';
  if (classes.includes('Map Fragments')) return 'fragment';
  if (classes.includes('Divination Cards')) return 'card';
  if (classes.includes('Abyss Jewels') || bases.some((name) => ABYSS_BASES.test(name))) {
    return 'abyss';
  }
  if (bases.some((name) => /Essence of |^Essence$/.test(name))) return 'essence';
  if (bases.includes('Vaal Orb')) return 'vaal';
  if (bases.includes('Chaos Orb')) return 'chaos';
  if (bases.includes('Exalted Orb')) return 'exalted';
  if (bases.includes('Divine Orb')) return 'divine';
  if (classes.includes('Quest Items')) return 'quest';
  if (classes.includes('Stackable Currency')) return 'currency';
  return null;
}

/**
 * Initial style for a new custom rule: the active theme's category colour,
 * with no background for normal gear and the same category treatment the
 * generated preset already uses.
 */
export function defaultRuleStyle(rule: Rule, theme: ThemeId): Style {
  const role =
    specificRole(rule) ??
    (rule.rarity
      ? (rule.rarity.toLowerCase() as ThemeColorRole)
      : rule.classNames?.length || rule.baseTypes?.length || rule.defence
        ? 'equipment'
        : 'gold');
  const colors = themeColors(theme, role);
  return {
    ...colors,
    fontSize: role === 'gem' ? 42 : 40,
  };
}
