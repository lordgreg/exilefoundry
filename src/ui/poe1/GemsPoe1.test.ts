import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { GemAvailability, GemGroup } from '../../core/builds/types.ts';
import GemsPoe1 from './GemsPoe1.tsx';

const info = (support: boolean, tags: string[] = []): GemAvailability => ({
  requiredLevel: 1,
  source: { kind: 'level', act: null, quest: null },
  support,
  tags,
});

const gemInfo: Record<string, GemAvailability> = {
  Skill: info(false),
  Support: info(true),
  'Second Support': info(true),
  'Second Skill': info(false),
};

const group: GemGroup = {
  slot: 'Body Armour',
  gems: ['Skill', 'Support', 'Second Support', 'Second Skill'].map((name) => ({
    name,
    level: 20,
  })),
};

describe('PoE 1 gem socket grid', () => {
  it('keeps socket buttons as direct grid children so snake placement and bars align', () => {
    const html = renderToStaticMarkup(
      createElement(GemsPoe1, {
        groups: [group],
        level: 20,
        showQuality: false,
        gemInfo,
      }),
    );
    expect(html).toMatch(
      /<div class="grid"[^>]*><button type="button" aria-label="Skill, level 20, socket 1"/,
    );
  });
});
