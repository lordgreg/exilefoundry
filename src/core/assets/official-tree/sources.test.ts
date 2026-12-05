import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import {
  OFFICIAL_ASSETS_ENV,
  OFFICIAL_ASSETS_URL_PREFIX,
  officialAssetsCacheRoot,
  officialAssetsDevEnabled,
  parseOfficialAssetRequestPath,
} from './cache.ts';
import {
  findOfficialTreeSource,
  officialTreeSourceIds,
  officialTreeSources,
} from './sources.ts';

describe('pinned official tree sources', () => {
  it('pins exactly the three reviewed exports', () => {
    expect(officialTreeSourceIds).toEqual(['poe1-passive', 'poe1-atlas', 'poe2-passive']);
    expect(officialTreeSources.map((source) => ({
      game: source.game,
      kind: source.kind,
      patch: source.patch,
      tag: source.tag,
      commit: source.commit,
    }))).toEqual([
      {
        game: 'poe1',
        kind: 'passive',
        patch: '3.30.0',
        tag: '3.30.0',
        commit: '550fb34ae7fca9ec4d760a2ac845bb2ba1032ec3',
      },
      {
        game: 'poe1',
        kind: 'atlas',
        patch: '3.30.0',
        tag: '3.30.0',
        commit: 'd225501d7a3e52c991309116473908c284075e89',
      },
      {
        game: 'poe2',
        kind: 'passive',
        patch: '0.5.0',
        tag: '0.5.0',
        commit: '8d9b16743be1a43faa3cb150673a2335e66335a2',
      },
    ]);
  });

  it('keeps game-specific repositories and exact source file hashes', () => {
    const passive = findOfficialTreeSource('poe1-passive')!;
    const atlas = findOfficialTreeSource('poe1-atlas')!;
    const poe2 = findOfficialTreeSource('poe2-passive')!;
    expect(passive.repository).toBe('https://github.com/grindinggear/skilltree-export');
    expect(atlas.repository).toBe('https://github.com/grindinggear/atlastree-export');
    expect(poe2.repository).toBe('https://github.com/grindinggear/poe2-skilltree-export');
    for (const source of officialTreeSources) {
      expect(source.tag).toBe(source.patch);
      expect(source.sourceFiles.length).toBeGreaterThan(0);
      for (const file of source.sourceFiles) {
        expect(file.sha256).toMatch(/^[0-9a-f]{64}$/);
      }
      for (const absent of ['item-icons', 'gem-and-support-icons', 'currency-icons', 'class-illustrations', 'character-portraits']) {
        expect(source.categories.absent).toContain(absent);
      }
    }
  });

  it('does not claim item, gem, portrait or public categories', () => {
    const forbidden = ['item-icons', 'gem-and-support-icons', 'currency-icons', 'class-illustrations', 'character-portraits'];
    for (const source of officialTreeSources) {
      for (const category of forbidden) {
        expect(source.categories.present).not.toContain(category);
      }
    }
  });
});

describe('official assets cache and dev URL', () => {
  it('uses the mandated external cache root', () => {
    expect(officialAssetsCacheRoot({ XDG_CACHE_HOME: '/var/cache/dev' }))
      .toBe(join('/var/cache/dev', 'opencode', 'exilefoundry', 'official-assets'));
    expect(officialAssetsCacheRoot({ HOME: '/home/tester' }))
      .toBe(join('/home/tester', '.cache', 'opencode', 'exilefoundry', 'official-assets'));
    expect(() => officialAssetsCacheRoot({})).toThrow(/XDG_CACHE_HOME/);
  });

  it('requires the exact opt-in switch', () => {
    expect(officialAssetsDevEnabled({ [OFFICIAL_ASSETS_ENV]: '1' })).toBe(true);
    for (const value of [undefined, '', '0', 'true', 'yes']) {
      expect(officialAssetsDevEnabled({ [OFFICIAL_ASSETS_ENV]: value })).toBe(false);
    }
  });

  it('parses only manifest-style safe paths under known sources', () => {
    expect(parseOfficialAssetRequestPath(`${OFFICIAL_ASSETS_URL_PREFIX}poe1-passive/assets/frame-0.png`))
      .toEqual({ sourceId: 'poe1-passive', relativePath: 'assets/frame-0.png' });
    expect(parseOfficialAssetRequestPath(`${OFFICIAL_ASSETS_URL_PREFIX}poe2-passive/assets/skills.webp?x=1`))
      .toBeNull();
    expect(parseOfficialAssetRequestPath(`${OFFICIAL_ASSETS_URL_PREFIX}poe1-passive/assets/%2e%2e/secret`))
      .toBeNull();
    expect(parseOfficialAssetRequestPath(`${OFFICIAL_ASSETS_URL_PREFIX}poe1-passive/assets/%2e%2e%2fsecret`))
      .toBeNull();
    expect(parseOfficialAssetRequestPath(`${OFFICIAL_ASSETS_URL_PREFIX}unknown/assets/a.png`))
      .toBeNull();
    expect(parseOfficialAssetRequestPath(`${OFFICIAL_ASSETS_URL_PREFIX}poe1-passive/`)).toBeNull();
  });
});
