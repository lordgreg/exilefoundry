import { describe, expect, it } from 'vitest';
import {
  backupName,
  ensurePermission,
  filterUpdateKind,
  ForeignBackupError,
  isFilterFileName,
  isOwnedFilterFile,
  isOwnedFilterName,
  listFilterFiles,
  parseFilterHeader,
  probeFilterDirectory,
  readFilterHeader,
  readFilterText,
  removeFilterFile,
  staleFilterFiles,
  writeFilter,
} from './file-system.ts';
import { generateFilter } from '../core/filter/generate.ts';
import { PRESET_VERSION } from '../compiled-data/index.ts';

describe('isOwnedFilterName', () => {
  it('recognises the files BuildPath writes, and only those', () => {
    expect(isOwnedFilterName('buildpath-minion-leveling-soft.filter')).toBe(
      true,
    );
    expect(isOwnedFilterName('BuildPath-custom.filter')).toBe(true);
    expect(isOwnedFilterName('neversink.filter')).toBe(false);
  });

  it('still recognises files written before the rename', () => {
    // Filters named filterpath-* may already be in a player's folder.
    expect(isOwnedFilterName('filterpath-minion-leveling-soft.filter')).toBe(
      true,
    );
    expect(isOwnedFilterName('FilterPath-custom.filter')).toBe(true);
  });

  it('uses a disjoint PoE 2 namespace', () => {
    expect(isOwnedFilterName('buildpath2-sorceress.filter', 'poe2')).toBe(true);
    expect(isOwnedFilterName('buildpath-sorceress.filter', 'poe2')).toBe(false);
    expect(isOwnedFilterName('buildpath2-necro.filter', 'poe1')).toBe(false);
  });
});

function fileHandle(
  name: string,
  files: Map<string, string>,
  options: { writeError?: Error; aborted?: () => void } = {},
) {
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
          if (options.writeError) throw options.writeError;
          staged = String(data);
        },
        close: async () => { files.set(name, staged); },
        abort: async () => { options.aborted?.(); },
      } as unknown as FileSystemWritableFileStream;
    },
  } as unknown as FileSystemFileHandle;
}

function directory(files: Map<string, string>) {
  return {
    kind: 'directory',
    name: 'Path of Exile',
    async getFileHandle(name: string, options?: { create?: boolean }) {
      if (!files.has(name) && !options?.create) {
        throw new DOMException('missing', 'NotFoundError');
      }
      return fileHandle(name, files);
    },
    async *values() {
      for (const name of files.keys()) yield fileHandle(name, files);
    },
    async removeEntry(name: string) {
      files.delete(name);
    },
  } as unknown as FileSystemDirectoryHandle;
}

const HEADER = `# ========================================================================
# BuildPath 0.10.2 - filter format 1
# Build: Necromancer Summon Skeletons - Witch / Necromancer
# League: Covens
# Presets: abc123
`;

describe('filter updates', () => {
  it('classifies a file as current, version-stale or preset-stale', () => {
    expect(
      filterUpdateKind(
        { appVersion: '1.0.0', presetVersion: 'abc' },
        '1.0.0',
        'abc',
      ),
    ).toBeNull();
    expect(
      filterUpdateKind(
        { appVersion: '0.9.0', presetVersion: 'abc' },
        '1.0.0',
        'abc',
      ),
    ).toBe('version');
    expect(
      filterUpdateKind(
        { appVersion: '1.0.0', presetVersion: 'old' },
        '1.0.0',
        'abc',
      ),
    ).toBe('presets');
    expect(
      filterUpdateKind(
        { appVersion: '0.9.0', presetVersion: null },
        '1.0.0',
        'abc',
      ),
    ).toBe('presets');
  });

  it('never marks a file BuildPath did not write as outdated', () => {
    expect(
      filterUpdateKind(
        { appVersion: null, presetVersion: null },
        '1.0.0',
        'abc',
      ),
    ).toBeNull();
  });

  it('never marks a newer or unrecognised file as outdated', () => {
    expect(
      filterUpdateKind(
        { appVersion: '1.2.0', presetVersion: 'other' },
        '1.0.0',
        'abc',
      ),
    ).toBeNull();
    expect(
      filterUpdateKind(
        { appVersion: 'dev', presetVersion: 'other' },
        '1.0.0',
        'abc',
      ),
    ).toBeNull();
    expect(
      filterUpdateKind(
        { appVersion: '1.0.0', presetVersion: 'abc', formatVersion: 99 },
        '1.0.0',
        'other',
      ),
    ).toBeNull();
  });
});

