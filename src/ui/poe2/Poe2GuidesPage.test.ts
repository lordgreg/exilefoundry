// @vitest-environment happy-dom
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { getPoe2Guide, POE2_GUIDES } from '../../meta/poe2Guides.ts';
import Poe2GuidesPage, { guideAnchorHash, parsePoe2GuideHash } from './Poe2GuidesPage.tsx';

describe('PoE 2 placeholder guide route', () => {
  it('ships exactly one placeholder guide without bandits or pantheon', () => {
    expect(POE2_GUIDES).toHaveLength(1);
    const guide = getPoe2Guide('poe2-placeholder');
    expect(guide?.status).toBe('placeholder');
    expect(guide?.sections.map((section) => section.id)).toContain('tree');
    expect(guide?.sections.map((section) => section.id)).not.toContain('bandits');
    expect(guide?.sections.map((section) => section.id)).not.toContain('pantheon');
  });

  it('parses and builds the build/step hash', () => {
    expect(parsePoe2GuideHash('#build=poe2-placeholder&step=campaign')).toEqual({
      buildId: 'poe2-placeholder',
      stepId: 'campaign',
    });
    expect(guideAnchorHash('poe2-placeholder', 'maps')).toBe(
      '#build=poe2-placeholder&step=maps',
    );
  });

  it('renders the catalogue card and the placeholder guide', () => {
    window.location.hash = '';
    const catalogue = renderToStaticMarkup(createElement(Poe2GuidesPage));
    expect(catalogue).toContain('poe2-guide-card');
    expect(catalogue).toContain('Path of Exile 2 placeholder guide');

    window.location.hash = '#build=poe2-placeholder&step=maps';
    const guide = renderToStaticMarkup(createElement(Poe2GuidesPage));
    expect(guide).toContain('Path of Exile 2 placeholder guide');
    expect(guide).toContain('Placeholder mapping step');
    expect(guide).toContain('Path of Exile 2 passive tree placeholder');
    expect(guide).not.toContain('id="bandits"');
    expect(guide).not.toContain('id="pantheon"');
  });
});
