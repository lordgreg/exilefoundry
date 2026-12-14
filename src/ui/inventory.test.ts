import { describe, expect, it } from 'vitest';
import type { GearItem } from '../core/builds/types.ts';
import { INVENTORY_AREAS, INVENTORY_COLUMNS, INVENTORY_ROWS, inventoryArea, splitGear, weaponSetSlots } from './inventory.ts';

function item(slot: string, base = 'Test Base'): GearItem {
  return { slot, base, mods: ['+1 to Life'], budget: 'test', ilvl: 1 };
}

describe('inventory layout', () => {
  it('uses the approved rectangular spans in one equipment grid', () => {
    const rows = [...INVENTORY_AREAS.matchAll(/"([^"]+)"/g)].map(match => match[1]!.split(' '));
    expect(rows).toHaveLength(INVENTORY_ROWS);
    expect(rows.every(row => row.length === INVENTORY_COLUMNS)).toBe(true);
    const dimensions = { weapon: [2, 4], offhand: [2, 4], helmet: [2, 2],
      body: [2, 3], gloves: [2, 2], boots: [2, 2], belt: [2, 1],
      amulet: [1, 1], ring1: [1, 1], ring2: [1, 1] };
    for (const [area, [width, height]] of Object.entries(dimensions)) {
      const positions = rows.flatMap((row, y) => row.flatMap((cell, x) => cell === area ? [[x, y]] : []));
      const xs = positions.map(([x]) => x!);
      const ys = positions.map(([, y]) => y!);
      expect(Math.max(...xs) - Math.min(...xs) + 1, area).toBe(width);
      expect(Math.max(...ys) - Math.min(...ys) + 1, area).toBe(height);
      expect(positions.length, area).toBe(width! * height!);
    }
    expect(rows[3]).toEqual(['weapon', 'weapon', 'ring1', 'body', 'body', 'ring2', 'offhand', 'offhand']);
    expect(rows[5]).toEqual(['.', 'gloves', 'gloves', 'belt', 'belt', 'boots', 'boots', '.']);
  });

  it('maps PoB Weapon 2 to the offhand cell', () => {
    // A shield or quiver is Weapon 2 in PoB; looking for "Shield" is what made
    // the summoner's shield disappear from the page.
    expect(inventoryArea('Weapon 1')).toBe('weapon');
    expect(inventoryArea('Weapon 2')).toBe('offhand');
    expect(inventoryArea('Body Armour')).toBe('body');
    expect(inventoryArea('Shield')).toBeUndefined();
  });

  it('switches both hands between explicit equipment sets without conflating offhands', () => {
    const { bySlot } = splitGear([
      item('Weapon 1', 'Wand'), item('Weapon 2', 'Focus'),
      item('Weapon 1 Swap', 'Bow'), item('Weapon 2 Swap', 'Quiver'),
    ]);
    expect(weaponSetSlots(1).map(slot => bySlot.get(slot)?.base)).toEqual(['Wand', 'Focus']);
    expect(weaponSetSlots(2).map(slot => bySlot.get(slot)?.base)).toEqual(['Bow', 'Quiver']);
    bySlot.delete('Weapon 2 Swap');
    expect(weaponSetSlots(2).map(slot => bySlot.get(slot)?.base)).toEqual(['Bow', undefined]);
  });

  it('keeps jewels out of the equipment slots and in numeric order', () => {
    const { bySlot, jewels } = splitGear([
      item('Weapon 2', 'Twig Spirit Shield'),
      item('Jewel 10'),
      item('Jewel 2'),
      item('Helmet'),
    ]);
    expect(bySlot.get('Weapon 2')?.base).toBe('Twig Spirit Shield');
    expect(bySlot.has('Jewel 2')).toBe(false);
    expect(jewels.map((jewel) => jewel.slot)).toEqual(['Jewel 2', 'Jewel 10']);
  });
});