describe('isOwnedFilterFile', () => {
  it('needs both the BuildPath name and a BuildPath header', () => {
    expect(
      isOwnedFilterFile({ name: 'buildpath-x.filter', appVersion: '1.0.0' }),
    ).toBe(true);
    expect(
      isOwnedFilterFile({ name: 'buildpath-x.filter', appVersion: null }),
    ).toBe(false);
    expect(
      isOwnedFilterFile({ name: 'neversink.filter', appVersion: '1.0.0' }),
    ).toBe(false);
  });
});

describe('generated filters', () => {
  it('are recognised as BuildPath files by their own header', () => {
    const filter = generateFilter({
      selection: { mode: 'family', familyId: 'minion' },
      phase: 'leveling',
      strictness: 'soft',
      version: '9.9.9',
    });
    const header = parseFilterHeader(filter.text);
    expect(header).toMatchObject({
      appVersion: '9.9.9',
      presetVersion: PRESET_VERSION,
      selection: expect.stringContaining('mode=family'),
    });
    expect(
      isOwnedFilterFile({ name: filter.fileName, appVersion: header.appVersion }),
    ).toBe(true);
  });
});

describe('staleFilterFiles', () => {
  const file = (
    name: string,
    appVersion: string | null,
    presetVersion: string | null,
  ) => ({ name, appVersion, presetVersion, formatVersion: appVersion ? 1 : null });

  it('lists only outdated BuildPath files other than the current one', () => {
    const files = [
      file('buildpath-old.filter', '0.9.0', 'abc'),
      file('buildpath-current.filter', '0.9.0', 'abc'),
      file('buildpath-fresh.filter', '1.0.0', 'abc'),
      file('buildpath-newer.filter', '2.0.0', 'zzz'),
      file('buildpath-foreign.filter', null, null),
      file('neversink.filter', null, null),
    ];
    expect(
      staleFilterFiles(files, 'buildpath-current.filter', '1.0.0', 'abc').map(
        (entry) => entry.name,
      ),
    ).toEqual(['buildpath-old.filter']);
  });

  it('matches the current file whatever its letter case', () => {
    const files = [file('BuildPath-Current.filter', '0.9.0', 'abc')];
    expect(
      staleFilterFiles(files, 'buildpath-current.filter', '1.0.0', 'abc'),
    ).toEqual([]);
  });

  it('keeps a file from the same release whose preset hash differs', () => {
    // Which of the two is newer cannot be told from the hash alone.
    const files = [file('buildpath-x.filter', '1.0.0', 'other')];
    expect(staleFilterFiles(files, 'buildpath-y.filter', '1.0.0', 'abc')).toEqual(
      [],
    );
  });
});

