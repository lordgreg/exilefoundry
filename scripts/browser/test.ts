import {
  clearDirectoryHandle,
  loadDirectoryHandle,
  loadWriteSnapshot,
  saveDirectoryHandle,
  saveWriteSnapshot,
} from '../../src/sync/handles.ts';
import { snapshotFor } from '../../src/sync/snapshot.ts';
import { ensurePermission, removeFilterFile, writeFilter } from '../../src/sync/file-system.ts';
import {
  classifyHashRoute,
  classifyHashRouteForLocalCandidate,
} from '../../src/ui/game-route-core.ts';
import { encodePoe2CandidateShare } from '../../src/ui/poe2/candidate-state.ts';
import { decodePoe2Share } from '../../src/ui/poe2/share.ts';

const stateKey = 'buildpath-browser-persistence-phase';
const fileName = 'BuildPath-synthetic.filter';
const poe2FilterName = 'buildpath2-browser-synthetic.filter';
const poe2FilterV1 = '# BuildPath 1.0.0 - filter format 1\n# Game: poe2\nShow\n';
const poe2FilterV2 = '# BuildPath 1.0.0 - filter format 1\n# Game: poe2\nHide\n';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function report(error?: unknown) {
  const result = document.querySelector<HTMLOutputElement>('#result');
  if (result) {
    result.textContent = error ? `FAIL: ${String(error)}` : 'PASS';
    result.dataset.status = error ? 'fail' : 'pass';
  }
  if (error) console.error(error);
}

async function writeFile(directory: FileSystemDirectoryHandle, name: string, text: string) {
  const file = await directory.getFileHandle(name, { create: true });
  const stream = await file.createWritable();
  await stream.write(text);
  await stream.close();
}

async function readFile(directory: FileSystemDirectoryHandle, name: string) {
  return (await (await directory.getFileHandle(name)).getFile()).text();
}

