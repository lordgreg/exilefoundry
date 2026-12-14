import { beforeEach, describe, expect, it } from 'vitest';
import type { WriteSnapshot } from './snapshot.ts';
import {
  clearDirectoryHandle,
  loadDirectoryHandle,
  loadWriteSnapshot,
  loadPobWriteSnapshot,
  saveDirectoryHandle,
  saveWriteSnapshot,
  savePobWriteSnapshot,
} from './handles.ts';

type Request<T> = IDBRequest<T> & { onsuccess: ((event: Event) => void) | null };

function installIndexedDb(): {
  records: Map<string, unknown>;
  abortNextTransaction: () => void;
  throwNextPut: () => void;
  closeCount: () => number;
} {
  const records = new Map<string, unknown>();
  let transactionTail = Promise.resolve();
  let abortNext = false;
  let shouldThrowOnPut = false;
  let closedDatabases = 0;
  const indexedDB = {
    open: () => {
      const request = {
        result: undefined as typeof database | undefined,
        onsuccess: null as ((event: Event) => void) | null,
      };
      queueMicrotask(() => {
        request.result = database;
        request.onsuccess?.({ target: request } as unknown as Event);
      });
      return request;
    },
  };
  const database = {
    createObjectStore: () => {},
    close: () => {
      closedDatabases += 1;
    },
    transaction: () => {
      const previous = transactionTail;
      let release!: () => void;
      transactionTail = new Promise<void>((resolve) => {
        release = resolve;
      });
      let active = false;
      const operations: Array<() => void> = [];
      const tx: {
        oncomplete: (() => void) | null;
        onabort: (() => void) | null;
        objectStore: () => IDBObjectStore;
        pending: number;
        error: DOMException | null;
        abort: () => void;
      } = {
        oncomplete: null,
        onabort: null,
        pending: 0,
        error: null,
        objectStore: () => store as unknown as IDBObjectStore,
        abort: () => {
          tx.error = new DOMException('Aborted', 'AbortError');
          tx.onabort?.();
          release();
        },
      };
      void previous.then(() => {
        active = true;
        flush();
        if (abortNext) {
          abortNext = false;
          tx.abort();
        }
      });
      const finish = () => {
        queueMicrotask(() => {
          if (tx.pending === 0 && active) {
            active = false;
            tx.oncomplete?.();
            release();
          }
        });
      };
      const flush = () => {
        if (!active) return;
        for (const operation of operations.splice(0)) operation();
      };
      const request = <T>(run: () => T): Request<T> => {
        tx.pending += 1;
        const result: { result?: T; onsuccess: ((event: Event) => void) | null } = {
          onsuccess: null,
        };
        operations.push(() => queueMicrotask(() => {
          result.result = run();
          result.onsuccess?.({ target: result } as unknown as Event);
          tx.pending -= 1;
          finish();
        }));
        flush();
        return result as Request<T>;
      };
      const store = {
        get: (key: IDBValidKey) => request(() => records.get(String(key))),
        put: (value: unknown, key: IDBValidKey) =>
          (() => {
            if (shouldThrowOnPut) {
              shouldThrowOnPut = false;
              throw new DOMException('Cannot clone handle', 'DataCloneError');
            }
            return request(() => {
            records.set(String(key), value);
            return key;
            });
          })(),
        delete: (key: IDBValidKey) =>
          request(() => {
            records.delete(String(key));
            return undefined;
          }),
      };
      return tx;
    },
  };
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: indexedDB });
  return {
    records,
    abortNextTransaction: () => {
      abortNext = true;
    },
    throwNextPut: () => {
      shouldThrowOnPut = true;
    },
    closeCount: () => closedDatabases,
  };
}

let records: Map<string, unknown>;
let abortNextTransaction: () => void;
let throwNextPut: () => void;
let closeCount: () => number;

beforeEach(() => {
  const fake = installIndexedDb();
  records = fake.records;
  abortNextTransaction = fake.abortNextTransaction;
  throwNextPut = fake.throwNextPut;
  closeCount = fake.closeCount;
});

