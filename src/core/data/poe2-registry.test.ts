import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import registry from './poe2-registry.json';
import review from './poe2-registry-review.json';
import { POE2_TARGET } from '../games/capabilities.ts';

describe('PoE 2 development registry', () => {
  it('pins the reviewed names to the client and source reference', () => {
    expect(review.targetBuildId).toBe(POE2_TARGET.steamBuildId);
    expect(review.dataCommit).toBe(POE2_TARGET.dataCommit);
    expect(registry.meta).toEqual({
      targetBuildId: POE2_TARGET.steamBuildId,
      dataCommit: POE2_TARGET.dataCommit,
      dataExport: POE2_TARGET.dataExport,
    });
    expect(registry.classes).toEqual(review.classes.map(({ name }) => name).sort());
    expect(registry.bases).toEqual(review.bases.map(({ name }) => name).sort());
  });

  it('gives every client-probed name an exact probe fixture', () => {
    for (const [condition, entries] of [
      ['Class', review.classes],
      ['BaseType', review.bases],
    ] as const) {
      for (const { name, probe, clientLoad } of entries) {
        if (clientLoad !== 'accepted') continue;
        if (probe === null) throw new Error(`${name} has no probe fixture`);
        const path = new URL(
          `../filter/poe2/fixtures/filter-probes/${probe}.filter`,
          import.meta.url,
        );
        const lines = readFileSync(path, 'utf8').split('\n').map((line) => line.trim());
        expect(lines, probe).toContain(`${condition} == "${name}"`);
      }
    }
  });

  it('records load and matching outcomes separately for all reviewed names', () => {
    const entries = [...review.classes, ...review.bases];
    expect(entries).toHaveLength(585);
    expect(entries.filter(({ clientLoad }) => clientLoad === 'accepted')).toHaveLength(16);
    expect(entries.filter(({ clientLoad }) => clientLoad === 'not-tested')).toHaveLength(569);
    expect(entries.filter(({ clientMatch }) => clientMatch === 'matched').map(({ name }) => name).sort())
      .toEqual(['Gold', 'Waystones']);
    expect(entries.filter(({ clientMatch }) => clientMatch === 'not-tested')).toHaveLength(583);
  });
});
