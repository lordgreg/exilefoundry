import { describe, expect, it } from 'vitest';
import {
  defaultPoe2State,
  describePoe2Selection,
  poe2CatalogueIds,
  toPoe2Catalogue,
  updatePoe2State,
  validatePoe2Catalogue,
} from './catalogue.ts';
import { testCatalogue } from './catalogue-fixture.ts';

describe('PoE 2 catalogue', () => {
  it('accepts the normalised candidate catalogue and exposes its ids', () => {
    const result = validatePoe2Catalogue(testCatalogue);
    expect(result.ok).toBe(true);
    expect(poe2CatalogueIds(testCatalogue)).toEqual({
      families: ['spear-shield', 'crossbow', 'wand-focus'],
      ascendancies: ['amazon', 'witchhunter', 'stormweaver'],
    });
  });

  it('rejects duplicate ids, unknown family references and missing phases', () => {
    const duplicate = {
      ...testCatalogue,
      families: [testCatalogue.families[0], testCatalogue.families[0]],
    };
    expect(validatePoe2Catalogue(duplicate).ok).toBe(false);

    const badReference = {
      ...testCatalogue,
      ascendancies: [
        { ...testCatalogue.ascendancies[0], defaultFamilyId: 'missing' },
      ],
    };
    expect(validatePoe2Catalogue(badReference).ok).toBe(false);

    const missingPhase = {
      ...testCatalogue,
      phases: [{ id: 'campaign', name: 'Campaign' }, { id: 'maps', name: 'Maps' }],
    };
    expect(validatePoe2Catalogue(missingPhase).ok).toBe(false);

    const extraField = {
      ...testCatalogue,
      economy: 'must come from the game-scoped economy artifact',
    };
    expect(validatePoe2Catalogue(extraField).ok).toBe(false);
  });

  it('adapts the compiled #59 artifact without accepting a meta/guide snapshot', () => {
    const compiled = {
      schemaVersion: 1,
      game: 'poe2',
      version: 'ad7698b960eb',
      families: [
        {
          id: 'crossbow',
          kind: 'gear-focus',
          name: 'Crossbow',
          summary: 'Prioritizes Crossbows.',
          gearFocus: { weaponClasses: ['Crossbows'] },
        },
      ],
      ascendancies: [
        {
          id: 'witchhunter',
          kind: 'ascendancy',
          name: 'Witchhunter',
          characterClass: 'Mercenary',
          defaultFamily: 'crossbow',
        },
      ],
      fromScratch: { id: 'from-scratch', name: 'From Scratch' },
      meta: null,
      phases: testCatalogue.phases,
      strictness: testCatalogue.strictness,
      visibility: {},
      presentation: {},
    };
    const result = toPoe2Catalogue(compiled);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('Expected a valid catalogue');
    expect(result.catalogue.families).toEqual([
      { id: 'crossbow', name: 'Crossbow', summary: 'Prioritizes Crossbows.' },
    ]);
    expect(result.catalogue.ascendancies[0]).toMatchObject({
      id: 'witchhunter',
      className: 'Mercenary',
      defaultFamilyId: 'crossbow',
    });
    expect(
      toPoe2Catalogue({ ...compiled, meta: { snapshot: 'not supported' } }).ok,
    ).toBe(false);
    expect(toPoe2Catalogue({ ...compiled, game: 'poe1' }).ok).toBe(false);
  });

  it('derives a valid default and transitions modes without carrying stale fields', () => {
    const scratch = defaultPoe2State(testCatalogue);
    expect(scratch).toEqual({
      mode: 'from-scratch',
      phase: 'campaign',
      strictness: 'soft',
      league: 'current',
      theme: 'rarity',
    });

    const family = updatePoe2State(scratch, { mode: 'family' }, testCatalogue);
    expect(family).toEqual({
      mode: 'family',
      familyId: 'spear-shield',
      phase: 'campaign',
      strictness: 'soft',
      league: 'current',
      theme: 'rarity',
    });

    const ascendancy = updatePoe2State(
      family!,
      { mode: 'ascendancy', ascendancyId: 'witchhunter', phase: 'endgame' },
      testCatalogue,
    );
    expect(ascendancy).toEqual({
      mode: 'ascendancy',
      ascendancyId: 'witchhunter',
      familyId: 'crossbow',
      phase: 'endgame',
      strictness: 'soft',
      league: 'current',
      theme: 'rarity',
    });

    expect(
      updatePoe2State(ascendancy!, { mode: 'from-scratch' }, testCatalogue),
    ).toEqual({
      mode: 'from-scratch',
      phase: 'endgame',
      strictness: 'soft',
      league: 'current',
      theme: 'rarity',
    });
  });

  it('rejects unsupported combinations instead of coercing them', () => {
    const state = defaultPoe2State(testCatalogue);
    expect(
      updatePoe2State(state, { mode: 'family', familyId: 'poe1-minion' }, testCatalogue),
    ).toBeNull();
    expect(
      updatePoe2State(
        state,
        { mode: 'ascendancy', ascendancyId: 'unknown' },
        testCatalogue,
      ),
    ).toBeNull();
    expect(
      updatePoe2State(state, { mode: 'meta' as never }, testCatalogue),
    ).toBeNull();
  });

  it('describes a build with its class and ascendancy', () => {
    const builds = [
      {
        id: 'grim-pillars',
        name: 'Grim Pillars Spell Totem Oracle',
        summary: 'Druid Oracle spell-totem build.',
        className: 'Druid',
        ascendancy: 'Oracle',
      },
    ];
    const state = {
      mode: 'build' as const,
      buildId: 'grim-pillars',
      phase: 'campaign' as const,
      strictness: 'soft' as const,
    };
    expect(describePoe2Selection(testCatalogue, state, builds)).toMatchObject({
      title: 'Grim Pillars Spell Totem Oracle',
      eyebrow: 'Druid / Oracle',
    });
    expect(
      describePoe2Selection(
        testCatalogue,
        state,
        [{ id: 'grim-pillars', name: 'Grim Pillars', summary: 'No class.' }],
      ).eyebrow,
    ).toBe('Build candidate');
  });

  it('describes each selection with the catalogue labels', () => {
    expect(
      describePoe2Selection(testCatalogue, {
        mode: 'family',
        familyId: 'crossbow',
        phase: 'campaign',
        strictness: 'soft',
      }),
    ).toMatchObject({ title: 'Crossbow', eyebrow: 'Family preset' });
    expect(
      describePoe2Selection(testCatalogue, {
        mode: 'ascendancy',
        ascendancyId: 'witchhunter',
        familyId: 'crossbow',
        phase: 'endgame',
        strictness: 'uber',
      }).eyebrow,
    ).toBe('Mercenary / Ascendancy');
    expect(
      describePoe2Selection(testCatalogue, {
        mode: 'from-scratch',
        phase: 'campaign',
        strictness: 'soft',
      }).title,
    ).toBe('From Scratch');
  });
});
