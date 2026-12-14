import type { WriteSnapshot } from './snapshot.ts';
import type { BuildPlannerWriteSnapshot } from './build-planner-sync.ts';
import type { GameId } from '../core/games/types.ts';

const DB_NAME = 'filterpath';
const STORE = 'handles';
const DIRECTORY_KEY = 'filters-directory';
const SNAPSHOTS_KEY = 'filters-writes';
const BUILD_PLANNER_DIRECTORY_KEY = 'buildplanner-directory';
const BUILD_PLANNER_SNAPSHOTS_KEY = 'buildplanner-writes';

/** Separate folder memories: filters and the PoE 2 Build Planner. */
export type HandleKind = 'filters' | 'build-planner' | 'pob';

function keys(game: GameId, kind: HandleKind = 'filters') {
  if (kind === 'pob') {
    return { directory: `pob-directory:${game}`, snapshots: `pob-writes:${game}` };
  }
  if (kind === 'build-planner') {
    return {
      directory: `${BUILD_PLANNER_DIRECTORY_KEY}:${game}`,
      snapshots: `${BUILD_PLANNER_SNAPSHOTS_KEY}:${game}`,
    };
  }
  return game === 'poe1'
    ? { directory: DIRECTORY_KEY, snapshots: SNAPSHOTS_KEY }
    : { directory: `${DIRECTORY_KEY}:${game}`, snapshots: `${SNAPSHOTS_KEY}:${game}` };
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transaction<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDatabase().then(
    (database) =>
      new Promise<T>((resolve, reject) => {
        let tx: IDBTransaction;
        try {
          tx = database.transaction(STORE, mode);
        } catch (error) {
          database.close();
          reject(error);
          return;
        }
        let settled = false;
        let result: T;
        const settle = (error?: unknown) => {
          if (settled) return;
          settled = true;
          database.close();
          if (error) reject(error);
          else resolve(result);
        };
        tx.oncomplete = () => settle();
        tx.onerror = () => settle(tx.error);
        tx.onabort = () =>
          settle(tx.error ?? new DOMException('Transaction aborted', 'AbortError'));

        let request: IDBRequest<T>;
        try {
          request = run(tx.objectStore(STORE));
        } catch (error) {
          settle(error);
          try {
            tx.abort();
          } catch {
            // The original request setup error is the useful failure.
          }
          return;
        }
        const onSuccess = request.onsuccess;
        request.onsuccess = (event) => {
          onSuccess?.call(request, event);
          result = request.result;
        };
        request.onerror = () => settle(request.error);
      }),
  );
}

export async function saveDirectoryHandle(
  handle: FileSystemDirectoryHandle,
  game: GameId = 'poe1',
  kind: HandleKind = 'filters',
): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  await transaction('readwrite', (store) => store.put(handle, keys(game, kind).directory));
}

export async function loadDirectoryHandle(
  game: GameId = 'poe1',
  kind: HandleKind = 'filters',
): Promise<FileSystemDirectoryHandle | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const value = await transaction<FileSystemDirectoryHandle | undefined>(
      'readonly',
      (store) => store.get(keys(game, kind).directory),
    );
    return value ?? null;
  } catch {
    return null;
  }
}

export async function clearDirectoryHandle(
  game: GameId = 'poe1',
  kind: HandleKind = 'filters',
): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const gameKeys = keys(game, kind);
  await transaction('readwrite', (store) => {
    store.delete(gameKeys.snapshots);
    return store.delete(gameKeys.directory);
  });
}

async function readSnapshots<T = WriteSnapshot>(
  game: GameId,
  kind: HandleKind = 'filters',
): Promise<Record<string, T>> {
  if (typeof indexedDB === 'undefined') return {};
  try {
    const value = await transaction<Record<string, T> | undefined>(
      'readonly',
      (store) => store.get(keys(game, kind).snapshots),
    );
    return value && typeof value === 'object' ? value : {};
  } catch {
    return {};
  }
}

