import type { ReactElement, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResolveAssetResult } from '../../core/assets/resolve.ts';
import type { AssetOperation } from '../../core/assets/permissions.ts';
import AssetImage from './AssetImage.tsx';
import AssetPlaceholder from './AssetPlaceholder.tsx';

const testState = vi.hoisted(() => ({
  trusted: new WeakSet<object>(),
  failedIdentity: undefined as string | undefined,
}));

// Isolate successful UI rendering without changing the production resolver policy.
vi.mock('../../core/assets/resolve.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../core/assets/resolve.ts')>();
  return {
    ...actual,
    isTrustedResolveAssetResult: (value: unknown) =>
      value !== null && typeof value === 'object' && testState.trusted.has(value),
  };
});

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  return {
    ...actual,
    useState: (initial: string | undefined) => [
      testState.failedIdentity ?? initial,
      (next: string) => { testState.failedIdentity = next; },
    ],
  };
});

function authorizedResult(
  kind: 'local' | 'remote',
  operations: readonly AssetOperation[],
  canonicalId = 'synthetic-item',
): ResolveAssetResult {
  const result = {
    descriptor: {
      kind,
      game: 'poe2',
      entityType: 'item',
      canonicalId,
      alt: 'Synthetic item',
      accessibleLabel: 'Synthetic item icon',
      ...(kind === 'local' ? { localPath: 'synthetic/items/test icon.png' } : {}),
      ...(kind === 'remote' ? { remoteUrl: `https://synthetic.invalid/${canonicalId}.png` } : {}),
    },
    decisions: operations.map((operation) => ({
      operation,
      state: 'allowed' as const,
      evidenceRef: 'isolated-ui-test-only',
    })),
  } as ResolveAssetResult;
  testState.trusted.add(result);
  return result;
}

function imageChild(result: ResolveAssetResult): ReactElement<Record<string, unknown>> {
  const root = AssetImage({ result }) as ReactElement<{ children: ReactNode }>;
  return root.props.children as ReactElement<Record<string, unknown>>;
}

describe('AssetImage rendering with isolated trusted-resolver mock', () => {
  beforeEach(() => {
    testState.failedIdentity = undefined;
  });

  it('renders local and remote artwork only with their required mocked decisions', () => {
    const local = imageChild(authorizedResult('local', ['display', 'redistribute']));
    expect(local.type).toBe('img');
    expect(local.props.src).toBe('/synthetic/items/test%20icon.png');
    expect(local.props.alt).toBe('Synthetic item icon');

    const remote = imageChild(authorizedResult('remote', ['display', 'access']));
    expect(remote.type).toBe('img');
    expect(remote.props.src).toBe('https://synthetic.invalid/synthetic-item.png');
  });

  it('renders placeholders when required operations are missing', () => {
    for (const result of [
      authorizedResult('local', ['display']),
      authorizedResult('remote', ['display']),
      authorizedResult('remote', ['access']),
    ]) {
      expect(imageChild(result).type).toBe(AssetPlaceholder);
    }
  });

  it('falls back after an image error and retries when the asset identity changes', () => {
    const first = authorizedResult('remote', ['display', 'access'], 'first');
    const firstImage = imageChild(first);
    expect(firstImage.type).toBe('img');
    (firstImage.props.onError as () => void)();
    expect(imageChild(first).type).toBe(AssetPlaceholder);

    const second = authorizedResult('remote', ['display', 'access'], 'second');
    const secondImage = imageChild(second);
    expect(secondImage.type).toBe('img');
    expect(secondImage.props.src).toBe('https://synthetic.invalid/second.png');
  });
});
