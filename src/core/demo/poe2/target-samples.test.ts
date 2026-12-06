import { describe, expect, it } from 'vitest';
import { parsePoe2ClipboardText } from './parse-clipboard.ts';
import { poe2CandidateHeader } from '../../filter/poe2/starter.ts';
import { preparePoe2StarterFilter } from '../../filter/poe2/starter.ts';
import { matchPoe2StarterCandidate } from '../../filter/poe2/candidate.ts';
import { buildPoe2Preset } from '../../filter/poe2/presets.ts';
import { themeColors } from '../../filter/themes.ts';

/**
 * Actual owner clipboard blocks from Steam/Proton, target build `26744644`,
 * client `0.5.5h`, captured 2026-12-02. These are parser/matcher fixtures only:
 * they do not prove in-game visibility or every property mapping.
 */
const CURRENCY = `Item Class: Stackable Currency
Rarity: Currency
Orb of Transmutation
--------
Stack Size: 22/40
--------
Upgrades a Normal item to a Magic item with 1 modifier
--------
Right click this item then left click a normal item to apply it.
Shift click to unstack.`;

const GEM = `Item Class: Uncut Skill Gems
Rarity: Currency
Uncut Skill Gem (Level 6)
--------
Creates a Skill Gem or Level an existing gem to level 6
--------
Right Click to engrave a Skill Gem.`;

const GEAR = `Item Class: Body Armours
Rarity: Rare
Honour Shroud
Sacramental Robe
--------
Energy Shield: 449 (augmented)
--------
Requires: Level 75, 121 Int
--------
Item Level: 81
--------
36% increased Armour, Evasion and Energy Shield (rune)`;

const WAYSTONE = `Item Class: Waystones
Rarity: Normal
Waystone (Tier 1)
--------
Revives Available: 5
--------
Item Level: 80
--------
Can be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.`;

const campaign = buildPoe2Preset({
  mode: 'family',
  familyId: 'crossbow',
  phase: 'campaign',
  strictness: 'soft',
});
const prepared = preparePoe2StarterFilter(
  { mode: 'family', familyId: 'crossbow', phase: 'campaign', strictness: 'soft' },
  [],
  poe2CandidateHeader('test', 'test', { phase: 'campaign', strictness: 'soft' }),
);

function parseOne(text: string) {
  const [result] = parsePoe2ClipboardText(text);
  if (!result) throw new Error('sample did not parse');
  return result;
}

describe('actual target clipboard samples', () => {
  it('carries the campaign phase and stage notes in the candidate header', () => {
    expect(prepared.ok).toBe(true);
    if (!prepared.ok) return;
    const header = prepared.text.split('\n\n')[0]!.split('\n');
    expect(header).toEqual(expect.arrayContaining([
      '# Build-specific loot filter - local candidate',
      '# Phase: Campaign - Soft',
      '# Campaign stages: quest items and uncut gems always shown - gear gates rise with strictness',
    ]));
    expect(header.length).toBeLessThanOrEqual(16);
  });

  it('parses currency, gem, gear and a Normal Waystone', () => {
    expect(parseOne(CURRENCY)).toMatchObject({
      usable: true,
      item: {
        className: 'Stackable Currency',
        baseType: 'Orb of Transmutation',
      },
    });
    expect(parseOne(GEM)).toMatchObject({
      usable: true,
      item: {
        className: 'Uncut Skill Gems',
        baseType: 'Uncut Skill Gem (Level 6)',
      },
    });
    expect(parseOne(GEAR)).toMatchObject({
      usable: true,
      item: {
        className: 'Body Armours',
        baseType: 'Sacramental Robe',
      },
    });
    expect(parseOne(WAYSTONE)).toMatchObject({
      usable: true,
      item: {
        className: 'Waystones',
        baseType: 'Waystone (Tier 1)',
        waystoneTier: 1,
      },
    });
  });

  it('evaluates the parsed fields with the campaign preset', () => {
    expect(prepared.ok).toBe(true);
    if (!prepared.ok) return;
    const currency = matchPoe2StarterCandidate(
      campaign,
      parseOne(CURRENCY).item,
    );
    expect(currency.match?.ruleIndex).toBe(
      campaign.rules.findIndex(
        ({ conditions }) => conditions[0]?.value === 'Orb of Transmutation',
      ),
    );
    expect(currency.match?.action).toBe('Show');
    const currencyStyles = campaign.rules[currency.match!.ruleIndex]!.styles;
    const expectedCurrencyColors = themeColors('rarity', 'currency');
    expect(currencyStyles).toContainEqual({
      action: 'SetTextColor',
      values: expectedCurrencyColors.textColor,
    });
    expect(currencyStyles).toContainEqual({
      action: 'SetBorderColor',
      values: expectedCurrencyColors.borderColor,
    });
    expect(currencyStyles).toContainEqual({
      action: 'SetBackgroundColor',
      values: expectedCurrencyColors.backgroundColor,
    });

    expect(
      matchPoe2StarterCandidate(campaign, parseOne(GEM).item).match?.ruleIndex,
    ).toBe(
      campaign.rules.findIndex(
        ({ conditions }) => valuesOf(conditions) === 'Uncut Skill Gems',
      ),
    );
    const gear = matchPoe2StarterCandidate(campaign, parseOne(GEAR).item);
    expect(gear.match?.action).toBe('Hide');
    expect(campaign.rules[gear.match!.ruleIndex]!.conditions).toContainEqual({
      condition: 'Class',
      operator: '==',
      value: 'Body Armours',
    });
    expect(
      matchPoe2StarterCandidate(campaign, parseOne(WAYSTONE).item).match
        ?.ruleIndex,
    ).toBe(
      campaign.rules.findIndex(
        ({ conditions }) => valuesOf(conditions) === 'Waystones',
      ),
    );
  });
});

function valuesOf(
  conditions: readonly { value: string | number }[],
): string | number | undefined {
  return conditions[0]?.value;
}
