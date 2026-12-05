// @vitest-environment happy-dom
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Poe2GuideInventory, {
  POE2_INVENTORY_AREAS,
  POE2_INVENTORY_MOBILE_AREAS,
} from './Poe2GuideInventory.tsx';
import type { Poe2DecodedBuild } from '../../core/poe2/pob-code.ts';

/** Row/column of a named area in a CSS `grid-template-areas` string. */
function areaPosition(areas: string, name: string): { row: number; column: number } | undefined {
  const rows = areas
    .trim()
    .split('\n')
    .map((line) => line.trim().replace(/^"|"$/g, '').trim().split(/\s+/));
  for (const [row, cells] of rows.entries()) {
    const column = cells.indexOf(name);
    if (column >= 0) return { row, column };
  }
  return undefined;
}

const decoded: Poe2DecodedBuild = {
  className: 'Sorceress',
  level: 42,
  ascendClassName: 'Chronomancer',
  skills: [],
  items: [
    { id: '1', rarity: 'RARE', name: "Hexer's Robe", modifiers: ['+80 to maximum Life'] },
    { id: '2', rarity: 'RARE', name: 'Linen Belt', modifiers: ['+80 to maximum Life'] },
    { id: '3', rarity: 'RARE', name: 'Satin Gloves', modifiers: ['+24% to Cold Resistance'] },
    { id: '4', rarity: 'RARE', name: 'Silk Slippers', modifiers: ['+24% to Fire Resistance'] },
  ],
  slots: [
    { name: 'Body Armour', itemId: '1' },
    { name: 'Belt', itemId: '2' },
    { name: 'Gloves', itemId: '3' },
    { name: 'Boots', itemId: '4' },
  ],
};

describe('PoE 2 inventory sheet layout', () => {
  it('places the belt directly below body armour, with gloves and boots beside it', () => {
    const body = areaPosition(POE2_INVENTORY_AREAS, 'body');
    const belt = areaPosition(POE2_INVENTORY_AREAS, 'belt');
    const gloves = areaPosition(POE2_INVENTORY_AREAS, 'gloves');
    const boots = areaPosition(POE2_INVENTORY_AREAS, 'boots');
    expect(body).toBeDefined();
    expect(belt).toEqual({ row: body!.row + 1, column: body!.column });
    expect(gloves?.row).toBe(belt?.row);
    expect(boots?.row).toBe(belt?.row);
    expect(gloves!.column).toBeLessThan(belt!.column);
    expect(boots!.column).toBeGreaterThan(belt!.column);
  });

  it('keeps the same gloves/belt/boots order on the mobile grid', () => {
    const belt = areaPosition(POE2_INVENTORY_MOBILE_AREAS, 'belt');
    const gloves = areaPosition(POE2_INVENTORY_MOBILE_AREAS, 'gloves');
    const boots = areaPosition(POE2_INVENTORY_MOBILE_AREAS, 'boots');
    expect(gloves?.row).toBe(belt?.row);
    expect(boots?.row).toBe(belt?.row);
    expect(gloves!.column).toBeLessThan(belt!.column);
    expect(boots!.column).toBeGreaterThan(belt!.column);
  });

  it('renders measured items in their semantic slots', () => {
    const markup = renderToStaticMarkup(createElement(Poe2GuideInventory, { build: decoded }));
    expect(markup).toContain('Hexer&#x27;s Robe');
    expect(markup).toContain('Linen Belt');
    expect(markup).toContain('Satin Gloves');
    expect(markup).toContain('Silk Slippers');
    expect(markup).toContain('grid-area:body');
    expect(markup).toContain('grid-area:belt');
    expect(markup).toContain('grid-area:gloves');
    expect(markup).toContain('grid-area:boots');
  });
});
