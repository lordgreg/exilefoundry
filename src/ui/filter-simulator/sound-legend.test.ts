import { describe, expect, it } from 'vitest';
import { generateFilter } from '../../core/filter/generate.ts';
import type { Phase, Strictness } from '../../core/filter/presets.ts';
import type { Rule } from '../../core/filter/types.ts';
import { alertCue, alertVoiceFile } from './alert-sound.ts';
import { SOUND_LEGEND, type LegendIcon } from './sound-legend.ts';

const PHASES: readonly Phase[] = ['leveling', 'endgame'];
const STRICTNESS: readonly Strictness[] = ['soft', 'strict', 'uber'];
const FAMILIES = ['minion', 'melee'] as const;

function allRules(): Rule[] {
  const rules: Rule[] = [];
  for (const familyId of FAMILIES) {
    for (const phase of PHASES) {
      for (const strictness of STRICTNESS) {
        rules.push(
          ...generateFilter({
            selection: { mode: 'family', familyId },
            phase,
            strictness,
          }).rules,
        );
      }
    }
  }
  return rules;
}

function iconKey(icon: LegendIcon): string {
  return `${icon.size}|${icon.color}|${icon.shape}`;
}

const rules = allRules();
const styleIcons = new Set<string>();
const styleSounds = new Set<string>();

for (const rule of rules) {
  if (rule.action !== 'Show' || !rule.style) continue;
  const icon = rule.style.minimapIcon;
  if (icon && icon.size > 0) {
    styleIcons.add(`${icon.size}|${icon.color}|${icon.shape}`);
  }
  if (rule.style.alertSound !== undefined && rule.style.alertSound !== 'None') {
    styleSounds.add(String(rule.style.alertSound));
  }
}

const rows = SOUND_LEGEND.flatMap((group) => group.rows);

describe('loot simulator legend', () => {
  it('has unique row ids', () => {
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
  });

  it('documents the leveling map alert without changing endgame silence', () => {
    for (const id of ['maps-white', 'maps-yellow', 'maps-red']) {
      const row = rows.find((entry) => entry.id === id);
      expect(row?.sounds).toContain(2);
      expect(row?.detail).toContain('while leveling');
      expect(row?.detail).toContain('silent in endgame');
    }
  });

  it('describes only icons the generated filters actually use', () => {
    for (const row of rows) {
      if (row.icons.length === 0) continue;
      expect(
        row.icons.some((icon) => styleIcons.has(iconKey(icon))),
        `${row.id}: ${row.icons.map(iconKey).join(', ')}`,
      ).toBe(true);
    }
  });

  it('describes only alerts the generated filters actually play', () => {
    for (const row of rows) {
      for (const sound of row.sounds) {
        expect(styleSounds.has(String(sound)), `${row.id}: ${sound}`).toBe(
          true,
        );
      }
    }
  });

  it('has an original cue and voice clip for every alert it names', () => {
    for (const row of rows) {
      for (const sound of row.sounds) {
        expect(alertCue(sound)?.notes.length, `${row.id}: ${sound}`).toBeGreaterThan(0);
        expect(alertVoiceFile(sound), `${row.id}: ${sound}`).not.toBeNull();
      }
    }
  });
});
