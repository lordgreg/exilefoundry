// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import FilterBuilder from './FilterBuilder.tsx';
import type { FiltersFolder } from './save/useFiltersFolder.ts';
import { APP_VERSION } from '../version.ts';
import { FILTER_FORMAT_VERSION } from '../core/filter/version.ts';
import { PRESET_VERSION } from '../compiled-data/index.ts';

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

  it('uses a -custom filename for My rules so the official preset file stays free', async () => {
    localStorage.clear();
    sessionStorage.clear();
    const id = 'absolution-guardian';
    history.replaceState(null, '', `#mode=build&build=${id}&phase=leveling&strictness=soft`);
    localStorage.setItem('exilefoundry.custom-rules.v2', JSON.stringify({
      [`build:${id}`]: [{ action: 'Show', section: 'custom', baseTypes: ['Chaos Orb'] }],
    }));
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
      expect(host.textContent).toContain('exilefoundry-absolution-guardian-leveling-soft-custom.filter');
      const save = [...host.querySelectorAll<HTMLButtonElement>('button')]
        .find((button) => button.textContent === 'Write file now');
      expect(save).toBeTruthy();
      await act(async () => { save!.click(); });
      expect(write).toHaveBeenCalledWith(
        'exilefoundry-absolution-guardian-leveling-soft-custom.filter',
        expect.any(String),
        expect.any(Object),
      );
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });
});

describe('PoE1 saved-filter badges', () => {
  it('counts the official file and its custom variant separately on the build card', async () => {
    localStorage.clear();
    sessionStorage.clear();
    const selection = 'mode=build&build=absolution-guardian&phase=leveling&strictness=soft';
    history.replaceState(null, '', `#${selection}`);
    const file = (name: string) => ({
      name, size: 1, modified: 1,
      appVersion: APP_VERSION, formatVersion: FILTER_FORMAT_VERSION, presetVersion: PRESET_VERSION,
      build: null, selection, game: null, ambiguous: false,
    });
    folderState.value = {
      supported: true, platform: 'linux',
      handle: { name: 'Path of Exile' } as FileSystemDirectoryHandle,
      permission: 'granted',
      files: [
        file('exilefoundry-absolution-guardian-leveling-soft.filter'),
        file('exilefoundry-absolution-guardian-leveling-soft-custom.filter'),
      ],
      status: null, probe: 'ok', busy: false,
      choose: async () => {}, grant: async () => {}, test: async () => {},
      write: async () => ({ ok: true, message: 'written' }),
      autoWrite: async () => ({ ok: false, reason: 'no-snapshot' }),
      remove: async () => {}, forget: async () => {},
    };
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    try {
      await act(async () => { root.render(createElement(FilterBuilder)); });
      const badge = host.querySelector('[title="2 saved filters: 2 current."]');
      expect(badge?.textContent).toContain('2');
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });
});
