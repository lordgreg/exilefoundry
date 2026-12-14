// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import FilterBuilder from './FilterBuilder.tsx';
import type { FiltersFolder } from './save/useFiltersFolder.ts';

const folderState = vi.hoisted(() => ({ value: null as FiltersFolder | null }));
vi.mock('./save/useFiltersFolder.ts', () => ({
  useFiltersFolder: () => folderState.value,
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe('PoE1 standalone filter filenames', () => {
  it('uses the canonical filename even when the saved configuration has a custom name', async () => {
    localStorage.clear();
    history.replaceState(null, '', '#mode=family&family=minion&phase=leveling&strictness=soft&name=Old%20label');
    const write = vi.fn<FiltersFolder['write']>(async () => ({ ok: true, message: 'written' }));
    folderState.value = {
      supported: true, platform: 'linux',
      handle: { name: 'Path of Exile' } as FileSystemDirectoryHandle,
      permission: 'granted', files: [], status: null, probe: 'ok', busy: false,
      choose: async () => {}, grant: async () => {}, test: async () => {},
      write, autoWrite: async () => ({ ok: false, reason: 'no-snapshot' }),
      remove: async () => {}, forget: async () => {},
    };
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    try {
      await act(async () => { root.render(createElement(FilterBuilder)); });
      expect(host.querySelector('#folder-sync-file-name')).toBeNull();
      expect(host.textContent).toContain('exilefoundry-minion-leveling-soft.filter');
      const save = [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((button) => button.textContent === 'Write file now');
      expect(save).toBeTruthy();
      await act(async () => { save!.click(); });
      expect(write).toHaveBeenCalledWith('exilefoundry-minion-leveling-soft.filter', expect.any(String), expect.any(Object));
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });
});
