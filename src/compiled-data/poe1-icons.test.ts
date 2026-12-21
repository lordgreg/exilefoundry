import { describe, expect, it } from 'vitest';
import { poe1IconFile, poe1IconUrl } from './poe1-icons.ts';

describe('compiled PoE 1 icon accessors', () => {
  it('maps a manifest entry to its bundled file and local URL', () => {
    expect(poe1IconFile('gem', 'Arcane Surge')).toBe('arcanesurge.png');
    expect(poe1IconUrl('gem', 'Arcane Surge')).toBe('/__poe1-icons/arcanesurge.png');
    expect(poe1IconUrl('gem', 'Arcane Surge', '/sub/')).toBe('/sub/__poe1-icons/arcanesurge.png');
  });

  it('returns undefined for an item without artwork', () => {
    expect(poe1IconFile('gem', 'Not A Real Gem')).toBeUndefined();
    expect(poe1IconUrl('gem', 'Not A Real Gem')).toBeUndefined();
  });
});
