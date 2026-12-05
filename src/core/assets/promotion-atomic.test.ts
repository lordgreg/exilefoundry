import { describe, expect, it } from 'vitest';
import { writeRegistryAtomically } from './promotion-atomic-internal';
import { validateAssetCandidate, validateAssetRegistryDocument } from './candidate-validation';
import type { Asset } from './types';
import type { PromotionIo } from './promotion-atomic-internal';

const poe1Asset: Asset = {
  game: 'poe1',
  id: 'poe1-item',
  name: 'Synthetic PoE 1 item',
  representation: { kind: 'glyph' },
  provenance: { source: 'synthetic', license: 'unset' },
};
const poe2Asset: Asset = {
  ...poe1Asset,
  game: 'poe2',
  id: 'poe2-item',
  name: 'Synthetic PoE 2 item',
};

const registryText = (poe1: Asset = poe1Asset, poe2: Asset = poe2Asset) => JSON.stringify({
  meta: { version: '1.0.0', generatedAt: '2026-01-01T00:00:00Z' },
  assets: {
    poe1: { [poe1.id]: poe1 },
    poe2: { [poe2.id]: poe2 },
  },
});

describe('internal atomic registry replacement', () => {
  it.each([
    ['poe1', poe1Asset, poe2Asset],
    ['poe2', poe2Asset, poe1Asset],
  ] as const)('replaces only %s and validates the final combined registry', async (game, target, otherGame) => {
    let registryFile = registryText();
    const staged = new Map<string, string>();
    let stagedDocument: unknown;
    const io: PromotionIo = {
      async readFile() { return registryFile; },
      async writeFile(path, contents) {
        stagedDocument = JSON.parse(contents);
        validateAssetRegistryDocument(stagedDocument);
        staged.set(path, contents);
      },
      async rename(from, to) {
        expect(to).toBe('registry');
        registryFile = staged.get(from)!;
      },
      async unlink(path) { staged.delete(path); },
    };
    const replacement = { ...target, id: `${target.id}-replacement` };

    await writeRegistryAtomically('registry', [replacement], game, io);

    const promoted = JSON.parse(registryFile);
    expect(promoted.assets[game]).toEqual({
      [replacement.id]: validateAssetCandidate([replacement], game)[0],
    });
    expect(promoted.assets[otherGame.game]).toEqual({ [otherGame.id]: otherGame });
    validateAssetRegistryDocument(promoted);
  });

  it('preserves the registry and removes staging after an atomic rename failure', async () => {
    let registryFile = registryText();
    const before = registryFile;
    const staged = new Map<string, string>();
    const io: PromotionIo = {
      async readFile() { return registryFile; },
      async writeFile(path, contents) { staged.set(path, contents); },
      async rename() { throw new Error('rename failed'); },
      async unlink(path) { staged.delete(path); },
    };

    await expect(writeRegistryAtomically('registry', [{ ...poe1Asset, id: 'replacement' }], 'poe1', io))
      .rejects.toThrow('rename failed');
    expect(registryFile).toBe(before);
    expect(staged.size).toBe(0);
  });

  it('does not stage malformed candidates or invalid existing registries', async () => {
    let writeCount = 0;
    const io: PromotionIo = {
      async readFile() { return JSON.stringify({ meta: {}, assets: {} }); },
      async writeFile() { writeCount++; },
      async rename() {},
      async unlink() {},
    };
    await expect(writeRegistryAtomically('registry', [null] as unknown as Asset[], 'poe1', io))
      .rejects.toThrow('Candidate registry failed full validation');
    await expect(writeRegistryAtomically('registry', [poe1Asset], 'poe1', io))
      .rejects.toThrow('Existing registry failed JSON Schema validation');
    expect(writeCount).toBe(0);
  });
});
