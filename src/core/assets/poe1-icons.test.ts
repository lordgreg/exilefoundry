import { describe, expect, it } from 'vitest';
import {
  parsePoe1IconManifest,
  parsePoe1IconRequestPath,
  poe1IconKey,
  poe1IconUrl,
} from './poe1-icons.ts';

function validManifest(): Record<string, unknown> {
  return {
    schemaVersion: 1,
    source: 'https://web.poecdn.com/image/',
    retrievedAt: '2026-12-07T00:00:00.000Z',
    icons: {
      'gem:Arc': {
        kind: 'gem',
        name: 'Arc',
        file: 'arc.png',
        artPath: 'Art/2DItems/Gems/Arc.dds',
        pixelSha256: 'a'.repeat(64),
        bytes: 1234,
        artVia: 'base-item',
      },
    },
  };
}

describe('PoE 1 icon manifest', () => {
  it('parses a valid manifest and keys entries by kind and name', () => {
    const manifest = parsePoe1IconManifest(validManifest());
    expect(manifest.icons[poe1IconKey('gem', 'Arc')]?.file).toBe('arc.png');
    expect(poe1IconKey('gem', 'Arc')).toBe('gem:Arc');
  });

  it('rejects a key that does not match the entry kind and name', () => {
    const manifest = validManifest();
    (manifest.icons as Record<string, unknown>)['gem:Fireball'] = {
      ...(manifest.icons as Record<string, Record<string, unknown>>)['gem:Arc'],
    };
    expect(() => parsePoe1IconManifest(manifest)).toThrow(/does not match/);
  });

  it('rejects unsafe file names and art paths', () => {
    const unsafeFile = validManifest();
    ((unsafeFile.icons as Record<string, Record<string, unknown>>)['gem:Arc']!).file = '../arc.png';
    expect(() => parsePoe1IconManifest(unsafeFile)).toThrow(/unsafe file name/);

    const unsafeArt = validManifest();
    ((unsafeArt.icons as Record<string, Record<string, unknown>>)['gem:Arc']!).artPath =
      'Art/../../secret.dds';
    expect(() => parsePoe1IconManifest(unsafeArt)).toThrow(/invalid art path/);
  });

  it('rejects bad checksums and byte counts', () => {
    const badSha = validManifest();
    ((badSha.icons as Record<string, Record<string, unknown>>)['gem:Arc']!).pixelSha256 = 'not-a-sha';
    expect(() => parsePoe1IconManifest(badSha)).toThrow(/pixel hash/);

    const badBytes = validManifest();
    ((badBytes.icons as Record<string, Record<string, unknown>>)['gem:Arc']!).bytes = 0;
    expect(() => parsePoe1IconManifest(badBytes)).toThrow(/byte count/);
  });

  it('builds CDN URLs only from safe art paths', () => {
    expect(poe1IconUrl('Art/2DItems/Gems/Arc.dds'))
      .toBe('https://web.poecdn.com/image/Art/2DItems/Gems/Arc.png');
    expect(() => poe1IconUrl('Art/../secret.dds')).toThrow(/invalid/i);
  });

  it('accepts only manifest-shaped request paths', () => {
    expect(parsePoe1IconRequestPath('/__poe1-icons/arc.png')).toBe('arc.png');
    expect(parsePoe1IconRequestPath('/__poe1-icons/..%2Fsecret.png')).toBeNull();
    expect(parsePoe1IconRequestPath('/__poe1-icons/sub/arc.png')).toBeNull();
    expect(parsePoe1IconRequestPath('/__official-assets/arc.png')).toBeNull();
  });
});
