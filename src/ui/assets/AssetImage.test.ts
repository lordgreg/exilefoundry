import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ResolveAssetResult } from '../../core/assets/resolve.ts';
import { isTrustedResolveAssetResult, resolveAsset } from '../../core/assets/resolve.ts';
import { createEmptyRegistry } from '../../core/assets/compile.ts';
import type { AssetOperation } from '../../core/assets/permissions.ts';
import AssetImage, { approvedAssetUrl } from './AssetImage.tsx';
import AttributeIcon from './AttributeIcon.tsx';
import ItemIcon from './ItemIcon.tsx';

function result(
  kind: 'placeholder' | 'local' | 'remote' = 'placeholder',
  decisions: ResolveAssetResult['decisions'] = [],
  extra: Record<string, unknown> = {},
): ResolveAssetResult {
  return {
    descriptor: {
      kind,
      game: 'poe1',
      entityType: 'item',
      canonicalId: 'synthetic-item',
      alt: 'Synthetic item',
      accessibleLabel: 'Synthetic item icon',
      ...(kind === 'local' ? { localPath: 'synthetic/items/test icon.png' } : {}),
      ...(kind === 'remote' ? { remoteUrl: 'https://assets.invalid/synthetic.png' } : {}),
      ...extra,
    },
    decisions,
  } as ResolveAssetResult;
}

const allowed = (operations: AssetOperation[]) => operations.map((operation) => ({
  operation,
  state: 'allowed' as const,
  evidenceRef: 'synthetic-test-evidence',
}));

describe('asset UI components', () => {
  it('accepts resolver-issued immutable results but rejects structural copies', () => {
    const registry = createEmptyRegistry({ version: 'test', generatedAt: 'test' });
    const issued = resolveAsset(registry, new Map(), {
      game: 'poe2',
      entityType: 'item',
      canonicalId: 'missing',
      alt: 'Unavailable item',
      operations: ['display'],
    });

    expect(isTrustedResolveAssetResult(issued)).toBe(true);
    expect(Object.isFrozen(issued)).toBe(true);
    expect(Object.isFrozen(issued.descriptor)).toBe(true);
    expect(Object.isFrozen(issued.decisions)).toBe(true);
    expect(approvedAssetUrl(issued, '/app/')).toBeUndefined();
    expect(isTrustedResolveAssetResult({ ...issued })).toBe(false);
  });

  it('renders the synthetic category/game placeholder accessibly', () => {
    const html = renderToStaticMarkup(createElement(AssetImage, { result: result() }));
    expect(html).toContain('role="img"');
    expect(html).toContain('Artwork unavailable: Synthetic item icon');
    expect(html).toContain('Wraeclast');
    expect(html).not.toContain('<img');
  });

  it('rejects denied, missing, contradictory and malformed asset decisions', () => {
    const denied = result('remote', [{ operation: 'display', state: 'denied', evidenceRef: null }]);
    const missingAccess = result('remote', allowed(['display']));
    const contradictory = result('remote', [
      ...allowed(['display', 'access']),
      { operation: 'access', state: 'denied', evidenceRef: null },
    ]);
    const malformed = result('remote', allowed(['display', 'access']), { remoteUrl: 'javascript:alert(1)' });

    for (const candidate of [denied, missingAccess, contradictory, malformed]) {
      const html = renderToStaticMarkup(createElement(AssetImage, { result: candidate }));
      expect(html).not.toContain('<img');
      expect(html).not.toContain('assets.invalid');
      expect(html).not.toContain('javascript:');
      expect(html).toContain('role="img"');
    }

    const badDescriptor = result('local', allowed(['display', 'redistribute']), { localPath: '../secret.png' });
    expect(renderToStaticMarkup(createElement(AssetImage, { result: badDescriptor }))).not.toContain('<img');
  });

  it('does not render a caller-fabricated remote grant', () => {
    const candidate = result('remote', allowed(['display', 'access']));

    expect(approvedAssetUrl(candidate, '/app/')).toBeUndefined();
    const html = renderToStaticMarkup(createElement(AssetImage, { result: candidate }));
    expect(html).not.toContain('<img');
    expect(html).not.toContain('assets.invalid');
    expect(html).toContain('role="img"');
  });

  it('does not render a caller-fabricated local grant', () => {
    const candidate = result('local', allowed(['display', 'redistribute']));
    const html = renderToStaticMarkup(createElement(AssetImage, { result: candidate }));
    expect(html).not.toContain('<img');
    expect(approvedAssetUrl(candidate, '/app/')).toBeUndefined();
    expect(html).toContain('role="img"');
  });

  it('supports decorative images and rarity semantics independent of color', () => {
    const html = renderToStaticMarkup(createElement(ItemIcon, {
      result: result(),
      rarity: 'unique',
      decorative: true,
    }));
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('aria-label="Synthetic item icon"');
    expect(html).not.toContain('Unique item');
  });

  it('exposes rarity text to assistive technology for nondecorative icons', () => {
    const html = renderToStaticMarkup(createElement(ItemIcon, {
      result: result(),
      rarity: 'unique',
    }));
    expect(html).toContain('Unique item');
    expect(html).toContain('Synthetic item icon');
  });

  it('labels each synthetic attribute explicitly and supports decorative mode', () => {
    for (const [attribute, label] of [
      ['strength', 'Strength'],
      ['dexterity', 'Dexterity'],
      ['intelligence', 'Intelligence'],
    ] as const) {
      expect(renderToStaticMarkup(createElement(AttributeIcon, { attribute }))).toContain(`aria-label="${label}"`);
    }
    const decorative = renderToStaticMarkup(createElement(AttributeIcon, {
      attribute: 'strength',
      decorative: true,
    }));
    expect(decorative).toContain('aria-hidden="true"');
    expect(decorative).not.toContain('aria-label');
  });
});
