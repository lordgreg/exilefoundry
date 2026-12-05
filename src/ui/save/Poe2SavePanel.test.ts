// @vitest-environment happy-dom
import { act } from 'react';
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { parseFilterHeader } from '../../sync/fileSystem.ts';
import { compileLocalPoe2Filter } from '../poe2/localCandidate.ts';
import { POE2_LOCAL_CATALOGUE_IDS } from '../poe2/localCatalogue.ts';
import type { Poe2CandidateState } from '../poe2/candidateState.ts';
import type { FilterFileInfo } from '../../sync/fileSystem.ts';
import Poe2SavePanel from './Poe2SavePanel.tsx';
import type { Poe2FiltersFolder } from './usePoe2FiltersFolder.ts';

const state: Poe2CandidateState = {
  mode: 'from-scratch',
  phase: 'campaign',
  strictness: 'soft',
};
const mounted: Array<{ host: HTMLDivElement; root: Root }> = [];
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

afterEach(() => {
  for (const { host, root } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
});

describe('PoE 2 save panel folder restore', () => {
  it('restores validated selection and rules from an owned filter file', async () => {
    const compiled = compileLocalPoe2Filter({
      state,
      rules: [{ action: 'Hide', Class: 'Waystones' }],
    });
    expect(compiled.ok).toBe(true);
    if (!compiled.ok || !POE2_LOCAL_CATALOGUE_IDS) return;

    const header = parseFilterHeader(compiled.artifact.text);
    const file: FilterFileInfo = {
      name: compiled.artifact.fileName,
      size: compiled.artifact.text.length,
      modified: 0,
      appVersion: header.appVersion,
      formatVersion: header.formatVersion,
      presetVersion: header.presetVersion,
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
    const folder: Poe2FiltersFolder = {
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
      write: async () => ({ ok: true, message: 'written' }),
      remove: async () => undefined,
      forget: async () => undefined,
    };
    let restored: unknown;
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    mounted.push({ host, root });
    await act(async () => {
      root.render(createElement(Poe2SavePanel, {
        artifact: compiled.artifact,
        folder,
        catalogueIds: POE2_LOCAL_CATALOGUE_IDS!,
        onLoadFile: (_file, nextState, rules) => {
          restored = { state: nextState, rules };
        },
      }));
    });

    await act(async () => {
      [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((button) => button.textContent === 'Restore')
        ?.click();
      await Promise.resolve();
    });
    expect(restored).toEqual({
      state,
      rules: [{ action: 'Hide', Class: 'Waystones' }],
    });
    expect(host.textContent).toContain('Restored');
  });
});
