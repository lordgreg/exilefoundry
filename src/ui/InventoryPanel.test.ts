import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { GearItem } from '../core/builds/types.ts';
import InventoryPanel, {
  ItemTooltipContent,
  uniqueNameForItem,
  type InventoryDisplayItem,
} from './InventoryPanel.tsx';

function renderItemTooltip(item: InventoryDisplayItem, uniqueName?: string) {
  return renderToStaticMarkup(
    createElement(ItemTooltipContent, { item, slotLabel: item.slot, uniqueName }),
  );
}

describe('InventoryPanel gear tooltip labels', () => {
  it('resolves canonical unique identity by canonical slot and exact base type', () => {
    const item: GearItem = {
      slot: 'Weapon 1',
      base: 'Blood Sceptre',
      mods: [],
      budget: 'trade',
      ilvl: 86,
      rarity: 'UNIQUE',
    };
    const uniques = [{
      displayName: 'Cerberus Limb',
      slot: 'weapon',
      baseType: 'Blood Sceptre',
    }];

    expect(uniqueNameForItem(item, uniques)).toBe('Cerberus Limb');
    expect(uniqueNameForItem({ ...item, base: 'Sambar Sceptre' }, uniques)).toBeUndefined();
    expect(uniqueNameForItem({ ...item, slot: 'Weapon 2' }, uniques)).toBeUndefined();
  });

  it('identifies generic rare gear as a recommendation, not an actual drop', () => {
    const html = renderItemTooltip({
      slot: 'Helmet',
      base: 'Hubris Circlet',
      mods: ['+80 to maximum Life'],
      budget: 'trade',
      ilvl: 86,
      rarity: 'RARE',
    });

    expect(html).toContain('Build gear recommendation');
    expect(html).not.toContain('Gate-tested target');
    expect(html).toContain('Hubris Circlet');
    expect(html).toContain('+80 to maximum Life');
    expect(html).toContain('Rare item');
    expect(html).toContain('Helmet · item level 86 · trade');
  });

  it('shows a canonical unique name only when its slot and base match', () => {
    const html = renderItemTooltip({
      slot: 'Weapon 1',
      base: 'Blood Sceptre',
      mods: ['(70-100)% increased Spell Damage'],
      budget: 'ssf-week1',
      ilvl: 82,
      rarity: 'UNIQUE',
    }, 'Doryani’s Catalyst');

    expect(html).toContain('Suggested unique');
    expect(html).toContain('Doryani’s Catalyst');
    expect(html).toContain('Blood Sceptre');
    expect(html).toContain('(70-100)% increased Spell Damage');
  });

  it('does not present a pinnacle-only unique as a measured earlier-checkpoint item', () => {
    const item: GearItem = {
      slot: 'Weapon 1',
      base: 'Blood Sceptre',
      mods: [],
      budget: 'trade',
      ilvl: 86,
      rarity: 'UNIQUE',
    };
    const uniques = [{
      displayName: 'Doryani’s Catalyst',
      slot: 'weapon',
      baseType: 'Blood Sceptre',
      from: 'pinnacle' as const,
    }];

    expect(uniqueNameForItem(item, uniques, 'maps-red')).toBeUndefined();
    expect(uniqueNameForItem(item, uniques, 'pinnacle')).toBe('Doryani’s Catalyst');
  });

  it('does not infer a unique name from the base alone', () => {
    const html = renderItemTooltip({
      slot: 'Weapon 1',
      base: 'Blood Sceptre',
      mods: ['(70-100)% increased Spell Damage'],
      budget: 'ssf-week1',
      ilvl: 82,
      rarity: 'UNIQUE',
    });

    expect(html).toContain('Suggested unique');
    expect(html).not.toContain('Doryani’s Catalyst');
    expect(html).toContain('Blood Sceptre');
    expect(html).toContain('(70-100)% increased Spell Damage');
  });

  it('keeps the PoE 1 slot, item level and budget line', () => {
    const html = renderItemTooltip({
      slot: 'Helmet',
      base: 'Hubris Circlet',
      mods: [],
      budget: 'trade',
      ilvl: 86,
      rarity: 'RARE',
    });

    expect(html).toContain('Helmet · item level 86 · trade');
  });

  it('omits a PoE 1 budget band that is absent instead of printing undefined', () => {
    const html = renderItemTooltip({
      slot: 'Helmet',
      base: 'Hubris Circlet',
      mods: [],
      ilvl: 86,
      rarity: 'RARE',
    });

    expect(html).toContain('Helmet · item level 86');
    expect(html).not.toContain('undefined');
  });

  it('labels rarity and exact source requirements without fabricating missing data', () => {
    const html = renderItemTooltip({
      slot: 'Body Armour',
      base: "Hexer's Robe",
      mods: ['+80 to maximum Life'],
      rarity: 'RARE',
      ilvl: 42,
      requirements: 'Level 38, 42 Str, 42 Int',
    });

    expect(html).toContain('Rare item');
    expect(html).toContain('Body Armour · item level 42 · requires Level 38, 42 Str, 42 Int');
    const withoutRequirements = renderItemTooltip({
      slot: 'Body Armour',
      base: "Hexer's Robe",
      mods: [],
      rarity: 'RARE',
    });
    expect(withoutRequirements).toContain('Rare item');
    expect(withoutRequirements).toContain('Body Armour');
    expect(withoutRequirements).not.toContain('requires');
  });

  it('renders only authored set I by default with two synchronized switch controls and no demo equipment', () => {
    const gear = [
      ['Weapon 1', 'Rusted Sword'], ['Weapon 2', 'Splintered Tower Shield'],
      ['Weapon 1 Swap', 'Short Bow'], ['Weapon 2 Swap', 'Broadhead Arrow Quiver'],
      ['Helmet', 'Iron Hat'],
    ].map(([slot, base]) => ({ slot: slot!, base: base!, mods: [], budget: 'authored', ilvl: 1 }));
    const markup = renderToStaticMarkup(createElement(InventoryPanel, { gear }));
    expect(markup).toContain('Rusted Sword');
    expect(markup).toContain('Splintered Tower Shield');
    expect(markup).toContain('Iron Hat');
    expect(markup).not.toContain('Short Bow');
    expect(markup).not.toContain('Demo configuration');
    expect(markup.match(/aria-label="Switch to weapon set 1" aria-pressed="true"/g)).toHaveLength(2);
    expect(markup.match(/aria-label="Switch to weapon set 2" aria-pressed="false"/g)).toHaveLength(2);
  });

  it('opens on authored set II when set I has no weapon gear', () => {
    const gear = [
      ['Weapon 1 Swap', 'Crone Knife'], ['Weapon 2 Swap', 'Crone Knife'],
    ].map(([slot, base]) => ({ slot: slot!, base: base!, mods: [], budget: 'authored', ilvl: 1 }));
    const markup = renderToStaticMarkup(createElement(InventoryPanel, { game: 'poe2', gear }));
    expect(markup).toContain('Weapon set II');
    expect(markup).toContain('Crone Knife');
    expect(markup).not.toContain('No equipment authored for this set at this checkpoint.');
    expect(markup.match(/aria-label="Switch to weapon set 1" aria-pressed="false"/g)).toHaveLength(2);
    expect(markup.match(/aria-label="Switch to weapon set 2" aria-pressed="true"/g)).toHaveLength(2);
  });

  it('keeps the PoE 1 sheet structure, flasks and jewels', () => {
    const markup = renderToStaticMarkup(createElement(InventoryPanel, {
      gear: [
        {
          slot: 'Helmet',
          base: 'Hubris Circlet',
          mods: ['+80 to maximum Life'],
          budget: 'trade',
          ilvl: 86,
          rarity: 'UNIQUE',
        },
        {
          slot: 'Jewel 2',
          base: 'Cobalt Jewel',
          mods: ['+10% to Critical Strike Multiplier'],
          budget: 'trade',
          ilvl: 80,
          rarity: 'RARE',
        },
      ],
      flasks: [{ slot: 'life' as const, name: 'Divine Life Flask', note: 'Bleed immunity' }],
      uniques: [{ displayName: 'Cerberus Limb', slot: 'helmet', baseType: 'Hubris Circlet' }],
    }));

    expect(markup).toContain('Inventory');
    expect(markup).toContain('budget gear');
    expect(markup).toContain('Hubris Circlet');
    expect(markup).toContain('+80 to maximum Life');
    expect(markup).toContain('Flask 1');
    expect(markup).toContain('Divine Life Flask');
    expect(markup).toContain('Jewels socketed');
    expect(markup).toContain('Cobalt Jewel');
    expect(markup).toContain('grid-template-areas');
  });

  it('uses labelled generated art instead of a broken image for PoE 2 gear', () => {
    const markup = renderToStaticMarkup(createElement(InventoryPanel, {
      game: 'poe2',
      gear: [{
        slot: 'Body Armour',
        base: 'Rare Energy Shield Body Armour',
        mods: ['+20 to maximum Energy Shield'],
        rarity: 'NORMAL',
        budget: 'authored',
        ilvl: 1,
      }],
    }));

    expect(markup).toContain('data-art-key="body-es"');
    expect(markup).toContain('/assets/ai/body-es.webp');
    expect(markup).toContain('AI generated');
    expect(markup).not.toContain('__poe1-icons');
  });
});
