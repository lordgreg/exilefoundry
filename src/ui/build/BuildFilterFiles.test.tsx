// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BUILDS } from '../../compiled-data/builds.ts';
import { backupName, parseFilterHeader, type FilterFileInfo } from '../../sync/file-system.ts';
import { snapshotFor } from '../../sync/snapshot.ts';
import { FILTER_FORMAT_VERSION } from '../../core/filter/version.ts';
import { PRESET_VERSION } from '../../compiled-data/index.ts';
import { APP_VERSION } from '../../version.ts';
import { asSelected } from '../wizard-state.ts';
import type { FiltersFolder } from '../save/useFiltersFolder.ts';
import type { Poe2FiltersFolder } from '../save/usePoe2FiltersFolder.ts';
import type { ValidatedPoe2Artifact } from '../../sync/poe2-file.ts';
import { compileLocalPoe2Filter } from '../poe2/local-candidate.ts';
import { poe2BuildFilterState } from './build-filter-files.ts';
import { generatePoe1BuildFilter, poe1BuildFilterState } from './build-filter-files.ts';
import BuildFilterFiles from './BuildFilterFiles.tsx';

const mocks = vi.hoisted(() => ({ folder: null as FiltersFolder | null, poe2Folder: null as Poe2FiltersFolder | null, load: vi.fn(), download: vi.fn<(name: string, text: string) => void>() }));
vi.mock('../save/useFiltersFolder.ts', () => ({ useFiltersFolder: () => mocks.folder }));
vi.mock('../save/usePoe2FiltersFolder.ts', () => ({ usePoe2FiltersFolder: () => mocks.poe2Folder }));
vi.mock('../download.ts', async (importOriginal) => ({ ...await importOriginal<typeof import('../download.ts')>(), downloadFilter: mocks.download }));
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

  it('confirms named current-guide files and leaves unrelated and mismatched-backup filters untouched', async () => {
    const id = BUILDS[0]!.id;
    const artifacts = [
      generatePoe1BuildFilter(poe1BuildFilterState(id, 'leveling', 'soft')!),
      generatePoe1BuildFilter(poe1BuildFilterState(id, 'endgame', 'uber')!),
      generatePoe1BuildFilter(poe1BuildFilterState(BUILDS[1]!.id, 'leveling', 'soft')!),
    ];
    const files: FilterFileInfo[] = artifacts.map((artifact) => ({
      name: artifact.fileName, ...parseFilterHeader(artifact.text), size: artifact.text.length, modified: 0,
    }));
    const disk = new Map(artifacts.map((artifact) => [artifact.fileName, artifact.text]));
    disk.set(backupName(artifacts[1]!.fileName), artifacts[2]!.text);
    const remove = vi.fn(async (_names: string[]) => undefined);
    const handle = {
      name: 'Path of Exile',
      getFileHandle: async (name: string) => {
        if (!disk.has(name)) throw new DOMException('Missing', 'NotFoundError');
        return { getFile: async () => new File([disk.get(name)!], name) };
      },
    } as unknown as FileSystemDirectoryHandle;
    mocks.folder = {
      supported: true, platform: 'linux', handle, permission: 'granted', files,
      status: null, probe: 'ok', busy: false,
      choose: async () => undefined, grant: async () => undefined, test: async () => undefined,
      write: async () => ({ ok: true, message: 'written' }),
      autoWrite: async () => ({ ok: true }), remove, forget: async () => undefined,
    };
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    cleanup.push(() => { act(() => root.unmount()); host.remove(); });
    const confirm = vi.fn((_message: string) => false);
    vi.stubGlobal('confirm', confirm);
    cleanup.push(() => vi.unstubAllGlobals());
    await act(async () => {
      root.render(<BuildFilterFiles game="poe1" buildId={id} recommendedPhase="leveling" autoUpdate={false} syncRequest={0} onNotice={() => undefined} />);
    });
    const button = [...host.querySelectorAll('button')].find((item) => item.textContent === 'Clear local files')!;
    await act(async () => { button.click(); });
    expect(remove).not.toHaveBeenCalled();
    const text = confirm.mock.calls[0]![0];
    expect(text).toContain(artifacts[0]!.fileName);
    expect(text).toContain(artifacts[1]!.fileName);
    expect(text).not.toContain(artifacts[2]!.fileName);
    confirm.mockReturnValue(true);
    await act(async () => { button.click(); });
    expect(remove).toHaveBeenCalledWith([artifacts[0]!.fileName]);
    expect(host.textContent).toContain('Some filters were left untouched');
  });

  it('deletes one saved guide filter after confirmation and leaves the others alone', async () => {
    const id = BUILDS[0]!.id;
    const artifacts = [
      generatePoe1BuildFilter(poe1BuildFilterState(id, 'leveling', 'soft')!),
      generatePoe1BuildFilter(poe1BuildFilterState(id, 'endgame', 'uber')!),
    ];
    const files: FilterFileInfo[] = artifacts.map((artifact) => ({
      name: artifact.fileName, ...parseFilterHeader(artifact.text), size: artifact.text.length, modified: 0,
    }));
    const disk = new Map(artifacts.map((artifact) => [artifact.fileName, artifact.text]));
    const remove = vi.fn(async (_names: string[]) => undefined);
    const handle = {
      name: 'Path of Exile',
      getFileHandle: async (name: string) => {
        if (!disk.has(name)) throw new DOMException('Missing', 'NotFoundError');
        return { getFile: async () => new File([disk.get(name)!], name) };
      },
    } as unknown as FileSystemDirectoryHandle;
    mocks.folder = {
      supported: true, platform: 'linux', handle, permission: 'granted', files,
      status: null, probe: 'ok', busy: false,
      choose: async () => undefined, grant: async () => undefined, test: async () => undefined,
      write: async () => ({ ok: true, message: 'written' }),
      autoWrite: async () => ({ ok: true }), remove, forget: async () => undefined,
    };
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    cleanup.push(() => { act(() => root.unmount()); host.remove(); });
    const confirm = vi.fn((_message: string) => false);
    vi.stubGlobal('confirm', confirm);
    cleanup.push(() => vi.unstubAllGlobals());
    await act(async () => {
      root.render(<BuildFilterFiles game="poe1" buildId={id} recommendedPhase="leveling" autoUpdate={false} syncRequest={0} onNotice={() => undefined} />);
    });
    const button = host.querySelector<HTMLButtonElement>(`button[aria-label="Delete ${artifacts[0]!.fileName}"]`)!;
    await act(async () => { button.click(); });
    expect(remove).not.toHaveBeenCalled();
    expect(confirm.mock.calls[0]![0]).toContain(artifacts[0]!.fileName);
    confirm.mockReturnValue(true);
    await act(async () => { button.click(); });
    expect(remove).toHaveBeenCalledWith([artifacts[0]!.fileName]);
  });
});

