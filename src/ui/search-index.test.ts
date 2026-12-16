import { describe, expect, it } from 'vitest';
import { POE2_GUIDES } from '../compiled-data/poe2-guides.ts';
import { loadSearchEntries } from './search-index.ts';

describe('search index', () => {
  it('loads the PoE 1 build catalogue on demand', async () => {
    const entries = await loadSearchEntries('poe1');
    expect(entries.some((entry) => entry.id === 'absolution-guardian')).toBe(true);
  });

  it('loads the PoE 2 guides on demand', async () => {
    const entries = await loadSearchEntries('poe2');
    expect(entries.some((entry) => entry.id === POE2_GUIDES[0].id)).toBe(true);
  });

  it('caches the mapped entries per game', async () => {
    const first = await loadSearchEntries('poe1');
    const second = await loadSearchEntries('poe1');
    expect(second).toBe(first);
  });
});
