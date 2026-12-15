import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { POE2_GEM_DATA, poe2GemFact, poe2GemFacts } from './poe2-gems.ts';

interface GuideStep {
  gems?: { gems: (string | { name: string })[] }[];
}

/**
 * Dynamic tamed companions have no distinct record in the pinned RePoE
 * 1.0.0.2.4 export. They are listed in one reviewed exception file so the
 * coverage test still catches every other unknown or misspelled name.
 */
function exceptionNames(): Set<string> {
  const path = resolve(fileURLToPath(new URL('./poe2-gem-exceptions.json', import.meta.url)));
  return new Set(JSON.parse(readFileSync(path, 'utf8')).names as string[]);
}

function guideGemNames(): { name: string; role: 'main' | 'link' }[] {
  const root = resolve(fileURLToPath(new URL('../../builds-poe2', import.meta.url)));
  const result: { name: string; role: 'main' | 'link' }[] = [];
  for (const file of readdirSync(root).filter((name) => name.endsWith('.json'))) {
    const guide = JSON.parse(
      readFileSync(resolve(root, file), 'utf8'),
    ) as { steps: Record<string, { sub?: GuideStep[] }> };
    for (const entry of Object.values(guide.steps)) {
      for (const step of entry.sub ?? []) {
        for (const group of step.gems ?? []) {
          group.gems.forEach((gem, index) => {
            result.push({
              name: typeof gem === 'string' ? gem : gem.name,
              role: index === 0 ? 'main' : 'link',
            });
          });
        }
      }
    }
  }
  return result;
}

describe('PoE 2 gem metadata', () => {
  it('covers every gem name used by every guide', () => {
    const exceptions = exceptionNames();
    for (const { name, role } of guideGemNames()) {
      if (exceptions.has(name)) continue;
      expect(poe2GemFact(name, role), `${name} (${role})`).toBeDefined();
    }
  });

  it('keeps exceptions limited to dynamic companion names', () => {
    for (const name of exceptionNames()) {
      expect(name.startsWith('Companion: '), name).toBe(true);
    }
  });

  it('resolves 1.0 gems that must not be hidden by exceptions', () => {
    expect(poe2GemFact('Herald of Chayula', 'main')).toMatchObject({
      id: 'Metadata/Items/Gem/SkillGemHeraldOfChayula',
      kind: 'skill',
    });
    expect(poe2GemFact('Shroud', 'main')?.id).toBe('Metadata/Items/Gems/SkillGemShroud');
    expect(poe2GemFact('Viper Strike', 'main')?.id).toBe('Metadata/Items/Gems/SkillGemViperStrike');
  });

  it('resolves the role-specific variant', () => {
    expect(poe2GemFact('Accelerated Growth', 'link')?.kind).toBe('support');
    expect(poe2GemFact('Accelerated Growth', 'main')?.kind).toBe('skill');
    expect(poe2GemFact('Contagion', 'main')?.kind).toBe('skill');
  });

  it('keeps the game colour and attribute for hybrid gems', () => {
    expect(poe2GemFact('Contagion')?.colour).toBe('blue');
    expect(poe2GemFact('Volcano')?.colour).toBe('white');
    expect(poe2GemFact('Charged Staff')?.colour).toBe('white');
    expect(poe2GemFact('Charged Staff')?.attribute).toBe('Dexterity / Intelligence');
    expect(poe2GemFact('Volcano')?.attribute).toBe('Strength / Intelligence');
  });

  it('keeps the guide alias and the source record name', () => {
    expect(poe2GemFact('Skeletal Warrior Minion')?.sourceName).toBe('Skeletal Warrior');
    expect(poe2GemFact('Skeletal Sniper Minion')?.sourceName).toBe('Skeletal Sniper');
  });

  it('returns no facts for an unknown name', () => {
    expect(poe2GemFact('Not A Real Gem')).toBeUndefined();
    expect(poe2GemFacts('Not A Real Gem')).toEqual([]);
  });

  it('records the pinned 1.0.0.2.4 provenance', () => {
    expect(POE2_GEM_DATA.source.repository).toBe('repoe-fork/poe2');
    expect(POE2_GEM_DATA.source.commit).toMatch(/^[a-f0-9]{40}$/);
    expect(POE2_GEM_DATA.source.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(POE2_GEM_DATA.gameVersion).toBe('1.0.0');
    expect(Object.keys(POE2_GEM_DATA.gems).length).toBeGreaterThan(200);
  });
});