/** What ExileFoundry last wrote to this file, if it is still remembered. */
export async function loadWriteSnapshot(
  fileName: string,
  game: GameId = 'poe1',
  kind: HandleKind = 'filters',
): Promise<WriteSnapshot | null> {
  const snapshots = await readSnapshots(game, kind);
  return snapshots[fileName.toLowerCase()] ?? null;
}

export async function saveWriteSnapshot(
  snapshot: WriteSnapshot,
  game: GameId = 'poe1',
  kind: HandleKind = 'filters',
): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const snapshotKey = keys(game, kind).snapshots;
    await transaction('readwrite', (store) => {
      const request = store.get(snapshotKey);
      request.onsuccess = () => {
        const snapshots = request.result && typeof request.result === 'object'
          ? { ...request.result as Record<string, WriteSnapshot> }
          : {};
        snapshots[snapshot.fileName.toLowerCase()] = snapshot;
        store.put(snapshots, snapshotKey);
      };
      return request;
    });
  } catch {
    // Losing a snapshot only disables an automatic rewrite later.
  }
}

/** What ExileFoundry last wrote to one Build Planner file, if remembered. */
export async function loadBuildPlannerWriteSnapshot(
  fileName: string,
  game: GameId = 'poe2',
): Promise<BuildPlannerWriteSnapshot | null> {
  const snapshots = await readSnapshots<BuildPlannerWriteSnapshot>(game, 'build-planner');
  return snapshots[fileName.toLowerCase()] ?? null;
}

export async function saveBuildPlannerWriteSnapshot(
  snapshot: BuildPlannerWriteSnapshot,
  game: GameId = 'poe2',
): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const snapshotKey = keys(game, 'build-planner').snapshots;
    await transaction('readwrite', (store) => {
      const request = store.get(snapshotKey);
      request.onsuccess = () => {
        const snapshots = request.result && typeof request.result === 'object'
          ? { ...request.result as Record<string, BuildPlannerWriteSnapshot> }
          : {};
        snapshots[snapshot.fileName.toLowerCase()] = snapshot;
        store.put(snapshots, snapshotKey);
      };
      return request;
    });
  } catch {
    // Losing a snapshot only disables an automatic rewrite later.
  }
}

export async function clearWriteSnapshot(
  fileName: string,
  game: GameId = 'poe1',
  kind: HandleKind = 'filters',
): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const snapshotKey = keys(game, kind).snapshots;
    await transaction('readwrite', (store) => {
      const request = store.get(snapshotKey);
      request.onsuccess = () => {
        const snapshots = request.result && typeof request.result === 'object'
          ? { ...request.result as Record<string, WriteSnapshot> }
          : {};
        delete snapshots[fileName.toLowerCase()];
        store.put(snapshots, snapshotKey);
      };
      return request;
    });
  } catch {
    // Nothing to clear.
  }
}

/** PoB XML files are stored separately from filter and in-game Build Planner snapshots. */
export async function loadPobWriteSnapshot(
  fileName: string,
  game: GameId,
): Promise<BuildPlannerWriteSnapshot | null> {
  const snapshots = await readSnapshots<BuildPlannerWriteSnapshot>(game, 'pob');
  return snapshots[fileName.toLowerCase()] ?? null;
}

export async function savePobWriteSnapshot(
  snapshot: BuildPlannerWriteSnapshot,
  game: GameId,
): Promise<void> {
  if (typeof indexedDB === 'undefined') throw new Error('Persistent browser storage is unavailable.');
  const snapshotKey = keys(game, 'pob').snapshots;
  await transaction('readwrite', (store) => {
    const request = store.get(snapshotKey);
    request.onsuccess = () => {
      const snapshots = request.result && typeof request.result === 'object'
        ? { ...request.result as Record<string, BuildPlannerWriteSnapshot> }
        : {};
      snapshots[snapshot.fileName.toLowerCase()] = snapshot;
      store.put(snapshots, snapshotKey);
    };
    return request;
  });
}
