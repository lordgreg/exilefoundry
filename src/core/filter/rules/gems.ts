import { getGameBaseTypeNames } from '../../data/game-base-registry.ts';
import type { Preset } from '../presets.ts';
import { SLOT_STYLES, type Rule, type Style } from '../types.ts';

const GEM_CLASSES = ['Skill Gems', 'Support Gems'];
const AWAKENED_GEMS = getGameBaseTypeNames('poe1')
  .filter((name) => name.startsWith('Awakened') && name.endsWith('Support'))
  .sort();

/** The gem style; the alert is dropped while leveling, where gems are silent. */
function gemStyle(alert: boolean, base: Style = SLOT_STYLES.gem): Style {
  const style: Style = { ...base };
  // Ordinary gems stay visible, but their low-value drops should not create
  // minimap clutter. The dedicated high-quality style keeps its icon.
  if (base === SLOT_STYLES.gem) {
    delete style.minimapIcon;
  }
  if (!alert) {
    delete style.alertSound;
    delete style.alertVolume;
  }
  return style;
}

export function gemRules(preset: Preset): Rule[] {
  const { minQuality, minItemLevel, alert } = preset.gems;
  const gem = {
    classNames: GEM_CLASSES,
    styleKind: 'gem' as const,
    style: gemStyle(alert),
  };
  const gemXp = {
    classNames: GEM_CLASSES,
    styleKind: 'gem-xp' as const,
    style: gemStyle(alert, SLOT_STYLES.gemXp),
  };
  const gemQuality = {
    classNames: GEM_CLASSES,
    styleKind: 'gem-quality' as const,
    style: gemStyle(alert, SLOT_STYLES.gemQuality),
  };
  const awakenedGem = {
    classNames: GEM_CLASSES,
    styleKind: 'awakened-gem' as const,
    style: gemStyle(alert, SLOT_STYLES.awakenedGem),
  };

  // No gate: show every gem.
  if (minQuality === null && minItemLevel === null) {
    return [{ action: 'Show', comment: 'Gems', ...gem }];
  }

  const rules: Rule[] = [
    {
      action: 'Show',
      comment: 'Gems - Empower, Enlighten, Enhance',
      baseTypes: ['Empower Support', 'Enlighten Support', 'Enhance Support'],
      ...gemXp,
    },
    {
      action: 'Show',
      comment: 'Gems - awakened',
      baseTypes: AWAKENED_GEMS,
      ...awakenedGem,
    },
    {
      action: 'Show',
      comment: 'Gems - high quality',
      quality: { min: 20 },
      ...gemQuality,
    },
  ];

  // A block ANDs its conditions, so the quality and level gates become two Show
  // blocks (an OR) with one Hide fallback for gems that clear neither.
  if (minQuality !== null) {
    rules.push({
      action: 'Show',
      comment: `Gems - quality ${minQuality}+`,
      quality: { min: minQuality },
      ...gem,
    });
  }
  if (minItemLevel !== null) {
    rules.push({
      action: 'Show',
      comment: `Gems - item level ${minItemLevel}+`,
      itemLevel: { min: minItemLevel },
      ...gem,
    });
  }
  rules.push({
    action: 'Hide',
    comment: 'Gems - below quality or level cutoff',
    classNames: GEM_CLASSES,
  });

  return rules;
}
