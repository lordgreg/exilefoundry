import { describe, expect, it } from 'vitest';
import {
  buildOfficialTreeManifest,
  parseOfficialTreeManifest,
  serializeOfficialTreeManifest,
  validateIndividualAssetReferences,
  validateSpritesheetPairs,
  validateTreeData,
  type OfficialTreeManifest,
} from './manifest.ts';
import type { OfficialTreeSource } from './sources.ts';

const pinnedHash = 'b'.repeat(64);

function syntheticSource(overrides: Partial<OfficialTreeSource> = {}): OfficialTreeSource {
  return {
    id: 'synthetic-passive',
    game: 'poe1',
    kind: 'passive',
    title: 'Synthetic passive tree',
    repository: 'https://github.com/example/synthetic-tree',
    tag: '9.9.9',
    commit: 'a'.repeat(40),
    patch: '9.9.9',
    dataFile: 'data.json',
    assetMode: 'individual-files',
    sourceFiles: [{ path: 'data.json', sha256: pinnedHash }],
    categories: {
      present: ['passive-tree-data', 'passive-node-spritesheets'],
      absent: ['item-icons', 'gem-and-support-icons'],
    },
    ...overrides,
  };
}

const manifestInput = {
  files: [
    { path: 'assets/frame-0.png', bytes: 7, sha256: 'c'.repeat(64) },
    { path: 'data.json', bytes: 3, sha256: pinnedHash },
  ],
  nodes: 4,
  groups: 2,
  classes: 1,
  spriteSheets: 1,
};

describe('official tree manifest', () => {
  it('is deterministic regardless of input file order', () => {
    const source = syntheticSource();
    const first = buildOfficialTreeManifest(source, manifestInput);
    const second = buildOfficialTreeManifest(source, {
      ...manifestInput,
      files: [...manifestInput.files].reverse(),
    });
    expect(serializeOfficialTreeManifest(first)).toBe(serializeOfficialTreeManifest(second));
    expect(first.files.map((file) => file.path)).toEqual(['assets/frame-0.png', 'data.json']);
    expect(first.source.originUrl).toBe('https://github.com/example/synthetic-tree.git');
    expect(first.permissions.publicDisplay).toBe('allowed');
  });

  it('round-trips through the pinned-source parser', () => {
    const source = syntheticSource();
    const manifest = buildOfficialTreeManifest(source, manifestInput);
    const parsed = parseOfficialTreeManifest(serializeOfficialTreeManifest(manifest), source);
    expect(parsed).toEqual(manifest);
  });

  it('rejects unsafe paths, duplicate files and inventory mismatches', () => {
    const source = syntheticSource();
    expect(() => buildOfficialTreeManifest(source, {
      ...manifestInput,
      files: [manifestInput.files[0], { path: '../data.json', bytes: 3, sha256: pinnedHash }],
    })).toThrow(/safe relative path/);
    expect(() => buildOfficialTreeManifest(source, {
      ...manifestInput,
      files: [manifestInput.files[0], manifestInput.files[0]],
    })).toThrow(/duplicate/);
    const manifest = JSON.parse(serializeOfficialTreeManifest(
      buildOfficialTreeManifest(source, manifestInput),
    )) as OfficialTreeManifest & { inventory: { totalFiles: number } };
    manifest.inventory.totalFiles += 1;
    expect(() => parseOfficialTreeManifest(JSON.stringify(manifest), source)).toThrow(/totalFiles/);
  });

  it('rejects a manifest with altered rights or a different pin', () => {
    const source = syntheticSource();
    const document = JSON.parse(serializeOfficialTreeManifest(
      buildOfficialTreeManifest(source, manifestInput),
    )) as { permissions: Record<string, string> };
    document.permissions.publicDisplay = 'prohibited';
    expect(() => parseOfficialTreeManifest(JSON.stringify(document), source)).toThrow(/publicDisplay/);
    expect(() => parseOfficialTreeManifest(
      serializeOfficialTreeManifest(buildOfficialTreeManifest(source, manifestInput)),
      syntheticSource({ commit: 'd'.repeat(40) }),
    )).toThrow(/does not match pinned source/);
  });
});

