import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { POE1_DEPRECATIONS } from '../../core/builds/deprecation.ts';
import { buildHeaderEyebrow, DeprecatedGuideNotice } from './BuildPagePoe1.tsx';

describe('build guide header', () => {
  it.each([
    ['Witch', 'Arc', 'Witch / Arc'],
    ['Marauder', 'Boneshatter', 'Marauder / Boneshatter'],
  ] as const)('interpolates the main skill for %s builds', (className, mainSkill, expected) => {
    expect(buildHeaderEyebrow({ class: className, mainSkill })).toBe(expected);
  });
});


describe('archived guide notice', () => {
  it('provides a dated explanation and active catalogue link for every retired guide', () => {
    for (const [id, deprecation] of Object.entries(POE1_DEPRECATIONS)) {
      const html = renderToStaticMarkup(createElement(DeprecatedGuideNotice, { buildId: id }));
      expect(html).toContain('Deprecated guide');
      expect(html).toContain(deprecation.date);
      expect(html).toContain('historical guide, PoB and loot filter remain available');
      expect(html).toContain('./builds.html?game=poe1');
      if (deprecation.replacementId) expect(html).toContain(`#build=${deprecation.replacementId}`);
    }
  });

  it('does not show the archive notice for an active guide', () => {
    expect(renderToStaticMarkup(createElement(DeprecatedGuideNotice, { buildId: 'absolution-guardian' }))).toBe('');
  });
});