describe('game-scoped folder storage', () => {
  it('keeps PoE 2 handles and same-name write snapshots separate from seeded PoE 1 records', async () => {
    const legacyHandle = { name: 'legacy-poe1' } as FileSystemDirectoryHandle;
    const poe2Handle = { name: 'poe2-folder' } as FileSystemDirectoryHandle;
    records.set('filters-directory', legacyHandle);
    const poe1Snapshot: WriteSnapshot = {
      fileName: 'same.filter',
      selection: {} as WriteSnapshot['selection'],
      rules: [],
      textHash: 'poe1',
      appVersion: '1',
      presetVersion: 'poe1-preset',
      formatVersion: 1,
    };
    const poe2Snapshot = { ...poe1Snapshot, textHash: 'poe2', presetVersion: 'poe2-preset' };
    records.set('filters-writes', { 'same.filter': poe1Snapshot });

    expect(await loadDirectoryHandle('poe2')).toBeNull();
    expect(records.get('filters-directory')).toBe(legacyHandle);
    expect(await loadWriteSnapshot('same.filter', 'poe2')).toBeNull();
    await saveDirectoryHandle(poe2Handle, 'poe2');
    await Promise.all([
      saveWriteSnapshot(poe2Snapshot, 'poe2'),
      saveWriteSnapshot({ ...poe2Snapshot, fileName: 'other.filter' }, 'poe2'),
    ]);

    expect(await loadDirectoryHandle('poe1')).toBe(legacyHandle);
    expect(await loadDirectoryHandle('poe2')).toBe(poe2Handle);
    expect(await loadWriteSnapshot('same.filter', 'poe1')).toEqual(poe1Snapshot);
    expect(await loadWriteSnapshot('same.filter', 'poe2')).toEqual(poe2Snapshot);
    expect(await loadWriteSnapshot('other.filter', 'poe2')).toMatchObject({
      fileName: 'other.filter',
    });
    await clearDirectoryHandle('poe2');
    expect(await loadDirectoryHandle('poe1')).toBe(legacyHandle);
    expect(await loadWriteSnapshot('same.filter', 'poe1')).toEqual(poe1Snapshot);
    expect(await loadDirectoryHandle('poe2')).toBeNull();
  });

  it('settles an aborted transaction and leaves the other game untouched', async () => {
    const handle = { name: 'poe1' } as FileSystemDirectoryHandle;
    records.set('filters-directory', handle);
    const closedBefore = closeCount();
    abortNextTransaction();
    expect(await loadDirectoryHandle('poe2')).toBeNull();
    expect(closeCount()).toBe(closedBefore + 1);
    expect(records.get('filters-directory')).toBe(handle);
  });

  it('closes the database when a request setup throws synchronously', async () => {
    const closedBefore = closeCount();
    throwNextPut();
    await expect(
      saveDirectoryHandle({ name: 'uncloneable' } as FileSystemDirectoryHandle, 'poe2'),
    ).rejects.toMatchObject({ name: 'DataCloneError' });
    expect(closeCount()).toBe(closedBefore + 1);
  });
});

describe('PoB folder storage', () => {
  it('isolates PoB snapshots from filters, Build Planner and the other game', async () => {
    const first = { name: 'pob1' } as FileSystemDirectoryHandle;
    const second = { name: 'pob2' } as FileSystemDirectoryHandle;
    const filter = { name: 'filter' } as FileSystemDirectoryHandle;
    const planner = { name: 'planner' } as FileSystemDirectoryHandle;
    const fileName = 'same.xml';
    await saveDirectoryHandle(first, 'poe1', 'pob');
    await saveDirectoryHandle(second, 'poe2', 'pob');
    await saveDirectoryHandle(filter, 'poe2');
    await saveDirectoryHandle(planner, 'poe2', 'build-planner');
    await savePobWriteSnapshot({ fileName, textHash: 'first' }, 'poe1');
    await savePobWriteSnapshot({ fileName, textHash: 'second' }, 'poe2');
    expect(await loadDirectoryHandle('poe1', 'pob')).toBe(first);
    expect(await loadDirectoryHandle('poe2', 'pob')).toBe(second);
    expect(await loadDirectoryHandle('poe2')).toBe(filter);
    expect(await loadDirectoryHandle('poe2', 'build-planner')).toBe(planner);
    expect(await loadWriteSnapshot(fileName, 'poe2')).toBeNull();
    expect(await loadPobWriteSnapshot(fileName, 'poe1')).toMatchObject({ textHash: 'first' });
    expect(await loadPobWriteSnapshot(fileName, 'poe2')).toMatchObject({ textHash: 'second' });
    await clearDirectoryHandle('poe2', 'pob');
    expect(await loadPobWriteSnapshot(fileName, 'poe2')).toBeNull();
    expect(await loadPobWriteSnapshot(fileName, 'poe1')).toMatchObject({ textHash: 'first' });
    expect(await loadDirectoryHandle('poe2')).toBe(filter);
  });
});
