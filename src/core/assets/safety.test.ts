import { describe, expect, it } from 'vitest';
import type { Asset } from './types';
import { decideRetry } from './retry';
import { promoteLastValidRegistry, validatePromotionCandidate, type PromotionIo } from './promotion';

const policy = { maxAttempts: 3, maxDelayMs: 1000, baseDelayMs: 100 };
const asset: Asset = {
  game: 'poe1', id: 'synthetic', name: 'Synthetic',
  representation: { kind: 'glyph' }, provenance: { source: 'synthetic', license: 'unset' },
};

describe('offline sync safety utilities', () => {
  it('does not retry terminal validation or license failures', () => {
    expect(decideRetry(1, { retryable: true, terminalKind: 'validation' }, policy)).toEqual({ retry: false, delayMs: 0 });
    expect(decideRetry(1, { retryable: true, terminalKind: 'license' }, policy)).toEqual({ retry: false, delayMs: 0 });
    expect(decideRetry(1, { retryable: false }, policy).retry).toBe(false);
  });

  it('bounds attempt count, exponential backoff and Retry-After', () => {
    expect(decideRetry(2, { retryable: true }, policy)).toEqual({ retry: true, delayMs: 200 });
    expect(decideRetry(1, { retryable: true, retryAfterMs: 9000 }, policy).delayMs).toBe(1000);
    expect(decideRetry(3, { retryable: true }, policy).retry).toBe(false);
  });

  it('rejects duplicate IDs and alias collisions before replacement', async () => {
    const first = { ...asset, id: 'first', aliases: ['shared'] };
    const second = { ...asset, id: 'second', aliases: ['shared'] };
    let writes = 0;
    const io: PromotionIo = {
      async readFile() { throw new Error('not expected'); },
      async writeFile() { writes++; },
      async rename() {}, async unlink() {},
    };
    const request = {
      registryPath: 'registry', candidate: [asset, asset], game: 'poe1' as const,
      provider: { providerId: 'source', fixtureOnly: false }, requires: ['cache'] as const,
    };
    expect(() => validatePromotionCandidate(request.candidate, 'poe1')).toThrow('duplicate ID');
    await expect(promoteLastValidRegistry(request, io)).rejects.toThrow('duplicate ID');
    const collision = { ...request, candidate: [first, second] };
    expect(() => validatePromotionCandidate(collision.candidate, 'poe1')).toThrow('full validation');
    await expect(promoteLastValidRegistry(collision, io)).rejects.toThrow('full validation');
    expect(writes).toBe(0);
  });

  it('rejects alias-to-ID collisions regardless of candidate order before I/O', async () => {
    const aliasOwner = { ...asset, id: 'first', aliases: ['second'] };
    const collidingId = { ...asset, id: 'second' };
    let writes = 0;
    const io: PromotionIo = { async readFile() { throw new Error('not expected'); }, async writeFile() { writes++; }, async rename() {}, async unlink() {} };
    for (const candidate of [[aliasOwner, collidingId], [collidingId, aliasOwner]]) {
      expect(() => validatePromotionCandidate(candidate, 'poe1')).toThrow('alias conflicts');
      await expect(promoteLastValidRegistry({
        registryPath: 'registry', candidate, game: 'poe1',
        provider: { providerId: 'source', fixtureOnly: false }, requires: ['cache'],
      }, io)).rejects.toThrow('alias conflicts');
    }
    expect(writes).toBe(0);
  });

  it('keeps promotion disabled despite fabricated permission evidence', async () => {
    let writes = 0;
    const io: PromotionIo = {
      async readFile() { throw new Error('not expected'); },
      async writeFile() { writes++; },
      async rename() {}, async unlink() {},
    };
    const request = {
      registryPath: 'registry', candidate: [asset], game: 'poe1' as const,
      provider: { providerId: 'source', fixtureOnly: false },
      evidence: { sourceId: 'source', evidenceId: 'fabricated', cache: true, convert: true, publicDisplay: true, redistribute: true },
      requires: ['cache'] as const,
    };
    await expect(promoteLastValidRegistry(request, io)).rejects.toThrow('disabled until a trusted complete-snapshot contract');
    await expect(promoteLastValidRegistry({
      ...request, evidence: { ...request.evidence, cache: false },
    }, io)).rejects.toThrow('disabled until a trusted complete-snapshot contract');
    await expect(promoteLastValidRegistry({
      ...request, provider: { providerId: 'synthetic', fixtureOnly: true },
    }, io)).rejects.toThrow('Synthetic');
    expect(writes).toBe(0);
  });
});