describe('filter files', () => {
  it('reads a file header and text, and reports a missing file', async () => {
    const files = new Map([['BuildPath.filter', HEADER]]);
    const handle = directory(files);

    expect(await readFilterHeader(handle, 'BuildPath.filter')).toEqual({
      appVersion: '0.10.2',
      formatVersion: 1,
      presetVersion: 'abc123',
      build: 'Necromancer Summon Skeletons - Witch / Necromancer',
      selection: null,
      game: null,
      ambiguous: false,
    });
    expect(await readFilterText(handle, 'BuildPath.filter')).toBe(HEADER);
    expect(await readFilterHeader(handle, 'missing.filter')).toBeNull();
    expect(await readFilterText(handle, 'missing.filter')).toBeNull();
  });

  it('reads only the start of a file to find its header', async () => {
    // A full read of every filter in the folder is wasteful; the listing must
    // slice the file instead.
    const handle = {
      kind: 'directory',
      name: 'Path of Exile',
      async *values() {
        yield {
          kind: 'file',
          name: 'BuildPath.filter',
          async getFile() {
            return {
              size: 100_000,
              lastModified: 0,
              async text() {
                throw new Error('read the whole file');
              },
              slice(start: number, end?: number) {
                return {
                  async text() {
                    return HEADER.slice(start, end);
                  },
                };
              },
            } as unknown as File;
          },
        };
      },
    } as unknown as FileSystemDirectoryHandle;

    const listed = await listFilterFiles(handle);
    expect(listed[0]).toMatchObject({
      name: 'BuildPath.filter',
      appVersion: '0.10.2',
      presetVersion: 'abc123',
    });
  });

  it('parses the BuildPath header', () => {
    expect(parseFilterHeader(HEADER)).toEqual({
      appVersion: '0.10.2',
      formatVersion: 1,
      presetVersion: 'abc123',
      build: 'Necromancer Summon Skeletons - Witch / Necromancer',
      selection: null,
      game: null,
      ambiguous: false,
    });
    expect(parseFilterHeader('# something else')).toEqual({
      appVersion: null,
      formatVersion: null,
      presetVersion: null,
      build: null,
      selection: null,
      game: null,
      ambiguous: false,
    });
  });

  it('parses a header written before the rename', () => {
    expect(
      parseFilterHeader('# FilterPath 0.40.0 - filter format 2').appVersion,
    ).toBe('0.40.0');
  });

  it('requires an explicit, unambiguous game header for PoE 2 ownership', () => {
    const header = '# BuildPath 1.0.0 - filter format 1\n# Game: poe2\n';
    expect(isOwnedFilterFile({
      name: 'buildpath2-sorceress.filter',
      ...parseFilterHeader(header),
    }, 'poe2')).toBe(true);
    expect(isOwnedFilterFile({
      name: 'buildpath2-sorceress.filter',
      ...parseFilterHeader('# BuildPath 1.0.0 - filter format 1'),
    }, 'poe2')).toBe(false);
    expect(isOwnedFilterFile({
      name: 'buildpath2-sorceress.filter',
      ...parseFilterHeader(`${header}# Game: poe1\n`),
    }, 'poe2')).toBe(false);
    expect(isOwnedFilterFile({
      name: 'buildpath-sorceress.filter',
      ...parseFilterHeader(header),
    }, 'poe2')).toBe(false);
  });

  it('reads the header only from the leading comment block', () => {
    const foreign = `# NeverSink's filter\n\nShow\n# BuildPath 1.0.0 - filter format 1\n# Presets: abc\n`;
    expect(parseFilterHeader(foreign)).toMatchObject({
      appVersion: null,
      presetVersion: null,
    });
    expect(parseFilterHeader(HEADER.replace(/\n/g, '\r\n'))).toMatchObject({
      appVersion: '0.10.2',
      presetVersion: 'abc123',
    });
  });

  it('reads the Selection line a generated filter carries', () => {
    const text = `${HEADER}# Selection: mode=family&family=minion&phase=leveling&strictness=soft\n`;
    expect(parseFilterHeader(text).selection).toBe(
      'mode=family&family=minion&phase=leveling&strictness=soft',
    );
  });

  it('recognises filter names and backups', () => {
    expect(isFilterFileName('BuildPath.filter')).toBe(true);
    expect(isFilterFileName('BuildPath.filter.bak')).toBe(false);
    expect(backupName('a.filter')).toBe('a.filter.bak');
  });

  it('lists only filter files with their versions', async () => {
    const files = new Map([
      ['BuildPath-old.filter', HEADER],
      ['notes.txt', 'ignore'],
    ]);
    const listed = await listFilterFiles(directory(files));
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({
      name: 'BuildPath-old.filter',
      appVersion: '0.10.2',
      formatVersion: 1,
    });
  });

  it('backs up the previous contents before overwriting', async () => {
    const files = new Map([['BuildPath.filter', 'old text']]);
    const result = await writeFilter(
      directory(files),
      'BuildPath.filter',
      'new text',
    );
    expect(result.backup).toBe('BuildPath.filter.bak');
    expect(files.get('BuildPath.filter.bak')).toBe('old text');
    expect(files.get('BuildPath.filter')).toBe('new text');
  });

  it('creates a new filter without a backup', async () => {
    const files = new Map([['other.filter', 'keep me']]);
    const result = await writeFilter(
      directory(files),
      'BuildPath.filter',
      'new text',
    );
    expect(result.backup).toBeNull();
    expect(files.get('BuildPath.filter')).toBe('new text');
    expect(files.get('other.filter')).toBe('keep me');
  });

  it('writes PoE 2 only to its own prefixed, explicitly tagged filename', async () => {
    const files = new Map<string, string>();
    const poe2Text = '# BuildPath 1.0.0 - filter format 1\n# Game: poe2\nShow\n';
    await writeFilter(directory(files), 'buildpath2-sorceress.filter', poe2Text, { game: 'poe2' });
    expect(files.get('buildpath2-sorceress.filter')).toBe(poe2Text);
    await expect(
      writeFilter(directory(files), 'buildpath-sorceress.filter', poe2Text, { game: 'poe2' }),
    ).rejects.toThrow();
    await expect(
      writeFilter(directory(files), 'buildpath2-sorceress.filter', `${HEADER}poe1`, { game: 'poe2' }),
    ).rejects.toThrow();
  });

  it('does not overwrite a PoE 2 file or backup from a PoE 1 write', async () => {
    const poe2 = '# BuildPath 1.0.0 - filter format 1\n# Game: poe2\nShow\n';
    const files = new Map([['buildpath2-x.filter', poe2]]);
    await expect(
      writeFilter(directory(files), 'buildpath2-x.filter', `${HEADER}poe1`, { game: 'poe1' }),
    ).rejects.toThrow();
    expect(files.get('buildpath2-x.filter')).toBe(poe2);
  });

  it('retains the confirmed legacy PoE 1 foreign-file overwrite path', async () => {
    const files = new Map([['buildpath-confirmed.filter', 'user filter']]);
    await writeFilter(directory(files), 'buildpath-confirmed.filter', `${HEADER}new`);
    expect(files.get('buildpath-confirmed.filter.bak')).toBe('user filter');
    expect(files.get('buildpath-confirmed.filter')).toBe(`${HEADER}new`);
  });

  it('removes a PoE 2 filter and only its owned backup when game is explicit', async () => {
    const poe2 = '# BuildPath 1.0.0 - filter format 1\n# Game: poe2\n';
    const files = new Map([
      ['buildpath2-x.filter', poe2],
      ['buildpath2-x.filter.bak', poe2],
      ['other.filter', 'untouched'],
    ]);
    await removeFilterFile(directory(files), 'buildpath2-x.filter', 'poe2');
    expect(files.has('buildpath2-x.filter')).toBe(false);
    expect(files.has('buildpath2-x.filter.bak')).toBe(false);
    expect(files.get('other.filter')).toBe('untouched');
  });

  it('aborts a failed writable stream and leaves the target unchanged', async () => {
    const original = `${HEADER}original`;
    const files = new Map([['buildpath-a.filter', original]]);
    let aborted = false;
    const base = directory(files);
    const handle = {
      ...base,
      async getFileHandle(name: string, options?: { create?: boolean }) {
        if (name === 'buildpath-a.filter') {
          return fileHandle(name, files, {
            writeError: new Error('interrupted'),
            aborted: () => { aborted = true; },
          });
        }
        return base.getFileHandle(name, options);
      },
    } as unknown as FileSystemDirectoryHandle;
    await expect(writeFilter(handle, 'buildpath-a.filter', `${HEADER}next`))
      .rejects.toThrow('interrupted');
    expect(aborted).toBe(true);
    expect(files.get('buildpath-a.filter')).toBe(original);
  });

  it('serializes same-name writes through backup and primary replacement', async () => {
    const name = 'buildpath-serial.filter';
    const initial = `${HEADER}initial`;
    const first = `${HEADER}first`;
    const second = `${HEADER}second`;
    const files = new Map([[name, initial]]);
    const base = directory(files);
    let targetOpens = 0;
    let releaseFirstWrite!: () => void;
    const firstWriteGate = new Promise<void>((resolve) => {
      releaseFirstWrite = resolve;
    });
    const handle = {
      ...base,
      async getFileHandle(entryName: string, options?: { create?: boolean }) {
        const entry = await base.getFileHandle(entryName, options);
        if (entryName !== name) return entry;
        if (options?.create) targetOpens += 1;
        if (options?.create && targetOpens === 1) {
          return {
            ...entry,
            async createWritable() {
              const stream = await entry.createWritable();
              return {
                ...stream,
                async close() {
                  await firstWriteGate;
                  await stream.close();
                },
              };
            },
          };
        }
        return entry;
      },
    } as unknown as FileSystemDirectoryHandle;

    const firstWrite = writeFilter(handle, name, first);
    while (targetOpens < 1) await Promise.resolve();
    const secondWrite = writeFilter(handle, name, second);
    await Promise.resolve();
    await Promise.resolve();
    expect(targetOpens).toBe(1);
    releaseFirstWrite();
    await Promise.all([firstWrite, secondWrite]);
    expect(files.get(name)).toBe(second);
    expect(files.get(`${name}.bak`)).toBe(first);
  });

  it('leaves the target unchanged when writable permission is rejected', async () => {
    const original = `${HEADER}original`;
    const files = new Map([['buildpath-a.filter', original]]);
    const base = directory(files);
    const handle = {
      ...base,
      async getFileHandle(name: string, options?: { create?: boolean }) {
        if (name === 'buildpath-a.filter') {
          return {
            ...(await base.getFileHandle(name, options)),
            async createWritable() {
              throw new DOMException('permission denied', 'NotAllowedError');
            },
          };
        }
        return base.getFileHandle(name, options);
      },
    } as unknown as FileSystemDirectoryHandle;
    await expect(writeFilter(handle, 'buildpath-a.filter', `${HEADER}next`))
      .rejects.toThrow('permission denied');
    expect(files.get('buildpath-a.filter')).toBe(original);
  });

  it('backs up over an earlier BuildPath backup', async () => {
    const files = new Map([
      ['buildpath-a.filter', `${HEADER}new`],
      ['buildpath-a.filter.bak', `${HEADER}old`],
    ]);
    await writeFilter(directory(files), 'buildpath-a.filter', `${HEADER}newest`);
    expect(files.get('buildpath-a.filter.bak')).toBe(`${HEADER}new`);
    expect(files.get('buildpath-a.filter')).toBe(`${HEADER}newest`);
  });

  it('refuses to overwrite a backup BuildPath did not write', async () => {
    const files = new Map([
      ['buildpath-a.filter', `${HEADER}mine`],
      ['buildpath-a.filter.bak', 'my original hand-made filter'],
    ]);
    const attempt = writeFilter(
      directory(files),
      'buildpath-a.filter',
      `${HEADER}new`,
    );
    await expect(attempt).rejects.toBeInstanceOf(ForeignBackupError);
    await expect(attempt).rejects.toThrow(
      'buildpath-a.filter.bak holds a filter ExileFoundry did not write.',
    );
    expect(files.get('buildpath-a.filter.bak')).toBe(
      'my original hand-made filter',
    );
    expect(files.get('buildpath-a.filter')).toBe(`${HEADER}mine`);
  });

  it('overwrites an empty backup', async () => {
    const files = new Map([
      ['buildpath-a.filter', `${HEADER}mine`],
      ['buildpath-a.filter.bak', ''],
    ]);
    await writeFilter(directory(files), 'buildpath-a.filter', `${HEADER}new`);
    expect(files.get('buildpath-a.filter.bak')).toBe(`${HEADER}mine`);
  });

  it('removes a filter and its backup, leaving other files alone', async () => {
    const files = new Map([
      ['buildpath-a.filter', `${HEADER}current`],
      ['buildpath-a.filter.bak', `${HEADER}previous`],
      ['other.filter', 'keep me'],
    ]);
    await removeFilterFile(directory(files), 'buildpath-a.filter');
    expect(files.has('buildpath-a.filter')).toBe(false);
    expect(files.has('buildpath-a.filter.bak')).toBe(false);
    expect(files.get('other.filter')).toBe('keep me');
  });

  it('refuses to remove a file BuildPath did not write', async () => {
    const files = new Map([['buildpath-x.filter', 'a foreign filter']]);
    await expect(
      removeFilterFile(directory(files), 'buildpath-x.filter'),
    ).rejects.toThrow();
    expect(files.get('buildpath-x.filter')).toBe('a foreign filter');
  });

  it('keeps a backup BuildPath did not write when removing', async () => {
    const files = new Map([
      ['buildpath-a.filter', `${HEADER}current`],
      ['buildpath-a.filter.bak', 'my original hand-made filter'],
    ]);
    await removeFilterFile(directory(files), 'buildpath-a.filter');
    expect(files.has('buildpath-a.filter')).toBe(false);
    expect(files.get('buildpath-a.filter.bak')).toBe(
      'my original hand-made filter',
    );
  });

  it('does not remove a PoE 2 backup when removing a PoE 1 file', async () => {
    const poe2 = '# BuildPath 1.0.0 - filter format 1\n# Game: poe2\n';
    const files = new Map([
      ['buildpath-a.filter', `${HEADER}current`],
      ['buildpath-a.filter.bak', poe2],
    ]);
    await removeFilterFile(directory(files), 'buildpath-a.filter');
    expect(files.has('buildpath-a.filter')).toBe(false);
    expect(files.get('buildpath-a.filter.bak')).toBe(poe2);
  });
});

