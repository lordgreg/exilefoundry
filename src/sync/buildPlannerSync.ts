import { hashText } from './snapshot.ts';

/** What ExileFoundry last wrote to one Build Planner file. */
export interface BuildPlannerWriteSnapshot {
  fileName: string;
  textHash: string;
}

export type BuildPlannerSyncReason =
  | 'no-snapshot'
  | 'missing-file'
  | 'file-changed'
  | 'permission'
  | 'write-failed';

export type BuildPlannerSyncResult =
  | { ok: true; wrote: boolean }
  | { ok: false; reason: BuildPlannerSyncReason };

export interface BuildPlannerSyncFiles {
  readText(name: string): Promise<string | null>;
  write(name: string, text: string): Promise<void>;
}

export interface BuildPlannerSnapshotStore {
  load(fileName: string): Promise<BuildPlannerWriteSnapshot | null>;
  save(snapshot: BuildPlannerWriteSnapshot): Promise<void>;
}

/**
 * Rewrites a Build Planner file only when the stored snapshot proves the file
 * on disk is still the one ExileFoundry wrote and the generated build moved on.
 * The game watches the folder, so this is a normal write; anything else is left
 * alone for the user to check.
 */
export async function syncBuildPlannerFile(
  files: BuildPlannerSyncFiles,
  store: BuildPlannerSnapshotStore,
  request: { fileName: string; text: string },
): Promise<BuildPlannerSyncResult> {
  const snapshot = await store.load(request.fileName);
  if (!snapshot) return { ok: false, reason: 'no-snapshot' };

  const current = await files.readText(request.fileName);
  if (current === null) return { ok: false, reason: 'missing-file' };
  if (hashText(current) !== snapshot.textHash) {
    return { ok: false, reason: 'file-changed' };
  }
  if (current === request.text) return { ok: true, wrote: false };

  try {
    await files.write(request.fileName, request.text);
  } catch {
    return { ok: false, reason: 'write-failed' };
  }

  const written = await files.readText(request.fileName);
  if (written !== request.text) return { ok: false, reason: 'write-failed' };

  await store.save({
    fileName: request.fileName,
    textHash: hashText(request.text),
  });
  return { ok: true, wrote: true };
}
