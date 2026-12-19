// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { poe2GemFact, type Poe2GemFact } from '../../core/data/poe2-gems.ts';
import { gemArtFallbackKey } from '../assets/item-art-fallback.ts';
import Poe2GemArt, { poe2GemArtRole, poe2GemGlyph } from './Poe2GemArt.tsx';

vi.mock('../../compiled-data/poe2-icons.ts', () => ({
  poe2IconUrl: (kind: string, id: string) => kind === 'gem' ? ({
    'Metadata/Items/Gems/SkillGemArc': '/__poe2-icons/arc.png',
    'Metadata/Items/Gems/SkillGemTriggeredAcceleratedGrowthOnDrench': '/__poe2-icons/accelerated-growth-skill.png',
    'Metadata/Items/Gems/SupportGemExplosiveGrowth': '/__poe2-icons/accelerated-growth-support.png',
    Arc: '/__poe2-icons/incorrect-unresolved-name.png',
  } as Record<string, string>)[id] : undefined,
}));

describe('PoE 2 gem artwork', () => {
  it('uses the pinned role-specific exact source ID instead of a display name', () => {
    const name = 'Accelerated Growth';
    const main = poe2GemFact(name, 'main');
    const support = poe2GemFact(name, 'link');
    const mainMarkup = renderToStaticMarkup(<Poe2GemArt fact={main} name={name} size={36} />);
    expect(mainMarkup).toContain('/__poe2-icons/accelerated-growth-skill.png');
    expect(mainMarkup).toContain('data-gem-kind="skill"');
    expect(mainMarkup).toContain('data-gem-colour="white"');
    const supportMarkup = renderToStaticMarkup(<Poe2GemArt fact={support} name={name} size={24} />);
    expect(supportMarkup).toContain('/__poe2-icons/accelerated-growth-support.png');
    expect(supportMarkup).toContain('data-gem-kind="support"');
    expect(supportMarkup).toContain('data-gem-colour="blue"');
    expect(supportMarkup).toContain('width:24px;height:24px');
    expect(supportMarkup).not.toContain('AI generated');
  });

  it('does not guess at an official image when source identity is missing and uses the SVG glyph', () => {
    const markup = renderToStaticMarkup(<Poe2GemArt name="Arc" kind="skill" />);
    expect(markup).not.toContain('incorrect-unresolved-name.png');
    expect(markup).not.toContain('/assets/ai/gem-active.webp');
    expect(markup).not.toContain('AI generated');
    expect(markup).toContain('data-artwork-status="missing"');
    expect(markup).toContain('data-original-gem-glyph="true"');
  });

  it('distinguishes skill, support, spirit and meta, sharing spirit imagery for meta', () => {
    const meta = poe2GemFact('Blasphemy', 'main')!;
    const spirit: Poe2GemFact = { ...meta, tags: [], gemType: 'Spirit' };
    expect(poe2GemArtRole(meta, 'skill')).toBe('meta');
    expect(poe2GemArtRole(spirit, 'skill')).toBe('spirit');
    expect(poe2GemArtRole(poe2GemFact('Multishot I', 'link'), 'skill')).toBe('support');
    const markup = renderToStaticMarkup(<Poe2GemArt name="Blasphemy" fact={meta} />);
    expect(markup).toContain('data-gem-art-role="meta"');
    expect(markup).not.toContain('/assets/ai/gem-spirit.webp');
    expect(markup).not.toContain('AI generated');
    expect(markup).toContain('data-original-gem-glyph="true"');
  });

  it('falls back directly to the original per-gem SVG when the official image errors', () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    const container = document.createElement('div');
    const root = createRoot(container);
    try {
      act(() => root.render(<Poe2GemArt name="Arc" fact={poe2GemFact('Arc', 'main')} />));
      expect(container.querySelector('[data-artwork-status="official"]')).not.toBeNull();
      act(() => container.querySelector('img')?.dispatchEvent(new Event('error')));
      expect(container.querySelector('[data-artwork-status="missing"] [data-original-gem-glyph]')).not.toBeNull();
      expect(container.querySelector('[data-artwork-status="ai"]')).toBeNull();
      expect(container.textContent).not.toContain('AI generated');
    } finally {
      act(() => root.unmount());
      Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
    }
  });

  it('maps missing Duelist skills to distinct per-gem glyphs', () => {
    const cases: [string, 'main' | 'link', string][] = [
      ['Charged Slash', 'main', 'bolt'],
      ['Bloodied Blade', 'main', 'droplet'],
      ['Engage', 'main', 'engage'],
      ['Eviscerate', 'main', 'eviscerate'],
      ['Perforate', 'main', 'perforate'],
      ['Rending Dash', 'main', 'dash'],
      ['Blood of the Arena', 'main', 'droplet'],
      ['Vampirism', 'link', 'rune'],
    ];
    for (const [name, role, expected] of cases) {
      expect(poe2GemGlyph(poe2GemFact(name, role), name), name).toBe(expected);
    }
  });

  it('ships a matching shared AI fallback for all authored guide gem references and roles', () => {
    const root = resolve('src/builds-poe2');
    const files = readdirSync(root).filter((name) => name.endsWith('.json'));
    const assets = resolve('public/assets/ai');
    let checked = 0;
    for (const file of files) {
      const guide = JSON.parse(readFileSync(join(root, file), 'utf8')) as {
        steps: Record<string, { sub: { gems?: { gems: (string | { name: string })[] }[] }[] }>;
      };
      for (const step of Object.values(guide.steps)) {
        for (const checkpoint of step.sub) {
          for (const group of checkpoint.gems ?? []) {
            for (const [index, gem] of group.gems.entries()) {
              const name = typeof gem === 'string' ? gem : gem.name;
              const role = index === 0 ? 'main' : 'link';
              const fact = poe2GemFact(name, role);
              const key = gemArtFallbackKey(poe2GemArtRole(fact, index === 0 ? 'skill' : 'support'));
              expect(existsSync(join(assets, `${key}.webp`)), `${file}: ${name} (${role})`).toBe(true);
              checked++;
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});