describe('BuildFilterFiles batch export', () => {
  function mount(game: 'poe1' | 'poe2', buildId: string, recommendedPhase: 'leveling' | 'maps' | 'endgame') {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    cleanup.push(() => { act(() => root.unmount()); host.remove(); });
    const onNotice = vi.fn();
    const render = async (phase = recommendedPhase) => act(async () => {
      root.render(<BuildFilterFiles game={game} buildId={buildId} recommendedPhase={phase} autoUpdate={false} syncRequest={0} onNotice={onNotice} />);
    });
    const check = (phase: string) => [...host.querySelectorAll('fieldset label')].find((label) => label.textContent?.trim() === phase)!.querySelector('input')!;
    const click = async (label: string) => act(async () => { [...host.querySelectorAll('button')].find((item) => item.textContent === label)!.click(); });
    const names = () => [...host.querySelectorAll('[aria-label="Selected filter files"] li .font-mono')].map((item) => item.textContent);
    return { host, render, check, click, names };
  }

  it('selects both PoE1 phases, applies one strictness, downloads both and resets to the checkpoint', async () => {
    const id = BUILDS[0]!.id;
    mocks.folder = {
      supported: true, platform: 'linux', handle: null, permission: 'unknown', files: [], status: null, probe: null, busy: false,
      choose: async () => undefined, grant: async () => undefined, test: async () => undefined, forget: async () => undefined,
      write: async () => ({ ok: true, message: 'written' }), autoWrite: async () => ({ ok: true }), remove: async () => undefined,
    };
    const view = mount('poe1', id, 'maps');
    await view.render();
    expect(view.check('Campaign / early maps').checked).toBe(true);
    expect(view.check('Endgame').checked).toBe(false);
    await act(async () => { view.host.querySelector<HTMLButtonElement>('[aria-label="Not connected: Download selected filters"]')!.click(); });
    expect(mocks.download).toHaveBeenCalledTimes(1);
    mocks.download.mockClear();
    await act(async () => { view.check('Endgame').click(); });
    const select = view.host.querySelector('select')!;
    await act(async () => { select.value = 'uber'; select.dispatchEvent(new Event('change', { bubbles: true })); });
    const artifacts = (['leveling', 'endgame'] as const).map((phase) => generatePoe1BuildFilter(poe1BuildFilterState(id, phase, 'uber')!));
    expect(view.names()).toEqual(artifacts.map((artifact) => artifact.fileName));
    await view.click('Download all (2)');
    expect(mocks.download.mock.calls).toEqual(artifacts.map((artifact) => [artifact.fileName, artifact.text]));
    await view.render('endgame');
    expect(view.names()).toEqual(artifacts.map((artifact) => artifact.fileName));
    await view.click('Use recommendation');
    expect(view.check('Campaign / early maps').checked).toBe(false);
    expect(view.check('Endgame').checked).toBe(true);
    expect(view.names()).toEqual([generatePoe1BuildFilter(poe1BuildFilterState(id, 'endgame', 'strict')!).fileName]);
    await act(async () => { view.check('Endgame').click(); });
    expect(view.names()).toEqual([]);
    expect([...view.host.querySelectorAll('button')].find((item) => item.textContent === 'Download .filter')?.disabled).toBe(true);
  });

  it('downloads all validated PoE2 artifacts and saves sequentially without replacing a declined file', async () => {
    const id = 'entangle-oracle';
    const artifacts = (['campaign', 'maps', 'endgame'] as const).map((phase) => {
      const state = poe2BuildFilterState(id, phase, 'strict')!;
      const compiled = compileLocalPoe2Filter({ state, rules: [] });
      if (!compiled.ok) throw new Error('Expected valid filter');
      return compiled.artifact;
    });
    const disk = new Map([[artifacts[1]!.fileName, 'modified locally']]);
    const handle = {
      name: 'Path of Exile 2',
      getFileHandle: async (name: string) => {
        if (!disk.has(name)) throw new DOMException('Missing', 'NotFoundError');
        return { getFile: async () => new File([disk.get(name)!], name) };
      },
    } as unknown as FileSystemDirectoryHandle;
    const steps: string[] = [];
    const write = vi.fn(async (artifact: ValidatedPoe2Artifact, _name?: string) => {
      steps.push('start ' + artifact.fileName);
      await Promise.resolve();
      steps.push('finish ' + artifact.fileName);
      return { ok: true, message: 'written' };
    });
    mocks.poe2Folder = {
      supported: true, platform: 'linux', handle, permission: 'granted', files: [], status: null, probe: 'ok', busy: false,
      choose: async () => undefined, grant: async () => undefined, test: async () => undefined, forget: async () => undefined,
      write, autoWrite: async () => ({ ok: true, message: 'written' }), remove: async () => undefined,
    };
    const confirm = vi.fn((_message: string) => false);
    vi.stubGlobal('confirm', confirm);
    cleanup.push(() => vi.unstubAllGlobals());
    const view = mount('poe2', id, 'maps');
    await view.render();
    expect(view.check('Mapping').checked).toBe(true);
    await act(async () => { view.check('Campaign').click(); view.check('Endgame').click(); });
    expect(view.names()).toEqual(artifacts.map((artifact) => artifact.fileName));
    await view.click('Download all (3)');
    expect(mocks.download.mock.calls).toEqual(artifacts.map((artifact) => [artifact.fileName, artifact.text]));
    await act(async () => { view.host.querySelector<HTMLButtonElement>('[aria-label="Needs attention: Save selected filters to folder"]')!.click(); });
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm.mock.calls[0]![0]).toContain(artifacts[1]!.fileName);
    expect(write.mock.calls.map(([artifact, name]) => [artifact.fileName, name])).toEqual([artifacts[0], artifacts[2]].map((artifact) => [artifact!.fileName, artifact!.fileName]));
    expect(steps).toEqual([artifacts[0], artifacts[2]].flatMap((artifact) => ['start ' + artifact!.fileName, 'finish ' + artifact!.fileName]));
    expect(view.host.textContent).toContain('Saved 2 of 3 selected filters');
  });

  it('only reports up to date if every selected file is verified on disk, and status click saves the batch', async () => {
    const id = BUILDS[0]!.id;
    const artifacts = (['leveling', 'endgame'] as const).map((phase) => generatePoe1BuildFilter(poe1BuildFilterState(id, phase, 'strict')!));
    const disk = new Map([[artifacts[0]!.fileName, artifacts[0]!.text]]);
    const listed = () => artifacts.flatMap((artifact) => {
      const text = disk.get(artifact.fileName);
      return text === undefined ? [] : [{ name: artifact.fileName, ...parseFilterHeader(text), size: text.length, modified: 0 }];
    });
    const handle = {
      name: 'Path of Exile',
      getFileHandle: async (name: string) => {
        if (!disk.has(name)) throw new DOMException('Missing', 'NotFoundError');
        return { getFile: async () => new File([disk.get(name)!], name) };
      },
    } as unknown as FileSystemDirectoryHandle;
    const write = vi.fn(async (name: string, text: string) => {
      disk.set(name, text);
      if (mocks.folder) mocks.folder.files = listed();
      return { ok: true, message: 'written' };
    });
    mocks.load.mockResolvedValue(null);
    mocks.folder = {
      supported: true, platform: 'linux', handle, permission: 'granted', files: listed(), status: null, probe: 'ok', busy: false,
      choose: async () => undefined, grant: async () => undefined, test: async () => undefined, forget: async () => undefined,
      write, autoWrite: async () => ({ ok: true }), remove: async () => undefined,
    };
    const view = mount('poe1', id, 'maps');
    const status = () => view.host.querySelector<HTMLButtonElement>('button[aria-label*="Save selected filters"]');
    await view.render();
    expect(status()?.textContent).toContain('Up to date');
    await act(async () => { view.check('Endgame').click(); });
    expect(status()?.textContent).toContain('Not saved locally');
    await act(async () => { status()?.click(); });
    expect(write.mock.calls.map(([name]) => name)).toEqual(artifacts.map((artifact) => artifact.fileName));
    expect(status()?.textContent).toContain('Up to date');
    const old = artifacts[0]!.text.replace(`# Presets: ${PRESET_VERSION}`, '# Presets: older');
    disk.set(artifacts[0]!.fileName, old);
    mocks.load.mockResolvedValue(snapshotFor({
      fileName: artifacts[0]!.fileName, selection: asSelected(poe1BuildFilterState(id, 'leveling', 'strict')!),
      rules: [], text: old, appVersion: APP_VERSION, presetVersion: 'older', formatVersion: FILTER_FORMAT_VERSION,
    }));
    mocks.folder.files = listed();
    await view.render();
    expect(status()?.textContent).toContain('Update required');
    // Keep an identical version header but edit local content. It must not be
    // called current based on the listing or remembered write snapshot.
    disk.set(artifacts[0]!.fileName, artifacts[0]!.text + '\n# local edit');
    mocks.folder.files = listed();
    await view.render();
    expect(status()?.textContent).toContain('Needs attention');
    expect(view.host.querySelector('[aria-label="Selected filter files"]')?.textContent).toContain('Needs attention');
    const grant = vi.fn(async () => undefined);
    mocks.folder.grant = grant;
    mocks.folder.permission = 'prompt';
    await view.render();
    await act(async () => { view.host.querySelector<HTMLButtonElement>('[aria-label="Permission needed: Grant filters folder access"]')!.click(); });
    expect(grant).toHaveBeenCalledTimes(1);
    expect([...view.host.querySelectorAll('button')].find((item) => item.textContent === 'Download all (2)')?.disabled).toBe(false);
  });
});
