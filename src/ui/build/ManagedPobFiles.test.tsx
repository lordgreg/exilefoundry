// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { Build } from '../../core/builds/types.ts';
import type { Poe2Guide } from '../../compiled-data/poe2-guides.ts';
import ManagedPobFiles from './ManagedPobFiles.tsx';

const mocks = vi.hoisted(() => ({
  generatePoe1: vi.fn(async () => ({ xml: '<PathOfBuilding/>', code: 'fresh-poe1-build-code' })),
  generatePoe2: vi.fn(async () => ({ xml: '<PathOfBuilding/>', code: 'fresh-poe2-build-code' })),
  copy: vi.fn(async (_text: string) => true),
}));
vi.mock('../../core/builds/pob1-export.mjs', () => ({ generatePob1: mocks.generatePoe1 }));
vi.mock('../../core/poe2/pob2-export.mjs', () => ({ generatePob2: mocks.generatePoe2 }));
vi.mock('../download.ts', () => ({ copyText: mocks.copy }));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe('compact PoB clipboard row', () => {
  it.each(['poe1', 'poe2'] as const)('copies a fresh full %s code only on request, with manual fallback', async (game) => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    const props = {
      buildId: 'test-guide', game,
      poe1Build: { measurements: {} } as Build,
      poe2Guide: {} as Poe2Guide,
    };
    const generator = game === 'poe1' ? mocks.generatePoe1 : mocks.generatePoe2;
    const fullCode = `fresh-${game}-build-code`;
    try {
      mocks.generatePoe1.mockClear();
      mocks.generatePoe2.mockClear();
      mocks.copy.mockClear();
      await act(async () => { root.render(<ManagedPobFiles {...props} />); });
      expect(mocks.generatePoe1).not.toHaveBeenCalled();
      expect(mocks.generatePoe2).not.toHaveBeenCalled();
      expect(host.textContent).toContain('Path of Building');
      expect(host.querySelectorAll('button')).toHaveLength(1);
      expect(host.querySelector('button')?.textContent?.trim()).toBe('Copy Code');
      expect(host.textContent).not.toMatch(/\.xml|Download|Choose folder|Save to folder|Clear local/);
      const button = () => host.querySelector('button')!;
      await act(async () => { button().click(); });
      expect(generator).toHaveBeenCalledTimes(1);
      expect(mocks.copy).toHaveBeenCalledWith(fullCode);
      expect(host.textContent).toContain('Copied');
      mocks.copy.mockResolvedValueOnce(false);
      await act(async () => { button().click(); });
      expect(generator).toHaveBeenCalledTimes(2);
      expect(host.querySelector('textarea')?.value).toBe(fullCode);
      expect(host.textContent).toContain('Clipboard access failed.');
      expect(host.querySelectorAll('button')).toHaveLength(1);
      generator.mockRejectedValueOnce(new Error('Export unavailable'));
      await act(async () => { button().click(); });
      expect(host.textContent).toContain('Export unavailable');
      expect(host.querySelector('textarea')).toBeNull();
      expect(mocks.copy).toHaveBeenCalledTimes(2);
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });

  it('does not offer clipboard import when the guide has no export', async () => {
    const host = document.createElement('div');
    const root = createRoot(host);
    try {
      await act(async () => { root.render(<ManagedPobFiles buildId="no-export" game="poe1" />); });
      expect(host.textContent).toContain('No PoB export is available');
      expect(host.querySelector('button')).toBeNull();
    } finally {
      act(() => root.unmount());
    }
  });
});
