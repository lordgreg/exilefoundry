import { describe, expect, it } from 'vitest';
import { POE1_DEPRECATIONS } from '../core/builds/deprecation.ts';
import { poe1FilterBuildOptions } from './FilterBuilder.tsx';

describe('deprecated PoE1 filter options', () => {
  it('hides retired guides from the build chooser', () => {
    const ids = poe1FilterBuildOptions('newest').map(entry => entry.id);
    for (const id of Object.keys(POE1_DEPRECATIONS)) expect(ids).not.toContain(id);
    expect(ids).toContain('absolution-guardian');
  });

  it('preserves every existing selected archived guide', () => {
    for (const id of Object.keys(POE1_DEPRECATIONS)) {
      const options = poe1FilterBuildOptions('tier', id);
      const retained = options.filter(entry => Object.hasOwn(POE1_DEPRECATIONS, entry.id));
      expect(retained.map(entry => entry.id)).toEqual([id]);
      expect(retained[0]?.name).toContain('Deprecated');
      expect(retained[0]?.medal).toBeUndefined();
    }
  });
});
