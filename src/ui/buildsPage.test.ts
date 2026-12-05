import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { BuildIndexEntry } from '../core/builds/types.ts';
import { BUILDS } from '../meta/builds.ts';
import { BuildCard, BuildRow } from './BuildsPage.tsx';

const ENDGAME_AXES = ['tankiness', 'singleTarget', 'clear', 'cost'] as const;

function entry(provisional: boolean): BuildIndexEntry {
  const base = BUILDS[0]!;
  const ratingSummary = Object.fromEntries(
    [...ENDGAME_AXES, 'leveling'].map((axis) => [
      axis,
      {
        axis,
        value: axis === 'leveling' ? null : 8,
        status: axis === 'leveling' ? 'UNMEASURED' : 'REVIEWED',
        confidence: axis === 'leveling' ? null : 'high',
        provisional: axis === 'leveling' || provisional,
        legacy: false,
        signOff: axis === 'leveling' ? 'missing' : provisional ? 'missing' : 'signed',
      },
    ]),
  );
  return {
    ...base,
    name: 'Sample Build',
    class: 'Ranger',
    ascendancyId: 'deadeye',
    mainSkill: 'Ice Shot',
    summary: 'Cold bow playstyle with freeze for defence.',
    chips: [{ label: 'SSF', kind: 'ssf' }, { label: 'Ranged', kind: 'playstyle' }],
    ratings: { tankiness: 8, singleTarget: 8, clear: 8, cost: 8, leveling: 4 },
    ratingSummary,
    medal: 'S',
  } as BuildIndexEntry;
}

describe('build catalogue cards and rows', () => {
  it.each([
    ['card', BuildCard],
    ['list row', BuildRow],
  ] as const)('keeps player details and hides unsupported rating metadata in a %s', (_label, View) => {
    const html = renderToStaticMarkup(createElement(View, { build: entry(true) }));
    expect(html).toContain('Sample Build');
    expect(html).toContain('Ranger / Deadeye');
    expect(html).toContain('Ice Shot');
    expect(html).toContain('Cold bow playstyle');
    expect(html).toContain('SSF');
    expect(html).toContain('Ranged');
    expect(html).not.toContain('†');
    expect(html).not.toContain('provisional');
    expect(html).not.toContain('confidence');
    expect(html).not.toContain('UNMEASURED');
    expect(html).not.toContain('Editorial ratings');
    expect(html).not.toContain('>S</span>');
  });

  it.each([
    ['card', BuildCard],
    ['list row', BuildRow],
  ] as const)('shows a supported endgame medal in a %s without depending on campaign scores', (_label, View) => {
    const build = entry(false);
    build.ratings = { ...build.ratings!, leveling: 10 };
    const html = renderToStaticMarkup(createElement(View, { build }));
    expect(html).toContain('endgame medal S');
    expect(html).toContain('>S</span>');
  });
});
