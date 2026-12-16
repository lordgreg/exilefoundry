import { describe, expect, it } from 'vitest';
import { BUILDS, getBuildEntry, isBuildId, publishedBuilds } from '../../compiled-data/builds.ts';
import { getPoe1Deprecation, isPoe1Deprecated, POE1_DEPRECATIONS } from './deprecation.ts';

describe('PoE1 editorial lifecycle', () => {
  it('keeps retired build IDs and frozen catalogue records addressable', () => {
    expect(Object.keys(POE1_DEPRECATIONS)).toHaveLength(11);
    for (const id of Object.keys(POE1_DEPRECATIONS)) {
      expect(isPoe1Deprecated(id)).toBe(true);
      expect(getPoe1Deprecation(id)?.date).toBe('2026-12-16');
      expect(isBuildId(id)).toBe(true);
      expect(getBuildEntry(id)).toBe(BUILDS.find((build) => build.id === id));
    }
  });

  it('excludes retired guides from active recommendations without changing their raw status', () => {
    expect(publishedBuilds()).toEqual(BUILDS.filter((build) => build.status === 'verified' && !Object.hasOwn(POE1_DEPRECATIONS, build.id)));
    for (const id of Object.keys(POE1_DEPRECATIONS)) {
      const entry = getBuildEntry(id)!;
      expect(entry.status).toBe('verified');
      expect(publishedBuilds([entry])).toEqual([]);
    }
  });

  it('links only to existing active, verified alternatives', () => {
    for (const entry of Object.values(POE1_DEPRECATIONS)) {
      expect(entry.tradeCharacters).toBeGreaterThanOrEqual(0);
      expect(entry.ssfCharacters).toBeGreaterThanOrEqual(0);
      expect(new URL(entry.tradeUrl).pathname).toBe('/poe1/builds/covens');
      expect(new URL(entry.ssfUrl).pathname).toBe('/poe1/builds/covensssf');
      for (const link of [entry.tradeUrl, entry.ssfUrl]) {
        const { searchParams } = new URL(link);
        expect(searchParams.get('class')).toBe(entry.ascendancy);
        expect(searchParams.get('skills')).toBe(entry.observedSkill);
      }
      if (entry.replacementId) {
        expect(isPoe1Deprecated(entry.replacementId)).toBe(false);
        expect(publishedBuilds().some((build) => build.id === entry.replacementId)).toBe(true);
      }
    }
  });

  it('does not classify a missing, unknown or inherited key as deprecated', () => {
    for (const id of [undefined, 'does-not-exist', 'toString', '__proto__']) {
      expect(getPoe1Deprecation(id)).toBeUndefined();
      expect(isPoe1Deprecated(id)).toBe(false);
    }
  });
});
