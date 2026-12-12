import { describe, expect, it } from 'vitest';
import { SITE_NAME, SITE_ORIGIN } from '../core/site.ts';
import { ForeignBackupError } from './file-system.ts';
import {
  isOwnedBuildFile,
  isOwnedBuildName,
  parseBuildFile,
  validateBuildArtifact,
  writeBuildFile,
} from './build-files.ts';

function fileHandle(name: string, files: Map<string, string>) {
  return {
    kind: 'file',
    name,
    async getFile() {
      const text = files.get(name) ?? '';
      return {
        text: async () => text,
        size: text.length,
        lastModified: 0,
      } as File;
    },
    async createWritable() {
      let staged = '';
      return {
        write: async (data: unknown) => {
          staged = String(data);
        },
        close: async () => {
          files.set(name, staged);
        },
        abort: async () => undefined,
      } as unknown as FileSystemWritableFileStream;
    },
  } as unknown as FileSystemFileHandle;
}

function directory(files: Map<string, string>) {
  return {
    kind: 'directory',
    name: 'BuildPlanner',
    async getFileHandle(name: string, options?: { create?: boolean }) {
      if (!files.has(name) && !options?.create) {
        throw new DOMException('missing', 'NotFoundError');
      }
      return fileHandle(name, files);
    },
  } as unknown as FileSystemDirectoryHandle;
}

function buildText(name = 'Test Build') {
  return `${JSON.stringify({
    name,
    author: SITE_NAME,
    link: `${SITE_ORIGIN}/build.html?game=poe2`,
    passives: ['spells18'],
    skills: [{ id: 'Metadata/Items/Gems/SkillGemSpark' }],
    inventory_slots: [{ inventory_id: 'Weapon1', additional_text: '<b>{Wand}' }],
  })}\n`;
}

const OWNED = 'exilefoundry-arc-stormweaver-maps-entry.build';

describe('Build Planner files', () => {
  it('accepts only the current portable filename and owned body', () => {
    expect(isOwnedBuildName(OWNED)).toBe(true);
    expect(isOwnedBuildName('Arc Build.build')).toBe(false);
    expect(isOwnedBuildName('exilefoundry-arc.build.bak')).toBe(false);
    expect(
      isOwnedBuildFile({
        fileName: OWNED,
        author: SITE_NAME,
        link: `${SITE_ORIGIN}/`,
      }),
    ).toBe(true);
    expect(
      isOwnedBuildFile({
        fileName: OWNED,
        author: 'Someone else',
        link: `${SITE_ORIGIN}/`,
      }),
    ).toBe(false);
  });

  it('parses the parts the page lists', () => {
    expect(parseBuildFile(buildText('Arc'))).toMatchObject({
      name: 'Arc',
      author: SITE_NAME,
    });
    expect(parseBuildFile('not json')).toBeNull();
  });

  it('validates before download or write', () => {
    expect(validateBuildArtifact(OWNED, buildText())).toMatchObject({ ok: true });
    expect(validateBuildArtifact('Arc.build', buildText())).toMatchObject({
      ok: false,
      reason: 'file-name',
    });
    expect(
      validateBuildArtifact(
        OWNED,
        JSON.stringify({ name: 'x', author: 'Other', link: SITE_ORIGIN }),
      ),
    ).toMatchObject({ ok: false, reason: 'not-owned' });
  });

  it('writes an owned build and keeps one backup', async () => {
    const files = new Map<string, string>();
    const handle = directory(files);
    await writeBuildFile(handle, OWNED, buildText('first'));
    expect(files.get(OWNED)).toContain('first');

    const { backup } = await writeBuildFile(handle, OWNED, buildText('second'));
    expect(backup).toBe(`${OWNED}.bak`);
    expect(files.get(`${OWNED}.bak`)).toContain('first');
    expect(files.get(OWNED)).toContain('second');
  });

  it('never overwrites a foreign build or backup', async () => {
    const foreign = JSON.stringify({ name: 'Other', author: 'x', link: 'https://x' });
    const files = new Map<string, string>([[OWNED, foreign]]);
    await expect(writeBuildFile(directory(files), OWNED, buildText())).rejects.toThrow(
      'was not written by ExileFoundry',
    );

    const withForeignBackup = new Map<string, string>([
      [OWNED, buildText()],
      [`${OWNED}.bak`, foreign],
    ]);
    await expect(
      writeBuildFile(directory(withForeignBackup), OWNED, buildText('next')),
    ).rejects.toBeInstanceOf(ForeignBackupError);
  });
});
