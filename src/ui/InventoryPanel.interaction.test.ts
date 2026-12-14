// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import InventoryPanel from './InventoryPanel.tsx';
import type { GearItem } from '../core/builds/types.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

function item(slot: string, base: string): GearItem {
  return { slot, base, rarity: 'RARE', mods: ['+20 to maximum Life'], budget: 'authored', ilvl: 20 };
}

describe('proportional inventory', () => {
  it('keeps PoE2 charms in their authored positions and both selectors synchronized', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    try {
      act(() => root.render(createElement(InventoryPanel, {
        game: 'poe2',
        gear: [item('Weapon 1', 'Wand'), item('Weapon 2', 'Shield'), item('Weapon 1 Swap', 'Bow'), item('Weapon 2 Swap', 'Quiver'), item('Helmet', 'Iron Hat')],
        charms: [item('Charm 2', 'Ruby Charm')],
      })));
      const slot = (name: string) => host.querySelector<HTMLElement>(`[data-inventory-slot="${name}"]`)!;
      const row = host.querySelector('[data-inventory-consumables]')!;
      expect([...row.querySelectorAll('[data-inventory-slot]')].map(el => el.getAttribute('data-inventory-slot')))
        .toEqual(['Life Flask', 'Charm 1', 'Charm 2', 'Charm 3', 'Mana Flask']);
      expect(slot('Life Flask').getAttribute('aria-label')).toContain('Not authored');
      expect(slot('Mana Flask').getAttribute('aria-label')).toContain('Not authored');
      expect(slot('Charm 1').getAttribute('aria-label')).toContain('Not authored');
      expect(slot('Charm 2').getAttribute('aria-label')).toContain('Ruby Charm');
      expect(slot('Charm 3').getAttribute('aria-label')).toContain('Not authored');
      const helmet = slot('Helmet');
      act(() => host.querySelectorAll<HTMLButtonElement>('[aria-label="Switch to weapon set 2"]')[1]!.click());
      expect([...host.querySelectorAll('[aria-label="Switch to weapon set 2"]')].every(el => el.getAttribute('aria-pressed') === 'true')).toBe(true);
      expect(slot('Weapon 1').getAttribute('aria-label')).toContain('Bow');
      expect(slot('Weapon 2').getAttribute('aria-label')).toContain('Quiver');
      expect(slot('Helmet')).toBe(helmet);
      expect(slot('Charm 2').getAttribute('aria-label')).toContain('Ruby Charm');
      act(() => slot('Charm 2').focus());
      expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('+20 to maximum Life');
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it('keeps all five PoE1 flask positions with no charms', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    try {
      act(() => root.render(createElement(InventoryPanel, {
        gear: [], flasks: [{ slot: 'life', name: 'Divine Life Flask' }],
      })));
      const row = host.querySelector('[data-inventory-consumables]')!;
      expect([...row.querySelectorAll('[data-inventory-slot]')].map(el => el.getAttribute('data-inventory-slot')))
        .toEqual(['Flask 1', 'Flask 2', 'Flask 3', 'Flask 4', 'Flask 5']);
      expect(row.querySelector('[data-inventory-slot="Flask 1"]')?.getAttribute('aria-label')).toContain('Divine Life Flask');
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });
});
