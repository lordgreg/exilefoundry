// @vitest-environment happy-dom
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import minionArmy from '../../builds-poe2/minion-army-infernalist.json';
import { getPoe2Guide, POE2_GUIDES } from '../../compiled-data/poe2-guides.ts';
import BuildPagePoe2, { guideAnchorHash, parsePoe2GuideHash } from './BuildPagePoe2.tsx';

// The real numeric ids of the Infernalist notables the guide allocates; the
// award list only renders slugs that resolve and are allocated at the step.
vi.mock('./poe2-tree-geometry.ts', async (importOriginal) => ({
  ...await importOriginal<typeof import('./poe2-tree-geometry.ts')>(),
  usePoe2AscendancyIds: () => ({
    'vassal-of-ktash': '13174',
    'loyal-hellhound': '17754',
    'altered-flesh': '18348',
    'beidats-will': '46644',
  }),
}));

const GUIDE_HASH = '#build=minion-army-infernalist&step=campaign-offering';

interface AuthoredStep {
  id: string;
  level: number;
}

const ROOTS = ['leveling', 'maps', 'endgame'] as const;
const orderedSteps: AuthoredStep[] = ROOTS.flatMap(
  (root) =>
    (minionArmy.steps as unknown as Record<string, { sub: AuthoredStep[] }>)[root]
      ?.sub ?? [],
);
const levelByStep = new Map(orderedSteps.map((step) => [step.id, step.level]));
const nextLevelByStep = new Map(
  orderedSteps.map(
    (step, index) =>
      [step.id, orderedSteps[index + 1]?.level ?? step.level] as const,
  ),
);
const gearByStep = minionArmy.gear as unknown as Record<
  string,
  { rarity?: string; ilvl?: number }[]
>;
const charmsByStep = minionArmy.charms as unknown as Record<
  string,
  { ilvl?: number }[]
>;

function renderGuide(hash = GUIDE_HASH): string {
  window.location.hash = hash;
  return renderToStaticMarkup(createElement(BuildPagePoe2));
}

