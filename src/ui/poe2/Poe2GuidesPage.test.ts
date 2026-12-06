// @vitest-environment happy-dom
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { getPoe2Guide, POE2_GUIDES } from '../../compiled-data/poe2Guides.ts';
import Poe2GuidesPage, { guideAnchorHash, parsePoe2GuideHash } from './Poe2GuidesPage.tsx';

describe('PoE 2 guide route', () => {
  it('keeps the single PoE 2 guide separate from PoE 1 progression', () => {
    const guide = getPoe2Guide('grim-pillars-spell-totem-oracle');
    expect(POE2_GUIDES).toHaveLength(1);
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

  it('does not render PoE 1 panels in the PoE 2 guide', () => {
    window.location.hash = '#build=grim-pillars-spell-totem-oracle&step=totem-respec';
    const guide = renderToStaticMarkup(createElement(Poe2GuidesPage));
    expect(guide).toContain('Spell Totem respec');
    expect(guide).toContain('id="tree"');
    expect(guide).toContain('id="gear"');
    expect(guide).toContain('id="ascendancy"');
    expect(guide).not.toContain('id="bandits"');
    expect(guide).not.toContain('id="pantheon"');
  });
});
