import { describe, expect, it } from 'vitest';
import { SITE_NAME, SITE_ORIGIN } from '../core/site.ts';
import { ForeignBackupError } from './file-system.ts';
import { hashText } from './snapshot.ts';
import {
  isOwnedBuildFile,
  isOwnedBuildName,
  managedBuildStatus,
  removeManagedBuildFile,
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
    async removeEntry(name: string) { files.delete(name); },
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

describe('managed Build Planner file clearing', () => {
  const saved = buildText('saved');
  const latest = buildText('latest');
  const snapshot = { fileName: OWNED, textHash: hashText(saved) };

  it('distinguishes a verified outdated export from an unverified or edited one', () => {
    expect(managedBuildStatus(OWNED, null, latest, snapshot)).toBe('not-saved');
    expect(managedBuildStatus(OWNED, saved, saved, snapshot)).toBe('current');
    expect(managedBuildStatus(OWNED, saved, latest, snapshot)).toBe('outdated');
    expect(managedBuildStatus(OWNED, saved, saved, null)).toBe('problem');
    expect(managedBuildStatus(OWNED, buildText('edited'), latest, snapshot)).toBe('problem');
  });

  it('clears only the confirmed managed file and keeps its backup', async () => {
    const files = new Map([[OWNED, saved], [`${OWNED}.bak`, 'keep']]);
    let cleared = false;
    await removeManagedBuildFile(directory(files), OWNED, latest,
      async () => snapshot, async () => { cleared = true; });
    expect(files.has(OWNED)).toBe(false);
    expect(files.get(`${OWNED}.bak`)).toBe('keep');
    expect(cleared).toBe(true);
  });

  it('does not remove an externally edited, untracked or different-guide file', async () => {
    const different = saved.replace('game=poe2', 'game=poe2#build=other');
    for (const [current, recorded] of [
      [saved, null],
      [buildText('edited'), snapshot],
      [different, { fileName: OWNED, textHash: hashText(different) }],
    ] as const) {
      const files = new Map([[OWNED, current]]);
      await expect(removeManagedBuildFile(directory(files), OWNED, latest,
        async () => recorded, async () => { throw new Error('must not clear'); })).rejects.toThrow('not removed');
      expect(files.get(OWNED)).toBe(current);
    }
  });

  it('does not recreate a removed file or overwrite an edit after an automatic check', async () => {
    const files = new Map<string, string>();
    const handle = directory(files);
    await expect(writeBuildFile(handle, OWNED, latest, saved)).rejects.toThrow('not overwritten');
    expect(files.has(OWNED)).toBe(false);
    files.set(OWNED, 'changed');
    await expect(writeBuildFile(handle, OWNED, latest, saved)).rejects.toThrow('not overwritten');
    expect(files.get(OWNED)).toBe('changed');
  });
});
