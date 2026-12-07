import { describe, expect, it } from 'vitest';
import grimPillars from '../../builds-poe2/grim-pillars-spell-totem-oracle.json';
import {
  POE2_GEM_DATA,
  poe2GemFact,
  poe2GemFacts,
} from './poe2-gems.ts';

interface GuideStep {
  gems?: { gems: (string | { name: string })[] }[];
}

function guideGemNames(): { name: string; role: 'main' | 'link' }[] {
  const steps = grimPillars.steps as unknown as Record<string, { sub?: GuideStep[] }>;
  const result: { name: string; role: 'main' | 'link' }[] = [];
  for (const root of Object.values(steps)) {
    for (const step of root.sub ?? []) {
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
  return result;
}

describe('PoE 2 gem metadata', () => {
  it('covers every gem name used by the pinned guide', () => {
    for (const { name, role } of guideGemNames()) {
      expect(poe2GemFact(name, role), `${name} (${role})`).toBeDefined();
    }
  });

  it('resolves the pinned role-specific variant', () => {
    expect(poe2GemFact('Unleash', 'link')?.kind).toBe('support');
    expect(poe2GemFact('Unleash', 'main')?.kind).toBe('skill');
    expect(poe2GemFact('Contagion', 'main')?.kind).toBe('skill');
    expect(poe2GemFact('Grim Pillars', 'link')?.kind).toBe('skill');
  });

  it('derives the PoE 1 palette from the highest attribute weight', () => {
    expect(poe2GemFact('Contagion')?.colour).toBe('blue');
    expect(poe2GemFact('Volcano')?.colour).toBe('red');
    expect(poe2GemFact('Swift Affliction I')?.colour).toBe('green');
    expect(poe2GemFact('Grim Pillars')?.colour).toBe('white');
    expect(poe2GemFact('Volcano')?.attribute).toBe('Strength / Intelligence');
  });

  it('keeps the pinned 0.5.0 alias and source record', () => {
    expect(poe2GemFact('Blood Magic')?.sourceName).toBe('Lifetap');
    expect(poe2GemFacts('Interlude III')[0]?.sourceName).toBe('Remnant Potency III');
  });

  it('returns no facts for an unknown name', () => {
    expect(poe2GemFact('Not A Real Gem')).toBeUndefined();
    expect(poe2GemFacts('Not A Real Gem')).toEqual([]);
  });

  it('records the pinned provenance and guide scope', () => {
    expect(POE2_GEM_DATA.source.repository).toBe('PathOfBuildingCommunity/PathOfBuilding-PoE2');
    expect(POE2_GEM_DATA.source.commit).toMatch(/^[a-f0-9]{40}$/);
    expect(POE2_GEM_DATA.source.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(Object.keys(POE2_GEM_DATA.gems)).toHaveLength(64);
  });
});
