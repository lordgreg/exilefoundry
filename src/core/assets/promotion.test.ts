import { describe, expect, it, vi } from 'vitest';

vi.mock('./promotion-policy', () => ({
  isPromotionAuthorized: vi.fn(() => true),
}));

import { isPromotionAuthorized } from './promotion-policy';
import * as promotion from './promotion';
import type { Asset } from './types';
import type { PromotionIo } from './promotion';

const asset: Asset = {
  game: 'poe1',
  id: 'synthetic',
  name: 'Synthetic',
  representation: { kind: 'glyph' },
  provenance: { source: 'synthetic', license: 'unset' },
};

describe('production registry promotion boundary', () => {
  it('does not expose the internal atomic writer through the promotion API', () => {
    expect('writeRegistryAtomically' in promotion).toBe(false);
  });

  it('stays disabled even when the permission policy is mocked as authorized', async () => {
    let registryFile = '{"keep":"unchanged"}';
    const before = registryFile;
    const io: PromotionIo = {
      async readFile() { return registryFile; },
      async writeFile() { registryFile = 'staged'; },
      async rename() { registryFile = 'replaced'; },
      async unlink() { registryFile = 'removed'; },
    };
    expect(isPromotionAuthorized('trusted-looking-source', 'poe1', ['cache'])).toBe(true);
    vi.mocked(isPromotionAuthorized).mockClear();

    for (const candidate of [[asset], []]) {
      await expect(promotion.promoteLastValidRegistry({
        registryPath: 'registry',
        candidate,
        game: 'poe1',
        provider: { providerId: 'trusted-looking-source', fixtureOnly: false },
        requires: ['cache'],
      }, io)).rejects.toThrow('disabled until a trusted complete-snapshot contract');
    }

    expect(isPromotionAuthorized).not.toHaveBeenCalled();
    expect(registryFile).toBe(before);
  });

  it('validates malformed candidates before any promotion I/O', async () => {
    const io: PromotionIo = {
      async readFile() { throw new Error('read must not run'); },
      async writeFile() { throw new Error('write must not run'); },
      async rename() { throw new Error('rename must not run'); },
      async unlink() { throw new Error('unlink must not run'); },
    };
    const malformedCandidates = [
      [null],
      [{ ...asset, aliases: 123 }],
    ];
    for (const candidate of malformedCandidates) {
      await expect(promotion.promoteLastValidRegistry({
        registryPath: 'registry',
        candidate: candidate as unknown as readonly Asset[],
        game: 'poe1',
        provider: { providerId: 'source', fixtureOnly: false },
        requires: ['cache'],
      }, io)).rejects.toThrow('Candidate registry failed full validation');
    }
    expect(() => promotion.validatePromotionCandidate(null as unknown as readonly Asset[], 'poe1'))
      .toThrow('assets must be an array');
  });
});
