// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import ItemArtwork from './ItemArtwork.tsx';

vi.mock('../../compiled-data/poe1-icons.ts', () => ({
  poe1IconUrl: (_kind: string, name: string) => name === 'Short Bow' ? '/__poe1-icons/short-bow.png' : undefined,
}));
vi.mock('../../compiled-data/poe2-icons.ts', () => ({
  poe2IconUrl: (_kind: string, name: string) => name === 'Crude Bow' ? '/__poe2-icons/crude-bow.png'
    : name === 'Leather Bracers' ? '/__poe2-icons/heist-tool.png' : undefined,
}));

describe('shared item artwork priorities', () => {
  it('prefers official artwork without the AI label in both games', () => {
    for (const [game, base] of [['poe1', 'Short Bow'], ['poe2', 'Crude Bow']] as const) {
      const markup = renderToStaticMarkup(<ItemArtwork game={game} kind="base" name={base} item={{ slot: 'Weapon 1', base }} />);
      expect(markup).toContain(`__${game}-icons/`);
      expect(markup).toContain('data-artwork-status="official"');
      expect(markup).not.toContain('AI generated');
    }
  });

  it('uses shared matching AI artwork for missing exact images in both games', () => {
    for (const [game, base] of [['poe1', 'Composite Bow'], ['poe2', 'Adherent Bow']] as const) {
      const markup = renderToStaticMarkup(<ItemArtwork game={game} kind="base" name={base} item={{ slot: 'Weapon 1', base }} />);
      expect(markup).toContain('/assets/poe2/ai/weapon-bow.webp');
      expect(markup).toContain('data-artwork-status="ai"');
      expect(markup).toContain('AI generated');
    }
  });

  it('rejects a known incompatible exact-name match instead of showing the wrong item', () => {
    const markup = renderToStaticMarkup(<ItemArtwork game="poe2" kind="base" name="Leather Bracers" item={{ slot: 'Gloves', base: 'Leather Bracers' }} />);
    expect(markup).not.toContain('heist-tool.png');
    expect(markup).toContain('gloves-armour-evasion-es.webp');
    expect(markup).toContain('data-artwork-reason="incompatible-metadata"');
  });

  it('reports an unresolved category as missing rather than incorrectly using a wand', () => {
    const markup = renderToStaticMarkup(<ItemArtwork game="poe2" kind="base" name="Unknown Weapon" item={{ slot: 'Weapon 1', base: 'Unknown Weapon' }} />);
    expect(markup).toContain('data-artwork-status="missing"');
    expect(markup).not.toContain('AI generated');
    expect(markup).not.toContain('weapon-wand.webp');
  });

  it('transitions from broken official artwork to AI, then to the reported missing state', () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    const container = document.createElement('div');
    const root = createRoot(container);
    try {
      act(() => root.render(<ItemArtwork game="poe2" kind="base" name="Crude Bow" item={{ slot: 'Weapon 1', base: 'Crude Bow' }} />));
      expect(container.querySelector('[data-artwork-status="official"]')).not.toBeNull();
      act(() => container.querySelector('img')?.dispatchEvent(new Event('error')));
      expect(container.querySelector('[data-artwork-status="ai"]')).not.toBeNull();
      expect(container.textContent).toContain('AI generated');
      act(() => container.querySelector('img')?.dispatchEvent(new Event('error')));
      expect(container.querySelector('[data-artwork-status="missing"]')).not.toBeNull();
      expect(container.textContent).not.toContain('AI generated');
    } finally {
      act(() => root.unmount());
      Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: false });
    }
  });
});
