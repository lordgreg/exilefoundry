// @vitest-environment happy-dom
import { act } from 'react';
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseFilterHeader, type FilterFileInfo } from '../../sync/file-system.ts';
import type { Poe2AutoWriteInput, Poe2AutoWriteResult, Poe2FiltersFolder } from '../save/usePoe2FiltersFolder.ts';
import { compileLocalPoe2Filter, POE2_LOCAL_CATALOGUE } from './local-candidate.ts';
import { encodePoe2CandidateHash } from './candidate-state.ts';
import { loadGameGoodState } from '../good-state.ts';
import { Poe2FilterAdapter } from './Poe2FilterAdapter.tsx';

const folderState = vi.hoisted(() => ({ value: null as Poe2FiltersFolder | null }));
vi.mock('../save/usePoe2FiltersFolder.ts', () => ({
  usePoe2FiltersFolder: () => folderState.value,
}));

const mounted: Array<{ host: HTMLDivElement; root: Root }> = [];
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, '', '#');
});

afterEach(() => {
  for (const { host, root } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
});

describe('PoE 2 shared page folder restore', () => {
  it('restores the validated selection and rules through the shared save panel', async () => {
    const catalogue = POE2_LOCAL_CATALOGUE;
    if (!catalogue) throw new Error('Expected the local PoE 2 catalogue');
    const family = catalogue.families[0]!;
    const compiled = compileLocalPoe2Filter({
      state: {
        mode: 'family',
        familyId: family.id,
        phase: 'campaign',
        strictness: 'soft',
      },
      rules: [{ action: 'Hide', Class: 'Waystones' }],
      customFile: true,
    });
    expect(compiled.ok).toBe(true);
    if (!compiled.ok) return;

    const header = parseFilterHeader(compiled.artifact.text);
    const file: FilterFileInfo = {
      name: 'exilefoundry2-legacy-custom.filter',
      size: compiled.artifact.text.length,
      modified: 0,
      appVersion: header.appVersion,
      formatVersion: header.formatVersion,
      presetVersion: 'outdated',
      build: header.build,
      selection: header.selection,
      game: header.game,
      ambiguous: header.ambiguous,
    };
    const fileHandle = {
      getFile: async () => new File([compiled.artifact.text], file.name),
    };
    const handle = {
      name: 'Path of Exile 2',
      queryPermission: async () => 'granted' as const,
      getFileHandle: async () => fileHandle,
    } as unknown as FileSystemDirectoryHandle;
    const write = vi.fn<Poe2FiltersFolder['write']>(async () => ({ ok: true, message: 'written' }));
    folderState.value = {
      supported: true,
      platform: 'linux',
      handle,
      permission: 'granted',
      files: [file],
      status: null,
      probe: 'ok',
      busy: false,
      choose: async () => undefined,
      grant: async () => undefined,
      test: async () => undefined,
      autoWrite: async () => ({ ok: false, reason: 'no-snapshot' }),
      write,
      remove: async () => undefined,
      forget: async () => undefined,
    };

    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    mounted.push({ host, root });
    await act(async () => {
      root.render(createElement(Poe2FilterAdapter, {
        catalogue,
        initialRules: [],
        compile: { compile: compileLocalPoe2Filter },
      }));
    });

    const load = [...host.querySelectorAll<HTMLButtonElement>('button')]
      .find((button) => button.textContent === 'Load');
    expect(load).toBeTruthy();
    await act(async () => {
      load!.click();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(host.textContent).toContain(`${family.name}`);
    expect(host.querySelector('#folder-sync-file-name')).toBeNull();
    expect(host.textContent).toContain(file.name);
    const save = [...host.querySelectorAll<HTMLButtonElement>('button')]
      .find((button) => button.textContent === 'Write file now');
    expect(save).toBeTruthy();
    await act(async () => { save!.click(); });
    expect(write).toHaveBeenCalledWith(expect.objectContaining({ fileName: file.name }), file.name);
  });

  it('auto-syncs a same-version custom file when its rendered content changed', async () => {
    const catalogue = POE2_LOCAL_CATALOGUE;
    if (!catalogue) throw new Error('Expected the local PoE 2 catalogue');
    const state = {
      mode: 'family' as const,
      familyId: catalogue.families[0]!.id,
      phase: 'campaign' as const,
      strictness: 'soft' as const,
    };
    const compiled = compileLocalPoe2Filter({ state, rules: [] });
    if (!compiled.ok) throw new Error('Expected the local filter to compile');
    const oldText = compiled.artifact.text.replace(/SetFontSize (\d+)/, (_, value: string) =>
      `SetFontSize ${Number(value) === 45 ? 44 : 45}`,
    );
    expect(oldText).not.toBe(compiled.artifact.text);
    const header = parseFilterHeader(oldText);

    const selection = encodePoe2CandidateHash(state).slice(1);
    const file: FilterFileInfo = {
      name: 'exilefoundry2-test-custom-test-1tabby7.filter',
      size: oldText.length,
      modified: 0,
      appVersion: header.appVersion,
      formatVersion: header.formatVersion,
      presetVersion: header.presetVersion,
      build: header.build,
      selection,
      game: 'poe2',
      ambiguous: false,
    };
    const autoWrite = vi.fn(
      async (_input: Poe2AutoWriteInput): Promise<Poe2AutoWriteResult> => ({
        ok: true,
        message: 'written',
      }),
    );
    const fileHandle = {
      getFile: async () => new File([oldText], file.name),
    };
    const handle = {
      name: 'Path of Exile 2',
      queryPermission: async () => 'granted' as const,
      getFileHandle: async () => fileHandle,
    } as unknown as FileSystemDirectoryHandle;
    folderState.value = {
      supported: true,
      platform: 'linux',
      handle,
      permission: 'granted',
      files: [file],
      status: null,
      probe: 'ok',
      busy: false,
      choose: async () => undefined,
      grant: async () => undefined,
      test: async () => undefined,
      autoWrite,
      write: async () => ({ ok: true, message: 'written' }),
      remove: async () => undefined,
      forget: async () => undefined,
    };

    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    mounted.push({ host, root });
    await act(async () => {
      root.render(createElement(Poe2FilterAdapter, {
        catalogue,
        initialState: state,
        initialRules: [],
        compile: { compile: compileLocalPoe2Filter },
      }));
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    await vi.waitFor(() => expect(autoWrite).toHaveBeenCalledTimes(1));
    expect(autoWrite.mock.calls[0]![0]).toMatchObject({ artifact: { fileName: file.name }, selection, dirty: false });
    expect(host.textContent).toContain('Filters synced');
  });

  it('reports a failed automatic sync instead of staying silent', async () => {
    const catalogue = POE2_LOCAL_CATALOGUE;
    if (!catalogue) throw new Error('Expected the local PoE 2 catalogue');
    const state = {
      mode: 'family' as const,
      familyId: catalogue.families[0]!.id,
      phase: 'campaign' as const,
      strictness: 'soft' as const,
    };
    const compiled = compileLocalPoe2Filter({ state, rules: [] });
    if (!compiled.ok) throw new Error('Expected the local filter to compile');
    const oldText = compiled.artifact.text.replace(/SetFontSize (\d+)/, (_, value: string) =>
      `SetFontSize ${Number(value) === 45 ? 44 : 45}`,
    );
    const header = parseFilterHeader(oldText);
    const selection = encodePoe2CandidateHash(state).slice(1);
    const file: FilterFileInfo = {
      name: compiled.artifact.fileName,
      size: oldText.length,
      modified: 0,
      appVersion: header.appVersion,
      formatVersion: header.formatVersion,
      presetVersion: header.presetVersion,
      build: header.build,
      selection,
      game: 'poe2',
      ambiguous: false,
    };
    const autoWrite = vi.fn(
      async (_input: Poe2AutoWriteInput): Promise<Poe2AutoWriteResult> => ({
        ok: false,
        reason: 'no-snapshot',
      }),
    );
    const fileHandle = {
      getFile: async () => new File([oldText], file.name),
    };
    const handle = {
      name: 'Path of Exile 2',
      queryPermission: async () => 'granted' as const,
      getFileHandle: async () => fileHandle,
    } as unknown as FileSystemDirectoryHandle;
    folderState.value = {
      supported: true,
      platform: 'linux',
      handle,
      permission: 'granted',
      files: [file],
      status: null,
      probe: 'ok',
      busy: false,
      choose: async () => undefined,
      grant: async () => undefined,
      test: async () => undefined,
      autoWrite,
      write: async () => ({ ok: true, message: 'written' }),
      remove: async () => undefined,
      forget: async () => undefined,
    };

    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    mounted.push({ host, root });
    await act(async () => {
      root.render(createElement(Poe2FilterAdapter, {
        catalogue,
        initialState: state,
        initialRules: [],
        compile: { compile: compileLocalPoe2Filter },
      }));
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    await vi.waitFor(() => expect(autoWrite).toHaveBeenCalledTimes(1));
    const input = autoWrite.mock.calls[0]![0];
    expect(input.verifyFile?.(compiled.artifact.text)).toBe(true);
    expect(host.textContent).toContain('Some filters could not be synced');
    expect(host.textContent).toContain('Use Update to rewrite it');
  });

  it('updates the URL hash when a folder file is loaded so reload keeps it', async () => {
    const catalogue = POE2_LOCAL_CATALOGUE;
    if (!catalogue) throw new Error('Expected the local PoE 2 catalogue');
    const familyId = catalogue.families[0]!.id;
    const strict = {
      mode: 'family' as const,
      familyId,
      phase: 'maps' as const,
      strictness: 'strict' as const,
    };
    const soft = { ...strict, strictness: 'soft' as const };
    const compiled = compileLocalPoe2Filter({ state: soft, rules: [], customFile: true });
    if (!compiled.ok) throw new Error('Expected the local filter to compile');
    const header = parseFilterHeader(compiled.artifact.text);
    const file: FilterFileInfo = {
      name: 'exilefoundry2-minion-army-spirit-walker-maps-soft-custom.filter',
      size: compiled.artifact.text.length,
      modified: 0,
      appVersion: header.appVersion,
      formatVersion: header.formatVersion,
      presetVersion: header.presetVersion,
      build: header.build,
      selection: header.selection,
      game: 'poe2',
      ambiguous: false,
    };
    const fileHandle = {
      getFile: async () => new File([compiled.artifact.text], file.name),
    };
    const handle = {
      name: 'Path of Exile 2',
      queryPermission: async () => 'granted' as const,
      getFileHandle: async () => fileHandle,
    } as unknown as FileSystemDirectoryHandle;
    folderState.value = {
      supported: true,
      platform: 'linux',
      handle,
      permission: 'granted',
      files: [file],
      status: null,
      probe: 'ok',
      busy: false,
      choose: async () => undefined,
      grant: async () => undefined,
      test: async () => undefined,
      autoWrite: async () => ({ ok: false, reason: 'up-to-date' }),
      write: async () => ({ ok: true, message: 'written' }),
      remove: async () => undefined,
      forget: async () => undefined,
    };
    history.replaceState(null, '', `#${encodePoe2CandidateHash(strict)}`);

    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    mounted.push({ host, root });
    await act(async () => {
      root.render(createElement(Poe2FilterAdapter, {
        catalogue,
        initialState: strict,
        initialRules: [],
        compile: { compile: compileLocalPoe2Filter },
      }));
    });
    const load = [...host.querySelectorAll<HTMLButtonElement>('button')]
      .find((button) => button.textContent === 'Load');
    expect(load).toBeTruthy();
    await act(async () => { load!.click(); });
    const expectedParams = new URLSearchParams(encodePoe2CandidateHash(soft).slice(1));
    expectedParams.set('file', file.name);
    await vi.waitFor(() =>
      expect(window.location.hash.slice(1)).toBe(expectedParams.toString()),
    );
    const footer = host.querySelector('footer[aria-label="Filter status"]');
    expect(footer?.querySelector('code')?.textContent).toBe(file.name);
    expect(footer?.textContent).toContain('Saved');
    await vi.waitFor(() => {
      const stored = loadGameGoodState('poe2');
      expect(stored && 'fileName' in stored ? stored.fileName : undefined).toBe(file.name);
    });

    history.replaceState(null, '', '#');
    const reloadHost = document.createElement('div');
    document.body.append(reloadHost);
    const reloadRoot = createRoot(reloadHost);
    mounted.push({ host: reloadHost, root: reloadRoot });
    await act(async () => {
      reloadRoot.render(createElement(Poe2FilterAdapter, {
        catalogue,
        initialRules: [],
        compile: { compile: compileLocalPoe2Filter },
      }));
    });
    const reloadFooter = reloadHost.querySelector('footer[aria-label="Filter status"]');
    expect(reloadFooter?.querySelector('code')?.textContent).toBe(file.name);
    expect(reloadFooter?.textContent).toContain('Saved');
  });
});