function controlledPermissionHandle(
  handle: FileSystemDirectoryHandle,
  requestPermission: () => Promise<PermissionState>,
): FileSystemDirectoryHandle {
  return new Proxy(handle, {
    get(target, property) {
      if (property === 'queryPermission') return async () => 'denied' as PermissionState;
      if (property === 'requestPermission') return requestPermission;
      const value = Reflect.get(target, property, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}

function interruptPrimaryWrites(
  handle: FileSystemDirectoryHandle,
  primaryName: string,
  onAbort: () => void,
): FileSystemDirectoryHandle {
  return new Proxy(handle, {
    get(target, property) {
      if (property !== 'getFileHandle') {
        const value = Reflect.get(target, property, target);
        return typeof value === 'function' ? value.bind(target) : value;
      }

      return async (name: string, options?: FileSystemGetFileOptions) => {
        const fileHandle = await target.getFileHandle(name, options);
        if (name !== primaryName || !options?.create) return fileHandle;

        return new Proxy(fileHandle, {
          get(fileTarget, fileProperty) {
            if (fileProperty !== 'createWritable') {
              const value = Reflect.get(fileTarget, fileProperty, fileTarget);
              return typeof value === 'function' ? value.bind(fileTarget) : value;
            }
            return async (...args: Parameters<FileSystemFileHandle['createWritable']>) => {
              const stream = await fileTarget.createWritable(...args);
              return {
                write: async (data: Parameters<FileSystemWritableFileStream['write']>[0]) => {
                  await stream.write(data);
                  throw new DOMException('simulated interrupted write', 'AbortError');
                },
                close: () => stream.close(),
                abort: async (reason?: unknown) => {
                  onAbort();
                  await stream.abort(reason);
                },
              } as unknown as FileSystemWritableFileStream;
            };
          },
        });
      };
    },
  });
}

async function run() {
  const phase = sessionStorage.getItem(stateKey);
  const root = await navigator.storage.getDirectory();

  if (phase !== 'reloaded') {
    const poe1Directory = await root.getDirectoryHandle('poe1-synthetic', { create: true });
    const poe2Directory = await root.getDirectoryHandle('poe2-synthetic', { create: true });
    await saveDirectoryHandle(poe1Directory, 'poe1');
    await saveDirectoryHandle(poe2Directory, 'poe2');
    await saveWriteSnapshot(
      snapshotFor({
        fileName,
        selection: { mode: 'family', familyId: 'poe1-synthetic' },
        rules: [],
        text: '# synthetic PoE 1\n',
        appVersion: 'browser-test',
        presetVersion: 'browser-test',
        formatVersion: 1,
      }),
      'poe1',
    );
    await saveWriteSnapshot(
      snapshotFor({
        fileName,
        selection: { mode: 'family', familyId: 'poe2-synthetic' },
        rules: [],
        text: '# synthetic PoE 2\n',
        appVersion: 'browser-test',
        presetVersion: 'browser-test',
        formatVersion: 1,
      }),
      'poe2',
    );
    sessionStorage.setItem(stateKey, 'reloaded');
    location.reload();
    return;
  }

  const poe1Directory = await loadDirectoryHandle('poe1');
  const poe2Directory = await loadDirectoryHandle('poe2');
  assert(poe1Directory?.name === 'poe1-synthetic', 'PoE 1 handle did not persist');
  assert(poe2Directory?.name === 'poe2-synthetic', 'PoE 2 handle did not persist');
  const directPoe1Directory = await root.getDirectoryHandle('poe1-synthetic');
  const directPoe2Directory = await root.getDirectoryHandle('poe2-synthetic');
  assert(
    await poe1Directory.isSameEntry(directPoe1Directory),
    'Reloaded PoE 1 handle does not identify the original OPFS directory',
  );
  assert(
    await poe2Directory.isSameEntry(directPoe2Directory),
    'Reloaded PoE 2 handle does not identify the original OPFS directory',
  );

  const poe1Snapshot = await loadWriteSnapshot(fileName, 'poe1');
  const poe2Snapshot = await loadWriteSnapshot(fileName, 'poe2');
  assert(poe1Snapshot?.selection.familyId === 'poe1-synthetic', 'PoE 1 snapshot missing or overwritten');
  assert(poe2Snapshot?.selection.familyId === 'poe2-synthetic', 'PoE 2 snapshot missing or overwritten');
  assert(poe1Snapshot.textHash !== poe2Snapshot.textHash, 'Same-name snapshots were not isolated');

  const poe1Text = '# synthetic file in PoE 1 folder\n';
  const poe2Text = '# synthetic file in PoE 2 folder\n';
  await writeFile(poe1Directory, fileName, poe1Text);
  await writeFile(poe2Directory, fileName, poe2Text);
  assert(await readFile(poe1Directory, fileName) === poe1Text, 'PoE 1 same-name file contents changed');
  assert(await readFile(poe2Directory, fileName) === poe2Text, 'PoE 2 same-name file contents changed');

  assert(
    await ensurePermission(poe2Directory) === 'granted',
    'Chromium did not grant the synthetic OPFS directory permission',
  );
  let permissionRequests = 0;
  const controlledPermission = controlledPermissionHandle(poe2Directory, async () => {
    permissionRequests += 1;
    return permissionRequests === 1 ? 'denied' : 'granted';
  });
  assert(
    await ensurePermission(controlledPermission, false) === 'denied',
    'Controlled permission denial was not reported',
  );
  assert(
    await ensurePermission(controlledPermission) === 'denied',
    'Controlled first permission request should be denied',
  );
  assert(
    await ensurePermission(controlledPermission) === 'granted',
    'Controlled permission retry should be granted',
  );
  assert(permissionRequests === 2, 'Permission request/retry count was unexpected');

  const created = await writeFilter(poe2Directory, poe2FilterName, poe2FilterV1, { game: 'poe2' });
  assert(created.backup === null, 'Creating a PoE 2 filter unexpectedly created a backup');
  assert(await readFile(poe2Directory, poe2FilterName) === poe2FilterV1, 'PoE 2 create bytes differ');
  const overwritten = await writeFilter(poe2Directory, poe2FilterName, poe2FilterV2, { game: 'poe2' });
  assert(overwritten.backup === `${poe2FilterName}.bak`, 'PoE 2 overwrite did not create its backup');
  assert(await readFile(poe2Directory, poe2FilterName) === poe2FilterV2, 'PoE 2 overwrite bytes differ');
  assert(
    await readFile(poe2Directory, `${poe2FilterName}.bak`) === poe2FilterV1,
    'PoE 2 backup does not contain the previous filter',
  );

  const originalPrimary = await readFile(poe2Directory, poe2FilterName);
  const originalBackup = await readFile(poe2Directory, `${poe2FilterName}.bak`);
  let wrongGameWriteRejected = false;
  try {
    await writeFilter(poe2Directory, poe2FilterName, poe2FilterV1.replace('poe2', 'poe1'), {
      game: 'poe1',
    });
  } catch {
    wrongGameWriteRejected = true;
  }
  assert(wrongGameWriteRejected, 'PoE 1 write was not rejected for a PoE 2 filename');
  assert(await readFile(poe2Directory, poe2FilterName) === originalPrimary, 'Rejected write changed primary bytes');
  assert(
    await readFile(poe2Directory, `${poe2FilterName}.bak`) === originalBackup,
    'Rejected write changed backup bytes',
  );

  let wrongGameDeleteRejected = false;
  try {
    await removeFilterFile(poe2Directory, poe2FilterName, 'poe1');
  } catch {
    wrongGameDeleteRejected = true;
  }
  assert(wrongGameDeleteRejected, 'PoE 1 delete was not rejected for a PoE 2 file');
  assert(await readFile(poe2Directory, poe2FilterName) === originalPrimary, 'Rejected delete changed primary bytes');
  assert(
    await readFile(poe2Directory, `${poe2FilterName}.bak`) === originalBackup,
    'Rejected delete changed backup bytes',
  );

  let nativeAbortCalled = false;
  const interruptedHandle = interruptPrimaryWrites(poe2Directory, poe2FilterName, () => {
    nativeAbortCalled = true;
  });
  let interruptedWriteRejected = false;
  try {
    await writeFilter(interruptedHandle, poe2FilterName, poe2FilterV1, { game: 'poe2' });
  } catch (error) {
    interruptedWriteRejected = error instanceof DOMException && error.name === 'AbortError';
  }
  assert(interruptedWriteRejected, 'Interrupted native write did not propagate AbortError');
  assert(nativeAbortCalled, 'writeFilter did not abort the native OPFS writable stream');
  assert(
    await readFile(poe2Directory, poe2FilterName) === originalPrimary,
    'Interrupted native write changed the previous primary bytes',
  );

  const abortName = 'abort-preserves-existing.filter';
  const originalText = 'original OPFS bytes';
  await writeFile(poe1Directory, abortName, originalText);
  const interruptedStream = await (await poe1Directory.getFileHandle(abortName)).createWritable();
  await interruptedStream.write('uncommitted replacement');
  await interruptedStream.abort();
  assert(
    await readFile(poe1Directory, abortName) === originalText,
    'Aborting an interrupted OPFS write did not preserve the previous bytes',
  );

  const poe2SnapshotBeforeClear = await loadWriteSnapshot(fileName, 'poe2');
  await clearDirectoryHandle('poe1');
  assert(await loadDirectoryHandle('poe1') === null, 'Clearing PoE 1 left its directory handle');
  assert(await loadWriteSnapshot(fileName, 'poe1') === null, 'Clearing PoE 1 left its snapshots');
  assert(
    (await loadDirectoryHandle('poe2'))?.name === 'poe2-synthetic',
    'Clearing PoE 1 removed the PoE 2 directory handle',
  );
  assert(
    (await loadWriteSnapshot(fileName, 'poe2'))?.textHash === poe2SnapshotBeforeClear?.textHash,
    'Clearing PoE 1 removed or changed the PoE 2 snapshot',
  );

  const catalogue = {
    families: ['crossbow'],
    ascendancies: ['stormweaver'],
  };
  const candidateHash =
    '#game=poe2&mode=family&familyId=crossbow&phase=leveling&strictness=soft';
  const publicRoute = await classifyHashRoute(candidateHash);
  assert(
    publicRoute.status === 'unavailable' && publicRoute.game === 'poe2',
    'The public route accepted a PoE 2 beta hash',
  );
  const candidateRoute = await classifyHashRouteForLocalCandidate(candidateHash, {
    enabled: true,
    catalogue,
  });
  assert(
    candidateRoute.status === 'candidate' &&
      candidateRoute.game === 'poe2' &&
      candidateRoute.state?.mode === 'family',
    'The local candidate route did not restore the PoE 2 selection',
  );
  const legacyRoute = await classifyHashRoute('#mode=start');
  assert(
    legacyRoute.status === 'ready' && legacyRoute.game === 'poe1',
    'A legacy hash no longer selects PoE 1',
  );

  const state = {
    mode: 'family',
    familyId: 'crossbow',
    phase: 'leveling',
    strictness: 'soft',
  } as const;
  const share = await encodePoe2CandidateShare(
    {
      label: 'browser route test',
      presetVersion: 'browser-test',
      state,
      customRules: [{ action: 'Show', BaseType: 'Gold' }],
    },
    catalogue,
  );
  const decoded = await decodePoe2Share(share.code, catalogue);
  assert(
    decoded.ok &&
      decoded.payload.state.mode === 'family' &&
      decoded.payload.customRules?.[0]?.BaseType === 'Gold',
    'The PoE 2 share round trip lost the selection or My rules',
  );
  const crossGame = await classifyHashRoute(`#game=poe1&code=${share.code}`);
  assert(
    crossGame.status === 'unavailable' && crossGame.game === 'invalid',
    'A PoE 2 share code was accepted under the PoE 1 identity',
  );
  const wrongCatalogue = await decodePoe2Share(share.code, {
    families: ['spear-shield'],
    ascendancies: ['amazon'],
  });
  assert(!wrongCatalogue.ok, 'A PoE 2 share code ignored the catalogue ids');

  report();
}

run().catch(report);
