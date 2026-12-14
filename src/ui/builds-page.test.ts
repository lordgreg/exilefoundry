import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { BuildIndexEntry } from '../core/builds/types.ts';
import { BUILDS } from '../compiled-data/builds.ts';
import BuildsPage, { BuildCard, BuildRow } from './BuildsPage.tsx';

function entry(): BuildIndexEntry {
  const base = BUILDS[0]!;
  return {
    ...base,
    name: 'Sample Build',
    class: 'Ranger',
    ascendancyId: 'deadeye',
    mainSkill: 'Ice Shot',
    summary: 'Cold bow playstyle with freeze for defence.',
    chips: [{ label: 'SSF', kind: 'ssf' }, { label: 'Ranged', kind: 'playstyle' }],
    ratings: { tankiness: 8, cost: 8 },
    medal: 'S',
  } as BuildIndexEntry;
}

describe('build catalogue cards and rows', () => {
  it.each([
    ['card', BuildCard],
    ['list row', BuildRow],
  ] as const)('keeps player details in a %s', (_label, View) => {
    const html = renderToStaticMarkup(createElement(View, { build: entry() }));
    expect(html).toContain('Sample Build');
    expect(html).toContain('Ranger / Deadeye');
    expect(html).toContain('Ice Shot');
    expect(html).toContain('Cold bow playstyle');
    expect(html).toContain('SSF');
    expect(html).toContain('Ranged');
    expect(html).not.toContain('Editorial ratings');
  });

  it.each([
    ['card', BuildCard],
    ['list row', BuildRow],
  ] as const)('does not show the league as a card tag in a %s', (_label, View) => {
    const build = entry();
    build.chips = [
      { label: 'SSF', kind: 'ssf' },
      { label: 'Covens', kind: 'season' },
    ];
    const html = renderToStaticMarkup(createElement(View, { build }));
    expect(html).toContain('SSF');
    expect(html).not.toContain('Covens');
  });

  it.each([
    ['card', BuildCard],
    ['list row', BuildRow],
  ] as const)('shows the derived medal in a %s', (_label, View) => {
    const html = renderToStaticMarkup(createElement(View, { build: entry() }));
    expect(html).toContain('endgame medal S');
    expect(html).toContain('>S</span>');
  });

  it.each([
    ['card', BuildCard],
    ['list row', BuildRow],
  ] as const)('shows no medal without ratings in a %s', (_label, View) => {
    const build = entry();
    delete build.ratings;
    delete build.medal;
    const html = renderToStaticMarkup(createElement(View, { build }));
    expect(html).not.toContain('endgame medal');
  });
});

describe('shared catalogue wizard entry', () => {
  it.each(['poe1', 'poe2'] as const)('links the %s catalogue to its own wizard', game => {
    const html = renderToStaticMarkup(createElement(BuildsPage, { game }));
    expect(html).toContain(`href="./find-my-build.html?game=${game}"`);
    expect(html).toContain('Find my build');
  });
});