describe('PoE 2 guide route', () => {
  it('keeps the PoE 2 guides separate from PoE 1 progression', () => {
    const guide = getPoe2Guide('minion-army-infernalist');
    const ids = POE2_GUIDES.map((entry) => entry.id);
    // The slate is authored one guide at a time, so assert the replacements
    // exist and the retired fixtures are gone instead of snapshotting the list.
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(
      expect.arrayContaining([
        'entangle-oracle',
        'minion-army-infernalist',
        'poisonburst-arrow-pathfinder',
      ]),
    );
    for (const retired of [
      'trinity-cyclone-master-at-arms',
      'boneshatter-titan',
      'grim-pillars-spell-totem-oracle',
      'minion-army-lich',
      'twister-spirit-walker-huntress',
      'twister-gemling-legionnaire',
      'spark-comet-gemling-legionnaire',
    ]) {
      expect(ids, retired).not.toContain(retired);
    }
    expect(guide?.id).toBe('minion-army-infernalist');
    expect(getPoe2Guide('trinity-cyclone-master-at-arms')?.id).toBe('cyclone-master-at-arms');
    expect(getPoe2Guide('boneshatter-titan')?.id).toBe('sunder-titan');
    expect(guide?.name).toBe('Minion Army Infernalist');
    expect(guide?.tree.targets.length).toBeGreaterThan(0);
    expect(guide?.guide.leveling.text).toContain('Volcano');
    expect(guide?.guide.leveling.text).toContain('Skeletal Sniper');
    expect(guide?.guide.maps.text).toContain('Altered Flesh');
    expect(guide?.guide.maps.text).not.toContain('Bandits');
    expect(guide?.guide.maps.text).not.toContain('Pantheon');
  });

  it('parses and builds the build/step hash', () => {
    expect(
      parsePoe2GuideHash('#build=minion-army-infernalist&step=campaign-offering'),
    ).toEqual({
      buildId: 'minion-army-infernalist',
      stepId: 'campaign-offering',
    });
    expect(guideAnchorHash('minion-army-infernalist', 'maps-entry')).toBe(
      '#build=minion-army-infernalist&step=maps-entry',
    );
  });

  it('renders the pinned gem socket board with the table toggle', () => {
    window.localStorage.setItem('exilefoundry.ui.poe2-gems-view', 'board');
    const guide = renderGuide('#build=minion-army-infernalist&step=campaign-command');
    expect(guide).toContain('Gems at this step');
    expect(guide).toContain('Table view');
    expect(guide).toContain('Contagion');
    expect(guide).toContain('Multishot I');
    expect(guide).toContain('1/5 sockets');
    expect(guide).toContain('data-gem-colour="blue"');
  });

  it('does not render PoE 1 panels in the PoE 2 guide', () => {
    const guide = renderGuide();
    expect(guide).toContain('Second Arsonist, Blasphemy and curses');
    expect(guide).toContain('id="tree"');
    expect(guide).toContain('id="gear"');
    expect(guide).toContain('id="ascendancy"');
    expect(guide).not.toContain('id="bandits"');
    expect(guide).not.toContain('id="pantheon"');
  });

  it('lists Gems before Passive Tree in the Contents menu to match the guide order', () => {
    const guide = renderGuide();
    const contents = guide.match(
      /<nav[^>]*aria-label="Contents"[\s\S]*?<\/nav>/,
    )?.[0];
    expect(contents).toBeDefined();
    expect(contents!.indexOf('href="#gems"')).toBeGreaterThan(-1);
    expect(contents!.indexOf('href="#gems"')).toBeLessThan(
      contents!.indexOf('href="#tree"'),
    );
    // The rendered section order the menu mirrors.
    expect(guide.indexOf('id="gems"')).toBeGreaterThan(-1);
    expect(guide.indexOf('id="gems"')).toBeLessThan(guide.indexOf('id="tree"'));
  });

  it('shows the guide key art in the header', () => {
    const guide = renderGuide();
    expect(guide).toContain(
      'src="/builds/minion-army-infernalist.webp"',
    );
    expect(guide).toContain('Minion Army Infernalist key art');
    expect(guide).toContain('Skeletal Arsonist · generated key art');
  });

  it('shows the ratings ledger in the introduction instead of the header', () => {
    const guide = renderGuide();
    expect(guide).toContain('Build ratings out of 10');
    expect(guide).toContain('>Tank</dt>');
    expect(guide).toContain('>Single target</dt>');
    expect(guide).toContain('>Leveling</dt>');
    expect(guide).not.toContain('tankiness 6/10');
  });

  it('awards ascendancy points through trials instead of labs', () => {
    // At the full eight-point step every authored notable is allocated, so the
    // trial wording is visible alongside all four awards.
    const guide = renderGuide('#build=minion-army-infernalist&step=endgame-es');
    expect(guide).not.toContain('Lab ');
    expect(guide).toContain('Points 1–2');
    expect(guide).toContain('Points 3–4');
    expect(guide).toContain('Points 5–6');
    expect(guide).toContain('Points 7–8');
    expect(guide).toContain('Trial of the Sekhemas');
    expect(guide).toContain('Trial of Chaos');
    expect(guide).toContain('Endgame trial');
    expect(guide).toContain('either trial grants points 5–8');
    // Slugs drop the apostrophe: `vassal-of-ktash` renders as "Vassal of Ktash".
    expect(guide).toContain('Vassal of Ktash');
    expect(guide).toContain('Loyal Hellhound');
    expect(guide).toContain('Altered Flesh');
    expect(guide).toContain('Beidats Will');
  });

  it('offers Path of Building and the native Build Planner in the shared files panel', () => {
    const guide = renderGuide();
    expect(guide).toContain('id="pob"');
    expect(guide).toContain('Path of Building');
    expect(guide).toContain('Copy Code');
    expect(guide).not.toContain('Download .xml');
    expect(guide).not.toContain('Choose PoB folder');
    expect(guide).not.toContain('Clear local XML');
    expect(guide).toContain('href="#build-files"');
    expect(guide).toContain('id="build-planner"');
    expect(guide).toContain('Build Planner');
    expect(guide).toContain('Download .build');
    expect(guide).not.toContain('Build Planner details');
    expect(guide).not.toContain('Rename file');
    expect(guide).not.toContain('Copy JSON');
    expect(guide).not.toContain('Save to folder');
    expect(guide).not.toContain('No PoB2 share code is published');
  });

  it('offers the recommended filter and common local sync from the guide', () => {
    const guide = renderGuide();
    expect(guide).toContain('href="#build-files"');
    expect(guide).toContain('id="build-files"');
    expect(guide).toContain('id="filter"');
    expect(guide).toContain('aria-labelledby="filter-title"');
    expect(guide).toContain('Recommended loot filter');
    expect(guide).toContain('Download .filter');
    expect(guide).toContain('Advanced filter customization');
    expect(guide).toContain('mode=build&amp;build=minion-army-infernalist&amp;phase=campaign&amp;strictness=soft');
    expect(guide).not.toContain('Keep my locally saved build files updated');
    expect(guide).not.toContain('Sync all files for this guide');
    expect(guide).toContain('How folder connections work');
    expect(guide.indexOf('id="build-files"')).toBeGreaterThan(guide.indexOf('id="introduction"'));
    expect(guide.indexOf('id="build-files"')).toBeLessThan(guide.indexOf('id="changelog"'));
    expect(guide.match(/id="filter"/g)).toHaveLength(1);
  });

  it('keeps charm item levels inside the authored progression window', () => {
    for (const [stepId, charms] of Object.entries(charmsByStep)) {
      expect(levelByStep.has(stepId), stepId).toBe(true);
      // The level-1 character has no belt or charm slot yet.
      if (stepId === 'campaign-command') {
        expect(charms).toEqual([]);
        continue;
      }
      expect(charms.length, stepId).toBeGreaterThan(0);
      const gearIlvls = new Set((gearByStep[stepId] ?? []).map((item) => item.ilvl));
      for (const charm of charms) {
        // The authored item level is the area level the step buys from: it may
        // lead the character level but must not jump past the next step.
        expect(charm.ilvl, stepId).toBeLessThanOrEqual(nextLevelByStep.get(stepId)!);
        // Charms and gear come from the same authored area at every step.
        expect(gearIlvls.has(charm.ilvl), `${stepId} charm ${charm.ilvl}`).toBe(true);
      }
    }
  });

  it('keeps the opening campaign gear magic and the campaign free of uniques', () => {
    const openingSteps = ['campaign-command', 'campaign-spirits'];
    for (const stepId of openingSteps) {
      const gear = gearByStep[stepId] ?? [];
      expect(gear.length, stepId).toBeGreaterThan(0);
      for (const item of gear) {
        expect(['NORMAL', 'MAGIC'], `${stepId} ${item.rarity}`).toContain(
          item.rarity,
        );
        expect(item.ilvl, stepId).toBeLessThanOrEqual(nextLevelByStep.get(stepId)!);
      }
    }

    const campaignSteps = Object.keys(gearByStep).filter((stepId) =>
      stepId.startsWith('campaign-'));
    expect(campaignSteps.length).toBeGreaterThan(openingSteps.length);
    for (const stepId of campaignSteps) {
      for (const item of gearByStep[stepId]!) {
        expect(item.rarity, stepId).not.toBe('UNIQUE');
      }
    }
  });
});
