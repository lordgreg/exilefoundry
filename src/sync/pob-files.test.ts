import { describe, expect, it } from 'vitest';
import { pobFileName, pobTextHash, syncPobFile } from './pob-files.ts';
import type { BuildPlannerWriteSnapshot } from './build-planner-sync.ts';

const NAME = 'exilefoundry-poe2-guide.xml';
const OLD = '<PathOfBuilding><Build level="1"/></PathOfBuilding>';
const NEXT = '<PathOfBuilding><Build level="2"/></PathOfBuilding>';
const EDITED = '<PathOfBuilding><Build level="91"/></PathOfBuilding>';

async function harness(current: string | null, tracked: boolean, fail = false) {
  let text = current;
  let snapshot: BuildPlannerWriteSnapshot | null = tracked
    ? { fileName: NAME, textHash: await pobTextHash(OLD) }
    : null;
  let writes = 0;
  let reads = 0;
  return {
    files: {
      async readText() { reads++; return text; },
      async write(_name: string, value: string) {
        if (fail) throw new Error('Permission revoked');
        writes++;
        text = value;
      },
    },
    store: {
      async load() { return snapshot; },
      async save(value: BuildPlannerWriteSnapshot) { snapshot = value; },
    },
    result: () => ({ text, snapshot, writes, reads }),
  };
}

describe('managed PoB XML files', () => {
  it('uses separate filenames for the two games and refuses path traversal', () => {
    expect(pobFileName('poe1', 'guide')).toBe('exilefoundry-poe1-guide.xml');
    expect(pobFileName('poe2', 'guide')).toBe(NAME);
    expect(() => pobFileName('poe1', '../foreign')).toThrow();
  });

  it('creates and fingerprints the XML only on explicit save', async () => {
    const { files, store, result } = await harness(null, false);
    expect(await syncPobFile(files, store, { fileName: NAME, xml: OLD, explicitSave: false }))
      .toEqual({ ok: false, reason: 'missing-file' });
    expect(result().writes).toBe(0);
    expect(await syncPobFile(files, store, { fileName: NAME, xml: OLD, explicitSave: true }))
      .toEqual({ ok: true, wrote: true });
    expect(result()).toMatchObject({ text: OLD, writes: 1, snapshot: { fileName: NAME, textHash: await pobTextHash(OLD) } });
  });

  it('updates untouched files and avoids writes when unchanged', async () => {
    const { files, store, result } = await harness(OLD, true);
    expect(await syncPobFile(files, store, { fileName: NAME, xml: NEXT, explicitSave: false }))
      .toEqual({ ok: true, wrote: true });
    expect(await syncPobFile(files, store, { fileName: NAME, xml: NEXT, explicitSave: false }))
      .toEqual({ ok: true, wrote: false });
    expect(result()).toMatchObject({ text: NEXT, writes: 1, snapshot: { textHash: await pobTextHash(NEXT) } });
  });

  it.each([false, true])('preserves personal edits even when explicitSave=%s', async (explicitSave) => {
    const { files, store, result } = await harness(EDITED, true);
    expect(await syncPobFile(files, store, { fileName: NAME, xml: NEXT, explicitSave }))
      .toEqual({ ok: false, reason: 'file-changed' });
    expect(result()).toMatchObject({ text: EDITED, writes: 0, snapshot: { textHash: await pobTextHash(OLD) } });
  });

  it('does not silently adopt or overwrite an untracked XML', async () => {
    const { files, store, result } = await harness(OLD, false);
    expect(await syncPobFile(files, store, { fileName: NAME, xml: OLD, explicitSave: false }))
      .toEqual({ ok: false, reason: 'untracked-file' });
    expect(await syncPobFile(files, store, { fileName: NAME, xml: NEXT, explicitSave: true }))
      .toEqual({ ok: false, reason: 'untracked-file' });
    expect(await syncPobFile(files, store, { fileName: NAME, xml: OLD, explicitSave: true }))
      .toEqual({ ok: true, wrote: false });
    expect(result()).toMatchObject({ text: OLD, writes: 0, snapshot: { textHash: await pobTextHash(OLD) } });
  });

  it('refuses a concurrent change observed before writing', async () => {
    const { files, store, result } = await harness(OLD, true);
    const originalRead = files.readText;
    files.readText = async () => {
      const current = await originalRead();
      return result().reads === 2 ? EDITED : current;
    };
    expect(await syncPobFile(files, store, { fileName: NAME, xml: NEXT, explicitSave: false }))
      .toEqual({ ok: false, reason: 'file-changed' });
    expect(result().writes).toBe(0);
  });

  it('keeps the previous fingerprint if a write fails', async () => {
    const { files, store, result } = await harness(OLD, true, true);
    expect(await syncPobFile(files, store, { fileName: NAME, xml: NEXT, explicitSave: false }))
      .toEqual({ ok: false, reason: 'write-failed' });
    expect(result()).toMatchObject({ text: OLD, snapshot: { textHash: await pobTextHash(OLD) } });
  });
});
