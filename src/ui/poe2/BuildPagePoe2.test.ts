// @vitest-environment happy-dom
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import grimPillars from '../../builds-poe2/grim-pillars-spell-totem-oracle.json';
import { getPoe2Guide, POE2_GUIDES } from '../../compiled-data/poe2Guides.ts';
import BuildPagePoe2, { guideAnchorHash, parsePoe2GuideHash } from './BuildPagePoe2.tsx';

vi.mock('./poe2TreeGeometry.ts', async (importOriginal) => ({
  ...await importOriginal<typeof import('./poe2TreeGeometry.ts')>(),
  usePoe2AscendancyIds: () => ({
    'the-unseen-path': '5571',
    'the-lesser-harm': '34313',
    'forced-outcome': '55135',
    'unnamed-heartwood': '52374',
  }),
}));

const GUIDE_HASH = '#build=grim-pillars-spell-totem-oracle&step=totem-respec';

function renderGuide(hash = GUIDE_HASH): string {
  window.location.hash = hash;
  return renderToStaticMarkup(createElement(BuildPagePoe2));
}

describe('PoE 2 guide route', () => {
  it('keeps the PoE 2 guides separate from PoE 1 progression', () => {
    const guide = getPoe2Guide('grim-pillars-spell-totem-oracle');
    expect(POE2_GUIDES.map((entry) => entry.id)).toEqual([
      'grim-pillars-spell-totem-oracle',
      'twister-gemling-legionnaire',
      'whirling-assault-martial-artist',
      'twister-spirit-walker-huntress',
      'ice-shot-deadeye-poe2',
      'djinn-minion-disciple-of-varashta',
      'minion-army-infernalist',
      'boneshatter-titan',
      'spark-comet-gemling-legionnaire',
      'arc-stormweaver',
      'poisonburst-arrow-pathfinder',
      'minion-army-lich',
      'lightning-spear-amazon',
    ]);
    expect(guide?.id).toBe('grim-pillars-spell-totem-oracle');
    expect(guide?.name).toBe('Grim Pillars Spell Totem Oracle');
    expect(guide?.tree.targets.length).toBeGreaterThan(0);
    expect(guide?.guide.leveling.text).toContain('Follow campaign-start');
    expect(guide?.guide.maps.text).not.toContain('Bandits');
    expect(guide?.guide.maps.text).not.toContain('Pantheon');
  });

  it('parses and builds the build/step hash', () => {
    expect(
      parsePoe2GuideHash('#build=grim-pillars-spell-totem-oracle&step=totem-respec'),
    ).toEqual({
      buildId: 'grim-pillars-spell-totem-oracle',
      stepId: 'totem-respec',
    });
    expect(guideAnchorHash('grim-pillars-spell-totem-oracle', 'maps-entry')).toBe(
      '#build=grim-pillars-spell-totem-oracle&step=maps-entry',
    );
  });

  it('renders the pinned gem socket board with the table toggle', () => {
    window.localStorage.setItem('exilefoundry.ui.poe2-gems-view', 'board');
    const guide = renderGuide('#build=grim-pillars-spell-totem-oracle&step=campaign-start');
    expect(guide).toContain('Gems at this step');
    expect(guide).toContain('Table view');
    expect(guide).toContain('Contagion');
    expect(guide).toContain('Unleash');
    expect(guide).toContain('1/5 sockets');
    expect(guide).toContain('data-gem-colour="blue"');
  });

  it('does not render PoE 1 panels in the PoE 2 guide', () => {
    const guide = renderGuide();
    expect(guide).toContain('Spell Totem respec');
    expect(guide).toContain('id="tree"');
    expect(guide).toContain('id="gear"');
    expect(guide).toContain('id="ascendancy"');
    expect(guide).not.toContain('id="bandits"');
    expect(guide).not.toContain('id="pantheon"');
  });

  it('shows the guide key art in the header', () => {
    const guide = renderGuide();
    expect(guide).toContain(
      'src="./builds/grim-pillars-spell-totem-oracle.webp"',
    );
    expect(guide).toContain('Grim Pillars Spell Totem Oracle key art');
    expect(guide).toContain('Grim Pillars · generated key art');
  });

  it('shows the ratings ledger in the introduction instead of the header', () => {
    const guide = renderGuide();
    expect(guide).toContain('Build ratings out of 10');
    expect(guide).toContain('>Tank</dt>');
    expect(guide).toContain('>Single target</dt>');
    expect(guide).toContain('>Leveling</dt>');
    expect(guide).not.toContain('tankiness 7/10');
  });

  it('awards ascendancy points through trials instead of labs', () => {
    // At the full eight-point step every authored notable is allocated, so the
    // trial wording is visible alongside all four awards.
    const guide = renderGuide('#build=grim-pillars-spell-totem-oracle&step=endgame-life');
    expect(guide).not.toContain('Lab ');
    expect(guide).toContain('Points 1–2');
    expect(guide).toContain('Points 3–4');
    expect(guide).toContain('Points 5–6');
    expect(guide).toContain('Points 7–8');
    expect(guide).toContain('Trial of the Sekhemas');
    expect(guide).toContain('Trial of Chaos');
    expect(guide).toContain('Endgame trial');
    expect(guide).toContain('either trial grants points 5–8');
    expect(guide).toContain('The Unseen Path');
    expect(guide).toContain('Unnamed Heartwood');
  });

  it('offers the shared Path of Building block and a separate Build Planner section', () => {
    const guide = renderGuide();
    expect(guide).toContain('id="pob"');
    expect(guide).toContain('Path of Building');
    expect(guide).toContain('Copy full PoB2 code');
    expect(guide).toContain('href="#build-planner"');
    expect(guide).toContain('id="build-planner"');
    expect(guide).toContain('Build Planner');
    expect(guide).toContain('Download .build');
    expect(guide).not.toContain('No PoB2 share code is published');
  });

  it('links the generated filter into the PoE 2 builder', () => {
    const guide = renderGuide();
    // Contents nav entry and its scroll target.
    expect(guide).toContain('href="#filter"');
    expect(guide).toContain('id="filter"');
    expect(guide).toContain('aria-labelledby="filter-title"');

    // `renderToStaticMarkup` escapes the `&` separators in the href.
    const filterHref = (phase: string, strictness: string) =>
      `href="./filter.html?game=poe2#mode=build&amp;build=grim-pillars-spell-totem-oracle&amp;phase=${phase}&amp;strictness=${strictness}"`;
    expect(guide).toContain(filterHref('campaign', 'soft'));
    expect(guide).toContain(filterHref('maps', 'strict'));
    expect(guide).toContain(filterHref('endgame', 'strict'));
    expect(guide).toContain(filterHref('endgame', 'uber'));
    expect(guide).toContain('Campaign · Soft');
    expect(guide).toContain('Maps · Strict');
    expect(guide).toContain('Endgame · Strict');
    expect(guide).toContain('Endgame · Uber');
  });

  it('keeps charm item levels in step with the guide level', () => {
    const charmsByStep = grimPillars.charms as unknown as Record<
      string,
      { ilvl?: number }[]
    >;
    const steps = grimPillars.steps as unknown as Record<
      string,
      { sub: { id: string; level: number }[] }
    >;
    const levelByStep = new Map(
      Object.values(steps).flatMap((root) =>
        root.sub.map((step) => [step.id, step.level] as const)),
    );

    for (const [stepId, charms] of Object.entries(charmsByStep)) {
      expect(levelByStep.has(stepId), stepId).toBe(true);
      for (const charm of charms) {
        expect(charm.ilvl, stepId).toBeLessThanOrEqual(levelByStep.get(stepId)!);
      }
    }
  });

  it('keeps campaign gear at normal or magic rarity', () => {
    const campaignSteps: { id: string; level: number }[] = [
      { id: 'campaign-start', level: 1 },
      { id: 'campaign-bone-cage', level: 6 },
      { id: 'campaign-bonestorm', level: 14 },
      { id: 'campaign-entangle', level: 30 },
    ];
    const gearByStep = grimPillars.gear as unknown as Record<
      string,
      { rarity?: string; ilvl?: number }[]
    >;

    for (const step of campaignSteps) {
      const gear = gearByStep[step.id] ?? [];
      expect(gear.length, step.id).toBeGreaterThan(0);
      for (const item of gear) {
        expect(['NORMAL', 'MAGIC'], `${step.id} ${item.rarity}`).toContain(
          item.rarity,
        );
        expect(item.ilvl, step.id).toBeLessThanOrEqual(step.level);
      }
    }
  });
});
