import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { GemLink } from '../../core/builds/types.ts';
import BuildGemTooltipFacts from './BuildGemTooltipFacts.tsx';

const gem: GemLink = { name: 'Fireball', level: 12, quality: 20 };

describe('build gem tooltip facts', () => {
  it('separates this build’s gem level and role from the base character-level gate', () => {
    const html = renderToStaticMarkup(
      createElement(BuildGemTooltipFacts, {
        gem,
        role: 'main skill',
        availability: {
          requiredLevel: 1,
          source: { kind: 'reward', act: 1, quest: 'Enemy at the Gate' },
        },
      }),
    );

    expect(html).toContain('This build');
    expect(html).toContain('Gem level 12 · 20% quality · main skill');
    expect(html).toContain('Base gem data');
    expect(html).toContain('Usable from character level 1 (gem level 1)');
    expect(html).not.toContain('character level 12');
    expect(html.indexOf('This build')).toBeLessThan(html.indexOf('Base gem data'));
  });

  it('shows the character-level gate for a level-only source and a support gem', () => {
    const html = renderToStaticMarkup(
      createElement(BuildGemTooltipFacts, {
        gem: { name: 'Added Fire Damage', level: 8, quality: 0 },
        role: 'support',
        availability: {
          requiredLevel: 8,
          source: { kind: 'level', act: null, quest: null },
        },
      }),
    );

    expect(html).toContain('Gem level 8 · support');
    expect(html).not.toContain('quality');
    expect(html).toContain('Usable from character level 8 (gem level 1)');
  });

  it('omits the base data and character requirement when availability is unknown', () => {
    const html = renderToStaticMarkup(
      createElement(BuildGemTooltipFacts, { gem, role: 'support', availability: undefined }),
    );

    expect(html).toContain('Gem level 12 · 20% quality · support');
    expect(html).not.toContain('Base gem data');
    expect(html).not.toContain('Usable from character level');
  });
});
