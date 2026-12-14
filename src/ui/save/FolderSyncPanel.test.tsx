// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FolderSyncPanel, { type FolderSyncState } from './FolderSyncPanel.tsx';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const cleanup: Array<() => void> = [];
afterEach(() => cleanup.splice(0).forEach((fn) => fn()));

function folder(overrides: Partial<FolderSyncState> = {}): FolderSyncState {
  return {
    supported: true, platform: 'linux', handle: null, permission: 'unknown',
    probe: null, status: null, busy: false,
    choose: vi.fn(async () => {}), grant: vi.fn(async () => {}),
    test: vi.fn(async () => {}), forget: vi.fn(async () => {}),
    ...overrides,
  };
}

const connected = { name: 'Path of Exile 2' } as FileSystemDirectoryHandle;
const fileName = 'exilefoundry2-minion-army-spirit-walker-endgame-strict.filter';

function mount(initial: FolderSyncState, compact = true, statusActionsOnly = true) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  cleanup.push(() => { act(() => root.unmount()); host.remove(); });
  const onWrite = vi.fn();
  const onDownload = vi.fn();
  const onClear = vi.fn();
  const render = (state: FolderSyncState) => act(() => root.render(
    <FolderSyncPanel title="Filters folder" folder={state} fileName={fileName}
      autoFileName={fileName} fileNamePrefix="unused-" fileNameSuffix=".filter"
      compact={compact} statusActionsOnly={statusActionsOnly}
      downloadLabel="Download .filter" onDownload={onDownload}
      writeLabel="Save to folder" onWrite={onWrite}
      extraActions={<button onClick={onClear}>Clear local</button>}
      footerActions={<a href="./filter.html">Advanced filter customization</a>}
    />,
  ));
  render(initial);
  const button = (label: string) => [...host.querySelectorAll<HTMLButtonElement>('button')]
    .find((element) => element.textContent === label);
  return { host, render, button, onWrite, onDownload, onClear };
}

describe('FolderSyncPanel', () => {
  it('promotes folder selection without exposing rename, write or disconnected secondary actions', () => {
    const state = folder();
    const { host, button, onDownload } = mount(state);
    expect(button('Choose folder')?.className).toContain('bg-gold-400');
    expect(button('Download .filter')?.className).toContain('border-ink-600');
    expect(button('Download .filter')?.className).not.toContain('bg-gold-400');
    expect(button('Download .filter')?.parentElement?.className).toContain('ml-auto');
    expect(button('Save to folder')).toBeUndefined();
    expect(host.querySelector('input')).toBeNull();
    expect(host.querySelector('[aria-label="Filters folder options"]')).toBeNull();
    expect(host.querySelector('a')?.closest('details')).toBeNull();
    act(() => button('Choose folder')?.click());
    expect(state.choose).toHaveBeenCalledOnce();
    act(() => button('Download .filter')?.click());
    expect(onDownload).toHaveBeenCalledWith(fileName);
  });

  it('offers connected secondary actions in a keyboard-accessible disclosure, hiding tested access', () => {
    const state = folder({ handle: connected, permission: 'granted', probe: 'ok' });
    const { host, button, onClear } = mount(state);
    const menu = host.querySelector('summary[aria-label="Filters folder options"]')?.closest('details');
    expect(menu).toBeTruthy();
    const download = button('Download .filter');
    expect(download?.className).toContain('border-ink-600');
    expect(download?.className).not.toContain('bg-gold-400');
    expect(download?.parentElement).toBe(menu?.parentElement);
    expect(download?.nextElementSibling).toBe(menu);
    expect(menu?.parentElement?.className).toContain('justify-end');
    expect(menu?.className).toContain('relative');
    expect(menu?.className).not.toContain('open:basis-full');
    expect(menu?.querySelector('div')?.className).toContain('absolute right-0 top-full');
    expect(button('Change folder')?.closest('details')).toBe(menu);
    expect(button('Forget')?.closest('details')).toBe(menu);
    expect(button('Clear local')?.closest('details')).toBe(menu);
    expect(button('Test access')).toBeUndefined();
    expect(host.querySelector('a')?.closest('details')).toBeNull();
    menu!.open = true;
    act(() => button('Clear local')?.click());
    expect(onClear).toHaveBeenCalledOnce();
    expect(menu!.open).toBe(false);
    menu!.open = true;
    act(() => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
    expect(menu!.open).toBe(false);
    menu!.open = true;
    act(() => menu!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(menu!.open).toBe(false);
    expect(document.activeElement).toBe(menu!.querySelector('summary'));
  });

  it('exposes Test access only for failed or denied access and promotes Grant access', () => {
    const state = folder({ handle: connected, permission: 'granted', probe: null });
    const { render, button } = mount(state);
    expect(button('Test access')).toBeUndefined();
    render({ ...state, probe: 'read-only' });
    expect(button('Test access')?.closest('details')).toBeTruthy();
    render({ ...state, probe: 'ok' });
    expect(button('Test access')).toBeUndefined();
    render({ ...state, permission: 'denied', probe: null });
    expect(button('Grant access')?.closest('details')).toBeNull();
    expect(button('Test access')).toBeTruthy();
    act(() => button('Grant access')?.click());
    expect(state.grant).toHaveBeenCalledOnce();
  });

  it('keeps standalone writes and downloads on the exact generated filename', () => {
    const { host, button, onDownload, onWrite } = mount(
      folder({ handle: connected, permission: 'granted', probe: 'ok' }), false, false,
    );
    expect(host.querySelector('input')).toBeNull();
    act(() => button('Download .filter')?.click());
    act(() => button('Save to folder')?.click());
    expect(onDownload).toHaveBeenCalledWith(fileName);
    expect(onWrite).toHaveBeenCalledWith(fileName);
  });
});
