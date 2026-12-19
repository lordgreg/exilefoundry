import { describe, expect, it } from 'vitest';
import {
  autoBuildName,
  buildFileName,
  customFilterFileName,
  resolveBuildName,
  slugify,
} from './name.ts';

describe('filter naming', () => {
  it('slugifies typed names', () => {
    expect(slugify('My Vortex Build!')).toBe('my-vortex-build');
    expect(slugify('  Crème Brûlée  ')).toBe('creme-brulee');
    expect(slugify('A--B')).toBe('a-b');
    expect(slugify('!!!')).toBe('');
  });

  it('derives a name from the build selection', () => {
    expect(autoBuildName({ mode: 'family', familyId: 'minion' })).toBe(
      'minion',
    );
    expect(
      autoBuildName({ mode: 'ascendancy', ascendancyId: 'necromancer' }),
    ).toBe('necromancer');
    expect(autoBuildName({ mode: 'scratch' })).toBe('custom');
  });

  it('prefers a typed name over the derived one', () => {
    const family = { mode: 'family' as const, familyId: 'minion' as const };
    expect(resolveBuildName(family, 'My Vortex')).toBe('my-vortex');
    expect(resolveBuildName(family, '   ')).toBe('minion');
  });

  it('builds the filename in the agreed order', () => {
    expect(
      buildFileName({
        selection: { mode: 'family', familyId: 'minion' },
        phase: 'leveling',
        strictness: 'soft',
      }),
    ).toBe('exilefoundry-minion-leveling-soft.filter');

    expect(
      buildFileName({
        selection: { mode: 'build', buildId: 'lightning-arrow-deadeye' },
        phase: 'endgame',
        strictness: 'uber',
        name: 'My LA',
      }),
    ).toBe('exilefoundry-my-la-endgame-uber.filter');
  });

  it('collapses phase and strictness for from-scratch filters', () => {
    expect(
      buildFileName({
        selection: { mode: 'scratch', scratchStart: 'hide' },
        phase: 'leveling',
        strictness: 'soft',
      }),
    ).toBe('exilefoundry-custom-hide-all.filter');

    expect(
      buildFileName({
        selection: { mode: 'scratch', scratchStart: 'show' },
        phase: 'endgame',
        strictness: 'strict',
        name: 'Show me loot',
      }),
    ).toBe('exilefoundry-show-me-loot-show-all.filter');
  });
});

describe('custom filter filenames', () => {
  it('adds custom to My-rules variants without changing the official filename', () => {
    const selection = { mode: 'build' as const, buildId: 'absolution-guardian' };
    const official = buildFileName({ selection, phase: 'endgame', strictness: 'strict' });
    expect(official).toBe('exilefoundry-absolution-guardian-endgame-strict.filter');
    expect(
      buildFileName({ selection, phase: 'endgame', strictness: 'strict', custom: true }),
    ).toBe('exilefoundry-absolution-guardian-endgame-strict-custom.filter');
  });

  it('keeps saved custom variants with the same build apart by label and stable token', () => {
    const official = 'exilefoundry-absolution-guardian-endgame-strict.filter';
    const first = customFilterFileName(official, {
      id: 'build-1700000000000',
      name: 'Absolution endgame',
    });
    const second = customFilterFileName(official, {
      id: 'build-1700000000001',
      name: 'Absolution endgame',
    });
    expect(first).toMatch(/^exilefoundry-absolution-guardian-endgame-strict-custom-absolution-endgame-[a-z0-9]{7}\.filter$/);
    expect(first).not.toBe(official);
    expect(second).not.toBe(first);
    expect(customFilterFileName(official, {
      id: 'build-1700000000000',
      name: 'Absolution endgame',
    })).toBe(first);
  });
});
