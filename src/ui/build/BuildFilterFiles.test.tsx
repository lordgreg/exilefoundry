// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BUILDS } from '../../compiled-data/builds.ts';
import { parseFilterHeader, type FilterFileInfo } from '../../sync/file-system.ts';
import { snapshotFor } from '../../sync/snapshot.ts';
import { FILTER_FORMAT_VERSION } from '../../core/filter/version.ts';
import { PRESET_VERSION } from '../../compiled-data/index.ts';
import { APP_VERSION } from '../../version.ts';
import { asSelected } from '../wizard-state.ts';
import type { FiltersFolder } from '../save/useFiltersFolder.ts';
import { generatePoe1BuildFilter, poe1BuildFilterState } from './build-filter-files.ts';
import BuildFilterFiles from './BuildFilterFiles.tsx';

const mocks = vi.hoisted(() => ({ folder: null as FiltersFolder | null, load: vi.fn() }));
vi.mock('../save/useFiltersFolder.ts', () => ({ useFiltersFolder: () => mocks.folder }));
vi.mock('../../sync/handles.ts', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../sync/handles.ts')>(),
  loadWriteSnapshot: mocks.load,
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const cleanup: Array<() => void> = [];
afterEach(() => {
  for (const fn of cleanup.splice(0)) fn();
  vi.clearAllMocks();
});

describe('BuildFilterFiles sync', () => {
  it('updates version-stale and content-changed filters for this build using saved phases and strictness, not the displayed checkpoint', async () => {
    const id = BUILDS[0]!.id;
    const states = [poe1BuildFilterState(id, 'leveling', 'soft')!, poe1BuildFilterState(id, 'endgame', 'uber')!];
    const files: FilterFileInfo[] = states.map((state, index) => {
      const artifact = generatePoe1BuildFilter(state);
      return { name: artifact.fileName, ...parseFilterHeader(artifact.text), presetVersion: index === 0 ? 'older' : PRESET_VERSION, size: artifact.text.length, modified: 0 };
    });
    const unrelated = generatePoe1BuildFilter(poe1BuildFilterState(BUILDS[1]!.id, 'leveling', 'soft')!);
    files.push({ name: unrelated.fileName, ...parseFilterHeader(unrelated.text), presetVersion: 'older', size: unrelated.text.length, modified: 0 });
    mocks.load.mockImplementation(async (name: string) => {
      const index = files.findIndex((file) => file.name === name);
      const state = states[index];
      if (!state) return null;
      return snapshotFor({ fileName: name, selection: asSelected(state), rules: [], text: 'old', appVersion: APP_VERSION, presetVersion: files[index]!.presetVersion!, formatVersion: FILTER_FORMAT_VERSION });
    });
    const autoWrite = vi.fn(async () => ({ ok: true as const }));
    mocks.folder = {
      supported: true, platform: 'linux', handle: { name: 'Path of Exile' } as FileSystemDirectoryHandle,
      permission: 'granted', files, status: null, probe: 'ok', busy: false,
      choose: async () => undefined, grant: async () => undefined, test: async () => undefined,
      write: async () => ({ ok: true, message: 'written' }), autoWrite,
      remove: async () => undefined, forget: async () => undefined,
    };
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    cleanup.push(() => { act(() => root.unmount()); host.remove(); });
    const onNotice = vi.fn();
    const props = { game: 'poe1' as const, buildId: id, recommendedPhase: 'maps' as const, onNotice };
    await act(async () => { root.render(<BuildFilterFiles {...props} autoUpdate={false} syncRequest={0} />); });
    expect(autoWrite).not.toHaveBeenCalled();
    await act(async () => { root.render(<BuildFilterFiles {...props} autoUpdate={false} syncRequest={1} />); });
    expect(autoWrite).toHaveBeenCalledTimes(2);
    expect(autoWrite).toHaveBeenCalledWith(expect.objectContaining({ fileName: files[0]!.name, selection: states[0] }));
    expect(autoWrite).toHaveBeenCalledWith(expect.objectContaining({ fileName: files[1]!.name, selection: states[1] }));
    expect(onNotice).toHaveBeenCalledWith(expect.objectContaining({ kind: 'success' }));
  });
});
