import { describe, expect, it } from 'vitest';
import type { BuildIndexEntry } from '../core/builds/types.ts';
import type { Poe2Guide } from '../compiled-data/poe2-guides.ts';
import {
  poe1SearchEntry,
  poe2SearchEntry,
  searchPages,
  searchSite,
} from './search.ts';
import { buildsPageHref } from './site-header-navigation.ts';

function build(overrides: Partial<BuildIndexEntry> & Pick<BuildIndexEntry, 'id' | 'name'>): BuildIndexEntry {
  return {
    class: 'Templar',
    ascendancyId: 'guardian',
    family: 'minion',
    mainSkill: 'Absolution',
    summary: '',
    status: 'verified',
    seedHash: 'x',
    ...overrides,
  };
}

const builds = [
  build({ id: 'absolution-guardian', name: 'Absolution Guardian' }),
  build({
    id: 'summon-raging-spirit-necromancer',
    name: 'Summon Raging Spirit Necromancer',
    class: 'Witch',
    ascendancyId: 'necromancer',
    family: 'minion',
    mainSkill: 'Summon Raging Spirit',
    summary: 'A league-start minion build.',
    chips: [{ label: 'Minion', kind: 'playstyle' }],
  }),
  build({
    id: 'lightning-arrow-deadeye',
    name: 'Lightning Arrow Deadeye',
    class: 'Ranger',
    ascendancyId: 'deadeye',
    family: 'bow',
    mainSkill: 'Lightning Arrow',
  }),
];

const entries = builds.map(poe1SearchEntry);

const poe2Guide = {
  id: 'grim-pillars-spell-totem-oracle',
  name: 'Grim Pillars Spell Totem Oracle',
  className: 'Druid',
  ascendancy: 'Oracle',
  family: 'caster',
  season: 'forbidden-rites',
  mainSkill: 'Grim Pillars',
  summary: 'Spell Totems cast Grim Pillars.',
} as unknown as Poe2Guide;

describe('site search', () => {
  it('matches a build title first', () => {
    const results = searchSite('lightning arrow', entries);
    expect(results[0]?.kind).toBe('build');
    expect(results[0]?.title).toBe('Lightning Arrow Deadeye');
  });

  it('matches an ascendancy', () => {
    const results = searchSite('necromancer', entries);
    expect(results.some((result) => result.id === 'summon-raging-spirit-necromancer')).toBe(true);
  });

  it('matches a chip label', () => {
    const results = searchSite('minion', entries);
    expect(results.some((result) => result.id === 'summon-raging-spirit-necromancer')).toBe(true);
  });

  it('matches a site page', () => {
    const results = searchSite('changelog', entries);
    expect(results.some((result) => result.kind === 'page' && result.id === 'changelog')).toBe(true);
    const pob = searchSite('path of building', entries, searchPages('poe1'));
    expect(pob.some((result) => result.kind === 'page' && result.id === 'pob')).toBe(true);
  });

  it('returns pages for an empty query', () => {
    const results = searchSite('', entries);
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((result) => result.kind === 'page')).toBe(true);
  });

  it('links a PoE 1 build to the shared guide page', () => {
    const result = searchSite('lightning arrow', entries)[0];
    expect(result?.href).toBe('/build/poe1/lightning-arrow-deadeye.html');
  });

  it('matches a PoE 2 guide by name, skill and ascendancy and links the PoE 2 route', () => {
    const poe2Entries = [poe2SearchEntry(poe2Guide)];
    for (const query of ['grim pillars', 'spell totem', 'oracle', 'druid', 'caster', 'forbidden rites']) {
      const results = searchSite(query, poe2Entries, searchPages('poe2'));
      expect(results.some((result) => result.id === poe2Guide.id), query).toBe(true);
    }
    const result = searchSite('grim pillars', poe2Entries, searchPages('poe2'))[0];
    expect(result?.href).toBe(
      '/build/poe2/grim-pillars-spell-totem-oracle.html',
    );
  });

  it('derives PoE 2 page links from the shared navigation helpers', () => {
    const pages = searchPages('poe2');
    const href = (id: string) => pages.find((page) => page.id === id)?.href;
    expect(href('builds')).toBe(buildsPageHref('poe2'));
    expect(href('tier-list')).toBe('/tier-list.html?game=poe2');
    expect(href('pob')).toBe('/pob.html?game=poe2');
    expect(href('filter')).toBe('/filter.html?game=poe2');
    expect(href('demo')).toBe('/filter-simulator.html#game=poe2');
    expect(href('tests')).toBe('/filter-audit.html#game=poe2');
    expect(href('changelog')).toBe('/changelog.html');
  });

  it('links the PoE 1 catalogue to the game catalogue route', () => {
    const pages = searchPages('poe1');
    expect(pages.find((page) => page.id === 'builds')?.href).toBe(
      buildsPageHref('poe1'),
    );
    expect(pages.find((page) => page.id === 'builds')?.href).toBe(
      '/builds.html?game=poe1',
    );
  });
});
