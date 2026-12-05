import { describe, expect, it, vi } from 'vitest';
import { promoteLastValidRegistry } from './promotion';
import { isPromotionAuthorized } from './promotion-policy';
import type { Asset } from './types';
import type { PromotionIo } from './promotion';

const synthetic: Asset = {
  game: 'poe1',
  id: 'synthetic',
  name: 'Synthetic',
  representation: { kind: 'glyph' },
  provenance: { source: 'synthetic', license: 'unset' },
};

describe('promotion permission policy', () => {
  it('rejects empty and runtime-invalid use lists', () => {
    expect(isPromotionAuthorized('approved-looking-source', 'poe1', [])).toBe(false);
    expect(isPromotionAuthorized('approved-looking-source', 'poe1', ['cache', 'unknown' as never])).toBe(false);
  });

  it('keeps production promotion disabled while the policy is empty, without touching storage', async () => {
    let existingRegistry = '{"preserve":"exactly"}';
    const before = existingRegistry;
    const staged = new Map<string, string>();
    const writeFile = vi.fn<PromotionIo['writeFile']>(async (path, contents) => {
      staged.set(path, contents);
    });
    const readFile = vi.fn<PromotionIo['readFile']>(async () => existingRegistry);
    const rename = vi.fn<PromotionIo['rename']>(async (from, to) => {
      existingRegistry = staged.get(from) ?? `renamed:${to}`;
    });
    const unlink = vi.fn<PromotionIo['unlink']>(async (path) => { staged.delete(path); });
    await expect(promoteLastValidRegistry({
      registryPath: 'registry',
      candidate: [synthetic],
      game: 'poe1',
      provider: { providerId: 'approved-looking-source', fixtureOnly: false },
      requires: ['cache'],
    }, { readFile, writeFile, rename, unlink })).rejects.toThrow('disabled until a trusted complete-snapshot contract');
    expect(readFile).not.toHaveBeenCalled();
    expect(writeFile).not.toHaveBeenCalled();
    expect(rename).not.toHaveBeenCalled();
    expect(unlink).not.toHaveBeenCalled();
    expect(existingRegistry).toBe(before);
    expect(staged.size).toBe(0);
  });
});
