import { createElement, isValidElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { Build } from '../core/builds/types.ts';
import BuildIntroduction from './BuildIntroduction.tsx';

function progressionLink(
  node: ReactNode,
): { onClick?: (event: { preventDefault: () => void }) => void } | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const link = progressionLink(child);
      if (link) return link;
    }
    return null;
  }
  if (
    !isValidElement<{
      href?: string;
      onClick?: (event: { preventDefault: () => void }) => void;
      children?: ReactNode;
    }>(node)
  ) {
    return null;
  }
  if (node.props.href === '#guide') return node.props;
  return progressionLink(node.props.children);
}

const build = {
  summary:
    'A cold caster freezes packs to stay safe. It trades some boss damage for clear mapping. The complete setup also requires a defensive shield.',
  pros: [{ weight: 3, text: 'Fast freeze clear' }],
  cons: [{ weight: 2, text: 'Needs single-target investment' }],
  ratings: {
    tankiness: 4,
    singleTarget: 8,
    clear: 9,
    cost: 6,
    leveling: 7,
  },
  guide: {
    summary: {
      text: 'A distinct authored note explains the positioning. Keep the rare shield until fire sustain is ready. A cold caster freezes packs to stay safe.',
      status: 'signed',
      facts: [],
      factsHash: 'secret-summary-hash',
      signed: { by: 'private reviewer detail', at: '2026-01-01' },
    },
    leveling: {
      text: 'Use the leveling setup until the first map transition.',
      status: 'stale',
      facts: [],
      factsHash: 'secret-leveling-hash',
      signed: null,
    },
    maps: {
      text: 'Freeze the first pack and keep resistances capped.',
      status: 'auto-retry',
      facts: [],
      factsHash: 'secret-maps-hash',
      signed: null,
    },
    bossing: {
      text: 'Keep the mark active and leave room for the slam.',
      status: 'auto-breadth',
      facts: [],
      factsHash: 'secret-bossing-hash',
      signed: null,
    },
  },
} as unknown as Pick<Build, 'summary' | 'pros' | 'cons' | 'guide' | 'ratings'>;

describe('BuildIntroduction', () => {
  it('keeps pros and cons prominent, gives a concise overview and links directly to progression', () => {
    const html = renderToStaticMarkup(createElement(BuildIntroduction, { build }));
    expect(html).toContain('>Pros</h3>');
    expect(html).toContain('>Cons</h3>');
    expect(html).toContain('Fast freeze clear');
    expect(html).toContain('Needs single-target investment');
    expect(html).toContain('>Overview</h3>');
    expect(html).toContain('A cold caster freezes packs to stay safe. It trades some boss damage for clear mapping.');
    expect(html).toContain('A distinct authored note explains the positioning.');
    expect(html).toContain('Keep the rare shield until fire sustain is ready.');
    expect(html).toContain('A cold caster freezes packs to stay safe.');
    expect(html.match(/A cold caster freezes packs to stay safe\./g)).toHaveLength(1);
    expect(html).toContain('requires a defensive shield');
    expect(html).toContain('Step goals below carry the required swaps and gear checks');
    expect(html).toContain('href="#guide"');
    expect(html).toContain('Jump to progression guide');
    expect(html).toContain('focus-visible:ring-2');
    expect(html).toContain('How ratings work');
    expect(html).toContain('/docs/validation.html');
    expect(html).toContain('Build ratings out of 10');
    expect(html).toContain('>Tank</dt>');
    expect(html).toContain('>Single target</dt>');
    expect(html).toContain('>Clear</dt>');
    expect(html).toContain('>Cost</dt>');
    expect(html).toContain('>Leveling</dt>');
    expect(html).toContain('out of 10');
    expect(html.indexOf('Keep the rare shield until fire sustain is ready.')).toBeLessThan(
      html.indexOf('<details id="play-notes"'),
    );
  });

  it('shows a temporary update notice in the introduction when one is authored', () => {
    const notice = 'Being re-authored for Path of Exile 2 1.0.';
    const html = renderToStaticMarkup(createElement(BuildIntroduction, { build, notice }));
    expect(html).toContain('role="note"');
    expect(html).toContain(notice);
    expect(html.indexOf(notice)).toBeLessThan(html.indexOf('>Overview</h3>'));
  });

  it('omits the update notice when none is authored', () => {
    const html = renderToStaticMarkup(createElement(BuildIntroduction, { build }));
    expect(html).not.toContain('role="note"');
  });

  it('scrolls to progression without changing the selected build and step route', () => {
    const route = {
      hash: '#build=righteous-fire-chieftain&step=maps',
      historyEntries: 3,
    };
    let prevented = false;
    const scrollIntoView = vi.fn();
    vi.stubGlobal('document', {
      getElementById: vi.fn(() => ({ scrollIntoView })),
    });
    const link = progressionLink(BuildIntroduction({ build }));
    expect(link?.onClick).toBeTypeOf('function');

    link?.onClick?.({ preventDefault: () => { prevented = true; } });
    if (!prevented) {
      route.hash = '#guide';
      route.historyEntries += 1;
    }

    expect(prevented).toBe(true);
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    expect(document.getElementById).toHaveBeenCalledWith('guide');
    expect(route.hash).toBe('#build=righteous-fire-chieftain&step=maps');
    expect(route.historyEntries).toBe(3);
    // The unchanged location hash reloads to this build/step; no extra history
    // entry means Back does not traverse a synthetic "#guide" route.
    vi.unstubAllGlobals();
  });

  it('keeps optional authored play guidance accessible without internal statuses or claim hashes', () => {
    const html = renderToStaticMarkup(createElement(BuildIntroduction, { build }));
    expect(html).toContain('<details id="play-notes"');
    expect(html).toContain('More play notes');
    expect(html).toContain('Use the leveling setup');
    expect(html).toContain('Freeze the first pack');
    expect(html).toContain('Keep the mark active');
    expect(html).toContain('show leveling, mapping and bossing tips');
    expect(html).not.toContain('auto-retry');
    expect(html).not.toContain('auto-breadth');
    expect(html).not.toContain('stale');
    expect(html).not.toContain('secret-');
    expect(html).not.toContain('private reviewer detail');
  });
});
