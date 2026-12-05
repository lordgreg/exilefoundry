import { describe, expect, it } from 'vitest';
import registryReview from '../../../../docs/poe2/registry-review.json';
import sparkDraft from '../../../poe2/builds/seeds/spark-sorceress-chronomancer-draft.json';
import { matchPoe2StarterCandidate } from '../../filter/poe2/candidate.ts';
import { buildPoe2Preset } from '../../filter/poe2/presets.ts';
import type { Poe2ClipboardItem } from './parse-clipboard.ts';
import { parsePoe2ClipboardText } from './parse-clipboard.ts';
import {
  POE2_SIMULATOR_SAMPLE_FIXTURES,
  POE2_SIMULATOR_SAMPLES,
} from './simulator-samples.ts';

function parseSingleSample(text: string) {
  const results = parsePoe2ClipboardText(text);
  expect(results).toHaveLength(1);
  return results[0]!;
}

function sampleItem(text: string): Poe2ClipboardItem {
  const results = parsePoe2ClipboardText(text);
  const result = results[0];
  if (results.length !== 1 || !result?.usable) {
    throw new Error('Expected exactly one usable simulator sample block.');
  }
  return result.item;
}

describe('PoE 2 simulator samples', () => {
  it('preserves the four owner blocks first and parses every block as one usable item', () => {
    expect(POE2_SIMULATOR_SAMPLES).toHaveLength(
      POE2_SIMULATOR_SAMPLE_FIXTURES.length,
    );
    expect(
      POE2_SIMULATOR_SAMPLE_FIXTURES.filter(
        ({ source }) => source === 'owner-target-clipboard',
      ),
    ).toHaveLength(4);
    expect(
      POE2_SIMULATOR_SAMPLE_FIXTURES.slice(0, 4).every(
        ({ source }) => source === 'owner-target-clipboard',
      ),
    ).toBe(true);

    for (const fixture of POE2_SIMULATOR_SAMPLE_FIXTURES) {
      const result = parseSingleSample(fixture.text);
      expect(result.usable).toBe(true);
      expect(result.item.className).toBeTruthy();
      expect(result.item.rarity).toBeTruthy();
      expect(result.item.baseType ?? result.item.className).toBeTruthy();
      // Anything other than ignored trailing properties would mean the
      // sample itself uses a header layout the pinned parser rejects.
      expect(
        result.diagnostics.every(
          ({ message }) => message === 'Unsupported clipboard data; ignored.',
        ),
      ).toBe(true);
    }
  });

  it('covers distinct pinned categories, bases and waystone tiers', () => {
    const items = POE2_SIMULATOR_SAMPLE_FIXTURES.map(({ text }) =>
      sampleItem(text),
    );
    expect(new Set(items.map(({ className }) => className))).toEqual(
      new Set([
        'Stackable Currency',
        'Uncut Skill Gems',
        'Body Armours',
        'Waystones',
      ]),
    );

    const currency = items.filter(
      ({ className }) => className === 'Stackable Currency',
    );
    expect(new Set(currency.map(({ baseType }) => baseType))).toEqual(
      new Set(['Orb of Transmutation', 'Divine Orb', 'Exalted Orb']),
    );

    const bodyArmours = items.filter(
      ({ className }) => className === 'Body Armours',
    );
    expect(new Set(bodyArmours.map(({ baseType }) => baseType))).toEqual(
      new Set(['Sacramental Robe', "Hexer's Robe", 'Silk Robe']),
    );
    expect(bodyArmours.map(({ itemLevel }) => itemLevel)).toEqual([
      81, 42, 79,
    ]);

    const waystones = items.filter(
      ({ className }) => className === 'Waystones',
    );
    expect(waystones.map(({ waystoneTier }) => waystoneTier)).toEqual([1, 15]);

    expect(new Set(POE2_SIMULATOR_SAMPLES).size).toBe(
      POE2_SIMULATOR_SAMPLES.length,
    );
  });

  it('binds derived blocks to pinned 0.5.0 repository data', () => {
    const reviewedBases = new Map(
      registryReview.bases.map((entry) => [entry.name, entry]),
    );
    const bodyArmour = sparkDraft.equipment.find(
      ({ slot }) => slot === 'bodyArmour',
    );
    expect(bodyArmour).toBeDefined();

    for (const fixture of POE2_SIMULATOR_SAMPLE_FIXTURES) {
      if (fixture.source === 'owner-target-clipboard') continue;
      const item = sampleItem(fixture.text);

      if (fixture.source === 'pinned-registry-base') {
        expect(reviewedBases.get(item.baseType ?? '')).toMatchObject({
          clientLoad: 'accepted',
        });
      }

      if (fixture.source === 'pinned-build-equipment') {
        const [classLine, rarityLine, displayName, baseType] =
          fixture.text.split('\n');
        expect(classLine).toBe('Item Class: Body Armours');
        expect(rarityLine).toBe('Rarity: Rare');
        expect(baseType).toBe(item.baseType);
        expect(bodyArmour?.item).toContain(
          `${displayName} (${item.baseType})`,
        );
        expect(bodyArmour?.notes).toContain(`level ${item.itemLevel}`);
      }

      if (fixture.source === 'pinned-waystone-tier') {
        expect(item.baseType).toBe(`Waystone (Tier ${item.waystoneTier})`);
        // docs/poe2/clipboard.md records the pinned examples at 1, 13 and 15.
        expect([1, 13, 15]).toContain(item.waystoneTier);
      }
    }
  });

  it('maps every sample to the authored offline preset rule without claiming client visibility', () => {
    const campaign = buildPoe2Preset({
      mode: 'family',
      familyId: 'crossbow',
      phase: 'campaign',
      strictness: 'soft',
    });
    const expectedCondition = new Map<
      string,
      'BaseType' | 'Class' | 'fallback'
    >([
      ['Orb of Transmutation', 'BaseType'],
      ['Divine Orb', 'BaseType'],
      ['Exalted Orb', 'BaseType'],
      ['Uncut Skill Gem (Level 6)', 'Class'],
      ['Sacramental Robe', 'fallback'],
      ["Hexer's Robe", 'fallback'],
      ['Silk Robe', 'fallback'],
      ['Waystone (Tier 1)', 'Class'],
      ['Waystone (Tier 15)', 'Class'],
    ]);

    for (const { text } of POE2_SIMULATOR_SAMPLE_FIXTURES) {
      const item = sampleItem(text);
      const result = matchPoe2StarterCandidate(campaign, item);
      if (!result.ok || !result.match) {
        throw new Error('Sample did not evaluate against the offline preset.');
      }
      expect(result.match.action).toBe('Show');
      const rule = campaign.rules[result.match.ruleIndex]!;
      const expected = expectedCondition.get(item.baseType ?? '');
      expect(expected).toBeDefined();
      if (expected === 'fallback') {
        expect(rule.conditions).toEqual([]);
      } else {
        expect(rule.conditions).toContainEqual({
          condition: expected,
          operator: '==',
          value: expected === 'Class' ? item.className : item.baseType,
        });
      }
    }
    // The starter preset is Show-only and ends in an unconditional fallback,
    // so these assertions pin the winning rule, not in-game visibility.
  });
});