describe('ensurePermission', () => {
  function handle(state: PermissionState, request: PermissionState = 'granted') {
    let requested = false;
    const directory = {
      queryPermission: async () => state,
      requestPermission: async () => {
        requested = true;
        return request;
      },
    } as unknown as FileSystemDirectoryHandle;
    return { directory, requested: () => requested };
  }

  it('returns an existing grant without prompting', async () => {
    const { directory, requested } = handle('granted');
    expect(await ensurePermission(directory)).toBe('granted');
    expect(requested()).toBe(false);
  });

  it('queries without prompting when request is false', async () => {
    const { directory, requested } = handle('prompt');
    expect(await ensurePermission(directory, false)).toBe('prompt');
    expect(requested()).toBe(false);
  });

  it('requests permission when the user asks for it', async () => {
    const { directory, requested } = handle('prompt', 'granted');
    expect(await ensurePermission(directory)).toBe('granted');
    expect(requested()).toBe(true);
  });
});

describe('directory write probe', () => {
  it('writes and removes a temporary file', async () => {
    const files = new Map<string, string>();
    const base = directory(files);
    const removed: Array<{ name: string; content: string }> = [];
    const handle = {
      ...base,
      async removeEntry(name: string) {
        removed.push({ name, content: files.get(name) ?? '' });
        await base.removeEntry(name);
      },
    } as unknown as FileSystemDirectoryHandle;

    const result = await probeFilterDirectory(handle);
    expect(result).toEqual({ read: true, write: 'ok' });
    expect(removed).toHaveLength(1);
    expect(removed[0].name).toMatch(/^\.exilefoundry-write-test-\d+$/);
    expect(removed[0].content).toBe('ExileFoundry write test');
    expect([...files.keys()]).toEqual([]);
  });

  it('reports a read-only folder', async () => {
    const handle = {
      async *values() {},
      async getFileHandle() {
        throw new DOMException('denied', 'NotAllowedError');
      },
    } as unknown as FileSystemDirectoryHandle;
    expect(await probeFilterDirectory(handle)).toEqual({
      read: true,
      write: 'read-only',
    });
  });

  it('reports an unreadable folder', async () => {
    const handle = {
      async *values() {
        throw new DOMException('denied', 'NotAllowedError');
      },
      async getFileHandle() {
        throw new DOMException('denied', 'NotAllowedError');
      },
    } as unknown as FileSystemDirectoryHandle;
    expect(await probeFilterDirectory(handle)).toEqual({
      read: false,
      write: 'error',
    });
  });

  it('acquires both legacy and new Web Lock keys when writing a filter', async () => {
    const acquired: { name: string; mode: string }[] = [];
    const originalNavigator = globalThis.navigator;
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        locks: {
          request: async (
            name: string,
            options: { mode: string },
            callback: () => Promise<unknown>,
          ) => {
            acquired.push({ name, mode: options.mode });
            return callback();
          },
        },
      },
    });
    try {
      const files = new Map<string, string>();
      await writeFilter(directory(files), 'exilefoundry-a.filter', `${HEADER}Show\n`);
      expect(acquired).toEqual([
        { name: 'buildpath-filter-file:exilefoundry-a.filter', mode: 'shared' },
        { name: 'exilefoundry-filter-file:exilefoundry-a.filter', mode: 'exclusive' },
      ]);
    } finally {
      Object.defineProperty(globalThis, 'navigator', {
        configurable: true,
        value: originalNavigator,
      });
    }
  });
});
