import { describe, expect, it } from 'vitest';
import economy from '../../../generated/poe2/economy.json';
import registryReview from '../../data/poe2-registry-review.json';
import { matchPoe2StarterCandidate } from '../../filter/poe2/candidate.ts';
import { buildPoe2Preset } from '../../filter/poe2/presets.ts';
import type { Poe2ClipboardItem } from './parse-clipboard.ts';
import { parsePoe2ClipboardText } from './parse-clipboard.ts';
import {
  MINIMUM_POE2_SIMULATOR_POOL_SIZE,
  POE2_SIMULATOR_PREVIEW_ITEMS,
} from './simulator-preview-items.ts';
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
      // Anything other than ignored trailing properties (or the deliberate
      // class-only header) would mean the sample uses a layout the pinned
      // parser rejects.
      expect(
        result.diagnostics.every(
          ({ message }) =>
            message === 'Unsupported clipboard data; ignored.' ||
            message === 'Item name/base not interpreted for this class.',
        ),
      ).toBe(true);
    }
  });

  it('keeps a simulator pool large enough for varied random boards', () => {
    expect(POE2_SIMULATOR_PREVIEW_ITEMS.length).toBeGreaterThanOrEqual(
      MINIMUM_POE2_SIMULATOR_POOL_SIZE,
    );
    expect(POE2_SIMULATOR_PREVIEW_ITEMS).toHaveLength(
      POE2_SIMULATOR_SAMPLE_FIXTURES.length,
    );
    expect(
      new Set(POE2_SIMULATOR_PREVIEW_ITEMS.map(({ id }) => id)).size,
    ).toBe(POE2_SIMULATOR_PREVIEW_ITEMS.length);

    const countClasses = (classes: readonly string[]) =>
      POE2_SIMULATOR_PREVIEW_ITEMS.filter(({ itemClass }) =>
        classes.includes(itemClass),
      ).length;
    expect(countClasses(['Stackable Currency'])).toBeGreaterThanOrEqual(3);
    expect(
      countClasses([
        'Uncut Skill Gems',
        'Uncut Support Gems',
        'Uncut Spirit Gems',
      ]),
    ).toBeGreaterThanOrEqual(3);
    expect(countClasses(['Body Armours'])).toBeGreaterThanOrEqual(3);
    expect(
      countClasses(['Crossbows', 'Spears', 'Bucklers']),
    ).toBeGreaterThanOrEqual(3);
    expect(countClasses(['Waystones'])).toBeGreaterThanOrEqual(3);

    const sources = new Set(
      POE2_SIMULATOR_SAMPLE_FIXTURES.map(({ source }) => source),
    );
    expect(sources.size).toBeGreaterThanOrEqual(4);
    for (const { source, evidence } of POE2_SIMULATOR_SAMPLE_FIXTURES) {
      expect(source).toBeTruthy();
      expect(evidence.length).toBeGreaterThan(20);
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
        'Uncut Support Gems',
        'Uncut Spirit Gems',
        'Body Armours',
        'Crossbows',
        'Spears',
        'Bucklers',
        'Waystones',
      ]),
    );

    const currency = items.filter(
      ({ className }) => className === 'Stackable Currency',
    );
    expect(new Set(currency.map(({ baseType }) => baseType))).toEqual(
      new Set([
        'Orb of Transmutation',
        'Divine Orb',
        'Exalted Orb',
        'Chaos Orb',
        'Regal Orb',
        'Orb of Alchemy',
        'Orb of Annulment',
        'Orb of Chance',
        'Vaal Orb',
        'Mirror of Kalandra',
        'Greater Exalted Orb',
        'Perfect Regal Orb',
        'Scroll of Wisdom',
      ]),
    );

    const bodyArmours = items.filter(
      ({ className }) => className === 'Body Armours',
    );
    expect(new Set(bodyArmours.map(({ baseType }) => baseType))).toEqual(
      new Set([
        'Sacramental Robe',
        "Hexer's Robe",
        'Silk Robe',
        'Tattered Robe',
        'Feathered Robe',
      ]),
    );
    expect(bodyArmours.map(({ itemLevel }) => itemLevel)).toEqual([
      81, 42, 79, 1, 6, 14, 30, 60, 75,
    ]);

    const waystones = items.filter(
      ({ className }) => className === 'Waystones',
    );
    expect(waystones.map(({ waystoneTier }) => waystoneTier)).toEqual([
      1, 15, 13,
    ]);

    expect(new Set(POE2_SIMULATOR_SAMPLES).size).toBe(
      POE2_SIMULATOR_SAMPLES.length,
    );
  });

  it('binds derived blocks to pinned 0.5.0 repository data', () => {
    const reviewedBases = new Map(
      registryReview.bases.map((entry) => [entry.name, entry]),
    );
    const reviewedClasses = new Map(
      registryReview.classes.map((entry) => [entry.name, entry]),
    );
    const currencyTiers = economy.tiers.currency as Record<string, number>;
    const evidencedBodyBases = new Set([
      'Sacramental Robe',
      "Hexer's Robe",
      'Tattered Robe',
      'Feathered Robe',
    ]);

    for (const fixture of POE2_SIMULATOR_SAMPLE_FIXTURES) {
      if (fixture.source === 'owner-target-clipboard') continue;
      const item = sampleItem(fixture.text);

      if (fixture.source === 'pinned-registry-base') {
        expect(reviewedBases.get(item.baseType ?? '')).toMatchObject({
          clientLoad: 'accepted',
        });
      }

      if (fixture.source === 'pinned-economy-currency') {
        // These names are pinned by the economy feed, not by a client probe.
        expect(currencyTiers[item.baseType ?? '']).toBeTypeOf('number');
        expect(fixture.evidence).toContain('not a client-load probe');
      }

      if (fixture.source === 'pinned-gem-material') {
        expect(reviewedClasses.get(item.className ?? '')).toMatchObject({
          clientLoad: 'accepted',
        });
        expect(item.baseType).toMatch(
          /^Uncut (Skill|Support|Spirit) Gem \(Level \d+\)$/,
        );
      }

      if (fixture.source === 'pinned-class-layout') {
        expect(reviewedClasses.get(item.className ?? '')).toMatchObject({
          clientLoad: 'accepted',
        });
        expect(item.baseType).toBeUndefined();
      }

      if (fixture.source === 'pinned-layout-variant') {
        expect(evidencedBodyBases.has(item.baseType ?? '')).toBe(true);
        expect(fixture.evidence).toContain('not a client capture');
      }

      if (fixture.source === 'pinned-build-equipment') {
        const [classLine, rarityLine, , baseType] =
          fixture.text.split('\n');
        expect(classLine).toBe('Item Class: Body Armours');
        expect(rarityLine).toBe('Rarity: Rare');
        expect(baseType).toBe(item.baseType);
      }

      if (fixture.source === 'pinned-waystone-tier') {
        expect(item.baseType).toBe(`Waystone (Tier ${item.waystoneTier})`);
        // The owner capture records the pinned examples at 1, 13 and 15.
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
      ['Chaos Orb', 'BaseType'],
      ['Regal Orb', 'BaseType'],
      ['Orb of Alchemy', 'BaseType'],
      ['Orb of Annulment', 'BaseType'],
      ['Orb of Chance', 'BaseType'],
      ['Vaal Orb', 'BaseType'],
      ['Mirror of Kalandra', 'BaseType'],
      ['Greater Exalted Orb', 'BaseType'],
      ['Perfect Regal Orb', 'BaseType'],
      ['Scroll of Wisdom', 'BaseType'],
      ['Uncut Skill Gem (Level 6)', 'Class'],
      ['Uncut Skill Gem (Level 9)', 'Class'],
      ['Uncut Skill Gem (Level 14)', 'Class'],
      ['Uncut Skill Gem (Level 20)', 'Class'],
      ['Uncut Support Gem (Level 1)', 'Class'],
      ['Uncut Support Gem (Level 3)', 'Class'],
      ['Uncut Spirit Gem (Level 16)', 'Class'],
      ['Sacramental Robe', 'Class'],
      ["Hexer's Robe", 'Class'],
      ['Silk Robe', 'Class'],
      ['Tattered Robe', 'Class'],
      ['Feathered Robe', 'Class'],
      ['Waystone (Tier 1)', 'Class'],
      ['Waystone (Tier 13)', 'Class'],
      ['Waystone (Tier 15)', 'Class'],
      ['Crossbows', 'Class'],
      // The crossbow campaign preset has no rule for these offhand/weapon
      // classes, so they reach the authored fallback.
      ['Spears', 'fallback'],
      ['Bucklers', 'fallback'],
    ]);

    for (const { text } of POE2_SIMULATOR_SAMPLE_FIXTURES) {
      const item = sampleItem(text);
      const result = matchPoe2StarterCandidate(campaign, item);
      if (!result.ok || !result.match) {
        throw new Error('Sample did not evaluate against the offline preset.');
      }
      expect(['Show', 'Hide']).toContain(result.match.action);
      const rule = campaign.rules[result.match.ruleIndex]!;
      const expected = expectedCondition.get(
        item.baseType ?? item.className ?? '',
      );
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
    // The preset ends in an unconditional fallback, so these assertions pin
    // the winning rule, not in-game visibility.
  });
});
