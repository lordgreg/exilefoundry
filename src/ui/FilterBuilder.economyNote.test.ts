import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ECONOMY } from '../core/data/economy.ts';
import { EconomyTierNote } from './FilterBuilder.tsx';

describe('EconomyTierNote', () => {
  it('names the league behind the applied offline tiers and rules out live prices', () => {
    const html = renderToStaticMarkup(createElement(EconomyTierNote));

    expect(html).toContain('role="note"');
    expect(html).toContain('class="mt-3 text-[11px] leading-relaxed text-zinc-400"');
    expect(html).toContain('aria-label="Economy tier snapshot"');
    expect(html).toContain('Economy snapshot:');
    expect(html).toContain(ECONOMY.league.name);
    expect(html).toContain('tiers applied offline');
    expect(html).toContain('Snapshot values, not live prices');
  });
});
