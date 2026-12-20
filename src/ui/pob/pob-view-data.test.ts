import { describe, expect, it } from 'vitest';
import type { PobBuild } from '../../core/pob/types.ts';
import { findPobSourceLinks } from './pob-view-data.ts';

function build(overrides: Partial<PobBuild>): PobBuild {
  return {
    game: 'poe1',
    title: 'Absolution Guardian',
    className: 'Templar',
    ascendancy: 'Guardian',
    mainSkill: 'Absolution',
    steps: [],
    defaultStepId: 'step-1',
    generatedByExileFoundry: true,
    warnings: [],
    ...overrides,
  };
}

describe('findPobSourceLinks', () => {
  it('links an ExileFoundry PoE 1 export back to its guide and build filter', async () => {
    const links = await findPobSourceLinks(build({ sourceTitle: 'Absolution Guardian' }));
    expect(links).toEqual({
      name: 'Absolution Guardian',
      guideHref: '/build/poe1/absolution-guardian.html',
      filterHref: '/filter.html#mode=build&build=absolution-guardian&phase=endgame&strictness=strict',
    });
  });

  it('links an ExileFoundry PoE 2 export to the PoE 2 guide and filter route', async () => {
    const links = await findPobSourceLinks(build({
      game: 'poe2',
      title: 'Entangle Oracle',
      className: 'Druid',
      ascendancy: 'Oracle',
      mainSkill: 'Entangle',
      sourceTitle: 'Entangle Oracle — conquerors-of-wraeclast v0.26.0',
    }));
    expect(links?.name).toBe('Entangle Oracle');
    expect(links?.guideHref).toBe('/build/poe2/entangle-oracle.html');
    expect(links?.filterHref).toContain('/filter.html?game=poe2#game=poe2&mode=build&build=entangle-oracle');
  });

  it('does not link user codes that are not ExileFoundry exports', async () => {
    expect(await findPobSourceLinks(build({
      sourceTitle: 'Absolution Guardian',
      generatedByExileFoundry: false,
    }))).toBeNull();
    expect(await findPobSourceLinks(build({
      sourceTitle: 'My own Absolution Guardian',
    }))).toBeNull();
    expect(await findPobSourceLinks(build({ sourceTitle: undefined }))).toBeNull();
  });
});
