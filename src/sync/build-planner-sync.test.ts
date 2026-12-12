import { describe, expect, it } from 'vitest';
import {
  syncBuildPlannerFile,
  type BuildPlannerSnapshotStore,
  type BuildPlannerSyncFiles,
  type BuildPlannerWriteSnapshot,
} from './build-planner-sync.ts';
import { hashText } from './snapshot.ts';

const FILE = 'exilefoundry-minion-army-infernalist.build';
const OLD = '{"name":"old"}\n';
const NEXT = '{"name":"next"}\n';

function harness(options: {
  snapshot?: BuildPlannerWriteSnapshot | null;
  file?: string | null;
  afterWrite?: string | null;
  failWrite?: boolean;
}) {
  const writes: { name: string; text: string }[] = [];
  const saved: BuildPlannerWriteSnapshot[] = [];
  const files: BuildPlannerSyncFiles = {
    async readText() {
      return options.file === undefined ? OLD : options.file;
    },
    async write(name, text) {
      if (options.failWrite) throw new Error('disk full');
      writes.push({ name, text });
    },
  };
  const store: BuildPlannerSnapshotStore = {
    async load() {
      return options.snapshot === undefined
        ? { fileName: FILE, textHash: hashText(OLD) }
        : options.snapshot;
    },
    async save(snapshot) {
      saved.push(snapshot);
    },
  };
  // The second read checks the written file; the first inspects the old one.
  let reads = 0;
  const originalRead = files.readText;
  files.readText = async (name) => {
    reads += 1;
    if (reads === 1) return originalRead(name);
    return options.afterWrite === undefined ? NEXT : options.afterWrite;
  };
  return { files, store, writes, saved };
}

describe('syncBuildPlannerFile', () => {
  it('does nothing without a file ExileFoundry wrote before', async () => {
    const { files, store, writes } = harness({ snapshot: null });
    await expect(syncBuildPlannerFile(files, store, { fileName: FILE, text: NEXT }))
      .resolves.toEqual({ ok: false, reason: 'no-snapshot' });
    expect(writes).toEqual([]);
  });

  it('rewrites a verified pre-snapshot file for the same guide', async () => {
    const { files, store, writes, saved } = harness({ snapshot: null });
    await expect(
      syncBuildPlannerFile(files, store, {
        fileName: FILE,
        text: NEXT,
        verifyText: (text) => text === OLD,
      }),
    ).resolves.toEqual({ ok: true, wrote: true });
    expect(writes).toEqual([{ name: FILE, text: NEXT }]);
    expect(saved).toEqual([{ fileName: FILE, textHash: hashText(NEXT) }]);
  });

  it('refuses a file that changed outside ExileFoundry', async () => {
    const { files, store, writes } = harness({ file: '{"name":"edited"}\n' });
    await expect(syncBuildPlannerFile(files, store, { fileName: FILE, text: NEXT }))
      .resolves.toEqual({ ok: false, reason: 'file-changed' });
    expect(writes).toEqual([]);
  });

  it('rewrites an unchanged old file and stores the new snapshot', async () => {
    const { files, store, writes, saved } = harness({});
    await expect(syncBuildPlannerFile(files, store, { fileName: FILE, text: NEXT }))
      .resolves.toEqual({ ok: true, wrote: true });
    expect(writes).toEqual([{ name: FILE, text: NEXT }]);
    expect(saved).toEqual([{ fileName: FILE, textHash: hashText(NEXT) }]);
  });

  it('skips an already current file without writing', async () => {
    const { files, store, writes, saved } = harness({});
    await expect(syncBuildPlannerFile(files, store, { fileName: FILE, text: OLD }))
      .resolves.toEqual({ ok: true, wrote: false });
    expect(writes).toEqual([]);
    expect(saved).toEqual([]);
  });

  it('fails and keeps the old snapshot when the write throws', async () => {
    const { files, store, saved } = harness({ failWrite: true });
    await expect(syncBuildPlannerFile(files, store, { fileName: FILE, text: NEXT }))
      .resolves.toEqual({ ok: false, reason: 'write-failed' });
    expect(saved).toEqual([]);
  });

  it('fails when the written file does not read back', async () => {
    const { files, store, saved } = harness({ afterWrite: OLD });
    await expect(syncBuildPlannerFile(files, store, { fileName: FILE, text: NEXT }))
      .resolves.toEqual({ ok: false, reason: 'write-failed' });
    expect(saved).toEqual([]);
  });

  it('does not recreate a deleted file', async () => {
    const { files, store, writes } = harness({ file: null });
    await expect(syncBuildPlannerFile(files, store, { fileName: FILE, text: NEXT }))
      .resolves.toEqual({ ok: false, reason: 'missing-file' });
    expect(writes).toEqual([]);
  });
});
