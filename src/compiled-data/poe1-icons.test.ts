import { describe, expect, it } from 'vitest';
import { poe1IconFile, poe1IconUrl } from './poe1-icons.ts';

describe('compiled PoE 1 icon accessors', () => {
  it('maps a manifest entry to its bundled file and local URL', () => {
    expect(poe1IconFile('gem', 'Arc')).toBe('arc.png');
    expect(poe1IconUrl('gem', 'Arc')).toBe('/__poe1-icons/arc.png');
    expect(poe1IconUrl('gem', 'Arc', '/sub/')).toBe('/sub/__poe1-icons/arc.png');
  });

  it('returns undefined for an item without artwork', () => {
    expect(poe1IconFile('gem', 'Not A Real Gem')).toBeUndefined();
    expect(poe1IconUrl('gem', 'Not A Real Gem')).toBeUndefined();
  });
});