describe('official tree data pairing', () => {
  it('accepts a PoE 1 passive shape and rejects a PoE 2 shape', () => {
    const source = syntheticSource();
    const poe1 = {
      tree: 'Default',
      classes: [{ name: 'Witch' }],
      nodes: { 1: {} },
      groups: { 0: {} },
      sprites: { frame: { '0.5': { filename: 'frame-0.png' } } },
    };
    expect(validateTreeData(source, poe1)).toEqual({ nodes: 1, groups: 1, classes: 1 });
    const poe2 = {
      tree: 'Default',
      classes: [{ name: 'Witch' }],
      nodes: { 1: {} },
      groups: { 0: {} },
      edges: [],
    };
    expect(() => validateTreeData(source, poe2)).toThrow(/sprites/);
  });

  it('distinguishes atlas kind and PoE 2 game data', () => {
    const atlas = syntheticSource({ kind: 'atlas', categories: { present: ['atlas-tree-data'], absent: [] } });
    expect(validateTreeData(atlas, {
      tree: 'Atlas',
      nodes: { 1: {} },
      groups: { 0: {} },
      sprites: { frame: {} },
    })).toEqual({ nodes: 1, groups: 1, classes: 0 });
    expect(() => validateTreeData(atlas, {
      tree: 'Default',
      nodes: { 1: {} },
      groups: { 0: {} },
      sprites: {},
    })).toThrow(/does not match/);
    const poe2 = syntheticSource({
      game: 'poe2',
      assetMode: 'spritesheet-pairs',
      categories: { present: ['passive-tree-data'], absent: [] },
    });
    expect(validateTreeData(poe2, {
      tree: 'Default',
      classes: [{ name: 'Witch' }],
      nodes: { 1: {} },
      groups: { 0: {} },
      edges: [],
    })).toEqual({ nodes: 1, groups: 1, classes: 1 });
    expect(() => validateTreeData(poe2, {
      tree: 'Default',
      classes: [{ name: 'Witch' }],
      nodes: { 1: {} },
      groups: { 0: {} },
      sprites: {},
    })).toThrow(/edges/);
  });

  it('accepts the 1.0 per-node connection shape without a top-level edges array', () => {
    const poe2 = syntheticSource({
      game: 'poe2',
      assetMode: 'spritesheet-pairs',
      categories: { present: ['passive-tree-data'], absent: [] },
    });
    const data = {
      tree: 'Default',
      classes: [{ name: 'Witch' }],
      nodes: {
        1: { skill: 1, out: ['2'] },
        2: { skill: 2, connections: [{ to: '1', orbit: 0 }] },
      },
      groups: { 0: {} },
    };
    expect(validateTreeData(poe2, data)).toEqual({ nodes: 2, groups: 1, classes: 1 });
    expect(() => validateTreeData(poe2, {
      ...data,
      nodes: { 1: { skill: 1 }, 2: { skill: 2 } },
    })).toThrow(/connections/);
  });
});

describe('official tree asset references', () => {
  it('matches CDN basenames to local files without using the URL', () => {
    const sprites = {
      frame: {
        '0.5': { filename: 'https://web.poecdn.com/image/passive-skill/frame-0.png?abc', coords: {} },
        '1': { filename: 'https://web.poecdn.com/image/passive-skill/frame-1.png', coords: {} },
      },
    };
    expect(validateIndividualAssetReferences(sprites, ['frame-1.png', 'frame-0.png'])).toBe(2);
    expect(() => validateIndividualAssetReferences(sprites, ['frame-0.png'])).toThrow(/missing/);
    expect(() => validateIndividualAssetReferences(sprites, ['frame-0.png', 'frame-1.png', 'extra.png']))
      .toThrow(/unreferenced/);
  });

  it('requires Spritesheet JSON and webp pairs', () => {
    const json = new Map([['skills', {
      meta: { image: 'skills.webp', size: { w: 10, h: 10 } },
      frames: { node: { frame: { x: 0, y: 0, w: 1, h: 1 } } },
    }]]);
    expect(validateSpritesheetPairs(json, ['skills.webp'])).toBe(1);
    expect(() => validateSpritesheetPairs(json, [])).toThrow(/miss graphics/);
    expect(() => validateSpritesheetPairs(new Map([['skills', {
      meta: { image: 'other.webp' },
      frames: { node: { frame: { x: 0, y: 0, w: 1, h: 1 } } },
    }]]), ['skills.webp'])).toThrow(/points at/);
  });
});
