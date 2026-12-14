// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { POE2_GUIDES } from '../../compiled-data/poe2-guides.ts';
import { buildPoe2BuildPlannerFile } from '../../compiled-data/poe2-build-planner.ts';
import type { ManagedBuildStatus } from '../../sync/build-files.ts';
import type { Poe2BuildPlannerFolder } from '../save/usePoe2BuildPlannerFolder.ts';
import BuildPlannerExport from './BuildPlannerExport.tsx';

const mocks = vi.hoisted(() => ({
  folder: null as Poe2BuildPlannerFolder | null,
  download: vi.fn(),
}));
vi.mock('../save/usePoe2BuildPlannerFolder.ts', () => ({ usePoe2BuildPlannerFolder: () => mocks.folder }));
vi.mock('../download.ts', async (importOriginal) => ({
  ...await importOriginal<typeof import('../download.ts')>(),
  downloadFilter: mocks.download,
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const guide = POE2_GUIDES[0]!;
const expected = buildPoe2BuildPlannerFile(guide);

function folder(overrides: Partial<Poe2BuildPlannerFolder> = {}): Poe2BuildPlannerFolder {
  return {
    supported: true, platform: 'linux', handle: null, permission: 'unknown',
    status: null, probe: null, busy: false, files: [],
    choose: vi.fn(), grant: vi.fn(), test: vi.fn(), forget: vi.fn(),
    check: vi.fn(async () => 'not-saved' as const),
    write: vi.fn(async () => ({ ok: true, message: 'written' })),
    clear: vi.fn(async () => ({ ok: true, message: 'cleared' })),
    autoWrite: vi.fn(async () => ({ ok: true, wrote: true } as const)),
    ...overrides,
  };
}

async function render(overrides: Partial<Poe2BuildPlannerFolder>, test: (host: HTMLElement, folder: Poe2BuildPlannerFolder) => Promise<void>, autoUpdate = false) {
  mocks.download.mockClear();
  const current = folder(overrides);
  mocks.folder = current;
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => { root.render(<BuildPlannerExport guide={guide} autoUpdate={autoUpdate} onNotice={vi.fn()} />); });
    await test(host, current);
  } finally {
    act(() => root.unmount());
    host.remove();
  }
}

function statusButton(host: HTMLElement, label: string) {
  const match = [...host.querySelectorAll('button')].find((item) => item.getAttribute('aria-label')?.startsWith(label));
  if (!match) throw new Error(`Missing status: ${label}`);
  return match;
}

const handle = { name: 'BuildPlanner' } as FileSystemDirectoryHandle;

describe('canonical Build Planner row', () => {
  it('uses the disconnected status and explicit download for the same canonical export without rename or raw JSON controls', async () => {
    await render({}, async (host) => {
      expect(host.textContent).toContain(expected.fileName);
      expect(host.textContent).not.toMatch(/Rename file|Copy JSON|Build Planner details|Show the file/);
      expect(host.querySelector('input, pre, textarea')).toBeNull();
      await act(async () => { statusButton(host, 'Not connected:').click(); });
      const download = [...host.querySelectorAll('button')].find((item) => item.textContent?.trim() === 'Download .build')!;
      await act(async () => { download.click(); });
      expect(mocks.download).toHaveBeenCalledTimes(2);
      expect(mocks.download).toHaveBeenNthCalledWith(1, expected.fileName, expected.text);
      expect(mocks.download).toHaveBeenNthCalledWith(2, expected.fileName, expected.text);
    });
  });

  it('requests permission from the status without writing or disabling downloads', async () => {
    await render({ handle, permission: 'prompt' }, async (host, current) => {
      await act(async () => { statusButton(host, 'Permission needed:').click(); });
      expect(current.grant).toHaveBeenCalledTimes(1);
      expect(current.write).not.toHaveBeenCalled();
      expect([...host.querySelectorAll('button')].find((item) => item.textContent?.trim() === 'Download .build')?.disabled).toBe(false);
    });
  });

  it.each([
    ['not-saved', 'Not saved locally:', 'Save to folder'],
    ['current', 'Up to date:', 'Update in folder'],
    ['outdated', 'Update required:', 'Update in folder'],
    ['problem', 'Needs attention:', 'Update in folder'],
  ] as const)('uses the validated writer for %s files with the canonical name', async (fileStatus, label, action) => {
    await render({ handle, permission: 'granted', check: vi.fn(async () => fileStatus as ManagedBuildStatus) }, async (host, current) => {
      expect(current.check).toHaveBeenCalledWith(expected.fileName, expected.text);
      const button = statusButton(host, label);
      expect(button.title).toBe(action);
      await act(async () => { button.click(); });
      expect(current.write).toHaveBeenCalledWith(expected.fileName, expected.text);
      expect(current.autoWrite).not.toHaveBeenCalled();
    });
  });

  it('keeps clear confirmation and canonical file targeting', async () => {
    await render({ handle, permission: 'granted', check: vi.fn(async () => 'current' as const) }, async (host, current) => {
      const clear = [...host.querySelectorAll('button')].find((item) => item.textContent?.trim() === 'Clear local .build')!;
      const descriptor = Object.getOwnPropertyDescriptor(window, 'confirm');
      const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
      Object.defineProperty(window, 'confirm', { configurable: true, value: confirm });
      try {
        const disclosure = clear.closest('details');
        if (disclosure) disclosure.open = true;
        await act(async () => { clear.click(); });
        expect(current.clear).not.toHaveBeenCalled();
        if (disclosure) disclosure.open = true;
        await act(async () => { clear.click(); });
        expect(current.clear).toHaveBeenCalledWith(expected.fileName, expected.text);
      } finally {
        if (descriptor) Object.defineProperty(window, 'confirm', descriptor);
        else Reflect.deleteProperty(window, 'confirm');
      }
    });
  });

  it('keeps canonical automatic synchronization', async () => {
    await render({ handle, permission: 'granted', files: [{ name: expected.fileName, size: 1, modified: 1 }] }, async (_host, current) => {
      expect(current.autoWrite).toHaveBeenCalledWith(expected.fileName, expected.text);
      expect(current.write).not.toHaveBeenCalled();
    }, true);
  });
});
