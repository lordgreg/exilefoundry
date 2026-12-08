import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { POE2_GEM_DATA, poe2GemFact, poe2GemFacts } from './poe2-gems.ts';

interface GuideStep {
  gems?: { gems: (string | { name: string })[] }[];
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
    for (const { name, role } of guideGemNames()) {
      expect(poe2GemFact(name, role), `${name} (${role})`).toBeDefined();
    }
  });

  it('resolves the role-specific variant', () => {
    expect(poe2GemFact('Unleash', 'link')?.kind).toBe('support');
    expect(poe2GemFact('Unleash', 'main')?.kind).toBe('skill');
    expect(poe2GemFact('Contagion', 'main')?.kind).toBe('skill');
    expect(poe2GemFact('Grim Pillars', 'link')?.kind).toBe('skill');
  });

  it('keeps the game colour and attribute for hybrid gems', () => {
    expect(poe2GemFact('Contagion')?.colour).toBe('blue');
    expect(poe2GemFact('Volcano')?.colour).toBe('white');
    expect(poe2GemFact('Swift Affliction I')?.colour).toBe('green');
    expect(poe2GemFact('Grim Pillars')?.colour).toBe('white');
    expect(poe2GemFact('Volcano')?.attribute).toBe('Strength / Intelligence');
  });

  it('keeps the guide alias and the source record name', () => {
    expect(poe2GemFact('Blood Magic')?.sourceName).toBe('Lifetap');
    expect(poe2GemFacts('Interlude III')[0]?.sourceName).toBe('Remnant Potency III');
    expect(poe2GemFacts("Morrigan's Insight")[0]?.sourceName).toBe("Mórrigan's Insight");
    expect(poe2GemFact('Skeletal Warrior Minion')?.sourceName).toBe('Skeletal Warrior');
  });

  it('returns no facts for an unknown name', () => {
    expect(poe2GemFact('Not A Real Gem')).toBeUndefined();
    expect(poe2GemFacts('Not A Real Gem')).toEqual([]);
  });

  it('records the pinned 0.5.5 provenance', () => {
    expect(POE2_GEM_DATA.source.repository).toBe('repoe-fork/poe2');
    expect(POE2_GEM_DATA.source.commit).toMatch(/^[a-f0-9]{40}$/);
    expect(POE2_GEM_DATA.source.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(POE2_GEM_DATA.gameVersion).toBe('0.5.5');
    expect(Object.keys(POE2_GEM_DATA.gems).length).toBeGreaterThan(250);
  });
});
