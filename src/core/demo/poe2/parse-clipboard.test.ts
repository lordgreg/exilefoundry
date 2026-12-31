import { describe, expect, it } from 'vitest';
import { parsePoe2ClipboardText } from './parse-clipboard.ts';

describe('parsePoe2ClipboardText', () => {
  it('parses the evidenced rare Waystone layout, including separators and CRLF', () => {
    const [result] = parsePoe2ClipboardText(
      'Item Class: Waystones\r\nRarity: Rare\r\nSynthetic Bearings\r\nWaystone (Tier 1)\r\n--------\r\nWaystone Tier: 1\r\nRevives Available: 2 (augmented)',
    );
    expect(result).toMatchObject({ usable: true, item: {
      className: 'Waystones',
      rarity: 'Rare',
      baseType: 'Waystone (Tier 1)',
      waystoneTier: 1,
    } });
    expect(result?.diagnostics).toEqual([
      { line: 7, value: 'Revives Available: 2 (augmented)', message: 'Unsupported clipboard data; ignored.' },
    ]);
  });

  it('extracts one currency name after the evidenced currency header', () => {
    const [result] = parsePoe2ClipboardText(
      'Item Class: Stackable Currency\nRarity: Currency\nSynthetic Currency\n--------\nStack Size: 1/10',
    );
    expect(result).toMatchObject({ usable: true, item: {
      className: 'Stackable Currency',
      rarity: 'Currency',
      baseType: 'Synthetic Currency',
      stackSize: 1,
    } });
    expect(result?.item.stackSize).toBe(1);
    expect(result?.diagnostics).toEqual([]);
  });

  it('derives a Waystone tier from the evidenced base name when the property is absent', () => {
    const [result] = parsePoe2ClipboardText(
      'Item Class: Waystones\nRarity: Rare\nSynthetic Bearings\nWaystone (Tier 2)',
    );
    expect(result).toMatchObject({ usable: true, item: {
      className: 'Waystones',
      baseType: 'Waystone (Tier 2)',
      waystoneTier: 2,
    } });
    expect(result?.diagnostics.some(({ message }) =>
      message.includes('tier was not inferred'),
    )).toBe(false);
  });

  it('diagnoses unsupported headers and malformed tiers', () => {
    const [result] = parsePoe2ClipboardText(
      'Item Class: Waystones\nRarity: Rare\nSynthetic Bearings\nWaystone (Tier 1)\nWaystone Tier: one',
    );
    expect(result?.usable).toBe(true);
    expect(result?.item.waystoneTier).toBeUndefined();
    expect(result?.diagnostics).toContainEqual({
      line: 5,
      value: 'Waystone Tier: one',
      message: 'Invalid or unsupported Waystone Tier; tier omitted.',
    });
  });

  it('keeps blank-line-separated items independent', () => {
    expect(parsePoe2ClipboardText(
      'Item Class: Stackable Currency\nRarity: Currency\nSynthetic Currency\n\nItem Class: Waystones\nRarity: Rare\nSynthetic Bearings\nWaystone (Tier 1)\nWaystone Tier: 1',
    ).map(({ item, usable }) => ({ item, usable }))).toEqual([
      { item: { className: 'Stackable Currency', rarity: 'Currency', baseType: 'Synthetic Currency' }, usable: true },
      { item: { className: 'Waystones', rarity: 'Rare', baseType: 'Waystone (Tier 1)', waystoneTier: 1 }, usable: true },
    ]);
  });

  it('does not use later sections as header names', () => {
    const [result] = parsePoe2ClipboardText(
      'Item Class: Waystones\nRarity: Rare\nSynthetic Bearings\n--------\nLater Description\nWaystone Tier: 1',
    );
    expect(result?.usable).toBe(false);
    expect(result?.item).toEqual({});
    expect(result?.diagnostics.map(({ line }) => line)).toContain(6);
  });

  it('rejects duplicate class and rarity fields', () => {
    const [result] = parsePoe2ClipboardText(
      'Item Class: Waystones\nRarity: Rare\nItem Class: Waystones\nRarity: Rare\nSynthetic Bearings\nWaystone (Tier 1)',
    );
    expect(result?.usable).toBe(false);
    expect(result?.item).toEqual({});
    expect(result?.diagnostics).toContainEqual({
      line: 3,
      value: 'Item Class: Waystones',
      message: 'Expected exactly one Item Class field.',
    });
  });

  it.each(['0', '-1', '1.5', '9007199254740992', '1x'])(
    'omits malformed or unsafe tier %s',
    (tier) => {
      const [result] = parsePoe2ClipboardText(
        `Item Class: Waystones\nRarity: Rare\nSynthetic Bearings\nWaystone (Tier 1)\n--------\nWaystone Tier: ${tier}`,
      );
      expect(result?.usable).toBe(true);
      expect(result?.item.waystoneTier).toBeUndefined();
      expect(result?.diagnostics[0]?.message).toBe('Invalid or unsupported Waystone Tier; tier omitted.');
    },
  );

  it('accepts a safe positive tier without asserting a game-generation maximum', () => {
    const [result] = parsePoe2ClipboardText(
      'Item Class: Waystones\nRarity: Rare\nSynthetic Bearings\nWaystone (Tier 1)\nWaystone Tier: 17',
    );
    expect(result?.item.waystoneTier).toBe(17);
  });

  it.each([
    ['Uncut Spirit Gems', 'Uncut Spirit Gem (Level 16)'],
    ['Uncut Support Gems', 'Uncut Support Gem (Level 3)'],
    ['Uncut Skill Gems', 'Uncut Skill Gem (Level 9)'],
  ])('extracts the evidenced single-line base for %s', (itemClass, baseType) => {
    const [result] = parsePoe2ClipboardText(
      `Item Class: ${itemClass}\nRarity: Currency\n${baseType}`,
    );
    expect(result).toMatchObject({
      usable: true,
      item: { className: itemClass, baseType },
    });
  });

  it.each([
    ['Augment', 'Currency'],
    ['Crossbows', 'Magic'],
    ['Crossbows', 'Rare'],
    ['Spears', 'Magic'],
    ['Spears', 'Rare'],
    ['Bucklers', 'Magic'],
  ])('extracts supported class %s without guessing its base', (itemClass, rarity) => {
    const [result] = parsePoe2ClipboardText(
      `Item Class: ${itemClass}\nRarity: ${rarity}\nSynthetic title`,
    );
    expect(result).toMatchObject({ usable: true, item: { className: itemClass } });
    expect(result?.item.baseType).toBeUndefined();
    expect(result?.diagnostics[0]?.message).toContain('not interpreted');
  });

  it('accepts the reported rare Omen Sceptre capture and keeps its base and item level', () => {
    const [result] = parsePoe2ClipboardText(
      `Item Class: Sceptres
Rarity: Rare
Morbid Call
Omen Sceptre
--------
Spirit: 140 (augmented)
--------
Requires: Level 26, 9 (augmented) Str, 20 (augmented) Int
--------
Item Level: 41
--------
Grants Skill: Level 11 Malice
--------
{ Prefix Modifier "Burnished" (Tier: 8) — Damage, Physical, Attack }
Allies in your Presence deal 3(2-3) to 5(4-6) added Attack Physical Damage
{ Prefix Modifier "Marquess'" (Tier: 5) }
40(39-44)% increased Spirit
{ Prefix Modifier "Buzzing" (Tier: 8) — Damage, Elemental, Lightning, Attack }
Allies in your Presence deal 1 to 13(10-15) added Attack Lightning Damage
{ Suffix Modifier "of the Apt" (Tier: 4) }
20% reduced Attribute Requirements
{ Suffix Modifier "of the Hearth" (Tier: 1) — Mana }
18(18-22)% increased Mana Regeneration Rate
15% increased Light Radius
{ Suffix Modifier "of the Hydra" (Tier: 6) — Life }
Allies in your Presence Regenerate 8.1(6.1-9) Life per second`,
    );
    expect(result).toMatchObject({
      usable: true,
      item: {
        className: 'Sceptres',
        rarity: 'Rare',
        baseType: 'Omen Sceptre',
        itemLevel: 41,
      },
    });
  });

  it('accepts an unidentified rare Body Armour capture with one header line', () => {
    const [result] = parsePoe2ClipboardText(`Item Class: Body Armours
Rarity: Rare
Monastic Garb
--------
Evasion Rating: 223
Energy Shield: 69
--------
Requires: 51 Dexterity, 51 Int
--------
Item Level: 66
--------
Unidentified`);
    expect(result).toMatchObject({
      usable: true,
      item: {
        className: 'Body Armours',
        rarity: 'Rare',
        baseType: 'Monastic Garb',
        itemLevel: 66,
        baseEvasion: 223,
        baseEnergyShield: 69,
      },
    });
  });

  it('accepts an unidentified rare Gloves capture and defaults absent defences to zero', () => {
    const [result] = parsePoe2ClipboardText(`Item Class: Gloves
Rarity: Rare
Adorned Gloves
--------
Energy Shield: 43
--------
Requires: 76 Intelligence
--------
Item Level: 67
--------
Unidentified `);
    expect(result).toMatchObject({
      usable: true,
      item: {
        className: 'Gloves',
        rarity: 'Rare',
        baseType: 'Adorned Gloves',
        itemLevel: 67,
        baseArmour: 0,
        baseEvasion: 0,
        baseEnergyShield: 43,
      },
    });
  });

  it('accepts a full Magic Crossbow capture and keeps its item level', () => {
    const [result] = parsePoe2ClipboardText(
      'Item Class: Crossbows\nRarity: Magic\nFrozen Bleak Crossbow\n--------\nPhysical Damage: 27-109\nCold Damage: 33-64 (cold)\n--------\nItem Level: 77',
    );
    expect(result).toMatchObject({
      usable: true,
      item: { className: 'Crossbows', rarity: 'Magic', itemLevel: 77 },
    });
    expect(result?.item.baseType).toBeUndefined();
  });

  it('omits repeated tier values and does not accept a tier on currency', () => {
    const [repeated] = parsePoe2ClipboardText(
      'Item Class: Waystones\nRarity: Rare\nSynthetic Bearings\nWaystone (Tier 1)\nWaystone Tier: 1\nWaystone Tier: 2',
    );
    expect(repeated?.item.waystoneTier).toBeUndefined();
    expect(repeated?.diagnostics[0]?.message).toBe('Repeated Waystone Tier field; tier omitted.');

    const [currency] = parsePoe2ClipboardText(
      'Item Class: Stackable Currency\nRarity: Currency\nSynthetic Currency\nWaystone Tier: 1',
    );
    expect(currency?.item.waystoneTier).toBeUndefined();
  });

  it('diagnoses an unmatched Item Class header instead of returning an empty result', () => {
    const [result] = parsePoe2ClipboardText('Item Class: Waystones\nSynthetic Bearings');
    expect(result?.usable).toBe(false);
    expect(result?.diagnostics.some(({ message }) => message.includes('Item Class and Rarity'))).toBe(true);
  });
});
