import { describe, expect, it } from 'vitest';
import {
  encodePoe2FilterMetadata,
  parsePoe2FilterMetadata,
} from './filter-metadata.ts';
import { testCatalogue } from './catalogue-fixture.ts';
import { poe2CatalogueIds } from './catalogue.ts';

const catalogueIds = poe2CatalogueIds(testCatalogue);
const state = {
  mode: 'family',
  familyId: 'crossbow',
  phase: 'maps',
  strictness: 'strict',
  league: 'standard',
  theme: 'nord',
} as const;

describe('PoE 2 filter restore metadata', () => {
  it('round-trips the exact selection and My rules through comment metadata', () => {
    const rules = [
      { action: 'Show', BaseType: 'Divine Orb', appearance: 'alert-sound-3' },
      { action: 'Hide', Class: 'Waystones' },
    ];
    const line = encodePoe2FilterMetadata(state, rules);
    expect(line).toMatch(/^# EF Candidate: [A-Za-z0-9_-]+$/);
    expect(parsePoe2FilterMetadata(`${line}\nShow`, catalogueIds)).toEqual({
      state,
      rules,
    });
  });

  it('rejects duplicate, invalid, oversized, and foreign metadata', () => {
    const line = encodePoe2FilterMetadata(state, []);
    expect(line).not.toBeNull();
    expect(parsePoe2FilterMetadata(`${line}\n${line}`, catalogueIds)).toBeNull();
    expect(parsePoe2FilterMetadata('# EF Candidate: %%%', catalogueIds)).toBeNull();
    expect(parsePoe2FilterMetadata('# EF Candidate: foreign', catalogueIds)).toBeNull();
    expect(encodePoe2FilterMetadata(state, Array.from({ length: 129 }, () => ({
      action: 'Show',
      BaseType: 'Gold',
    })))).toBeNull();
  });
});
