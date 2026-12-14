// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { Poe2Guide } from '../../compiled-data/poe2-guides.ts';
import ManagedPobFiles from './ManagedPobFiles.tsx';

const mocks = vi.hoisted(() => ({
  generate: vi.fn(async () => ({ xml: '<PathOfBuilding/>', code: 'fresh-build-code' })),
  copy: vi.fn(async (_text: string) => true),
}));
vi.mock('../../core/poe2/pob2-export.mjs', () => ({ generatePob2: mocks.generate }));
vi.mock('../download.ts', () => ({ copyText: mocks.copy, downloadFilter: vi.fn() }));
vi.mock('../../sync/handles.ts', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../sync/handles.ts')>(),
  loadDirectoryHandle: async () => null,
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe('compact PoB file row', () => {
  it('copies a fresh code directly on request, with manual fallback', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    const props = {
      buildId: 'test-guide', game: 'poe2' as const,
      poe2Guide: {} as Poe2Guide,
      autoUpdate: true, syncRequest: 0, onNotice: vi.fn(),
    };
    try {
      mocks.generate.mockClear();
      mocks.copy.mockClear();
      await act(async () => { root.render(<ManagedPobFiles {...props} />); });
      expect(mocks.generate).not.toHaveBeenCalled();
      expect(host.textContent).toContain('exilefoundry-poe2-test-guide.xml');
      const button = () => [...host.querySelectorAll('button')].find((item) => item.textContent?.startsWith('Copy full') || item.textContent === 'Copied')!;
      await act(async () => { button().click(); });
      expect(mocks.generate).toHaveBeenCalledTimes(1);
      expect(mocks.copy).toHaveBeenCalledWith('fresh-build-code');
      expect(host.textContent).toContain('Copied');
      mocks.copy.mockResolvedValueOnce(false);
      await act(async () => { button().click(); });
      expect(mocks.generate).toHaveBeenCalledTimes(2);
      expect(host.querySelector('textarea')?.value).toBe('fresh-build-code');
      expect(host.textContent).toContain('Clipboard access failed.');
      expect(host.textContent).not.toContain('Clear local XML');
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });
});
