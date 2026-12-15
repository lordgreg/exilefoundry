// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { usePoe2BuildPlannerFolder } from './usePoe2BuildPlannerFolder.ts';

const mocks = vi.hoisted(() => ({ handle: null as FileSystemDirectoryHandle | null }));
vi.mock('../../sync/handles.ts', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../sync/handles.ts')>(),
  loadDirectoryHandle: async () => mocks.handle,
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe('restored Build Planner folder', () => {
  it('only queries permission and lists files; no test writes or obsolete action prompt', async () => {
    const queryPermission = vi.fn(async () => 'granted' as const);
    const getFileHandle = vi.fn();
    const removeEntry = vi.fn();
    const values = vi.fn(async function* () { /* empty directory */ });
    mocks.handle = { name: 'BuildPlanner', queryPermission, getFileHandle, removeEntry, values } as unknown as FileSystemDirectoryHandle;
    const host = document.createElement('div');
    const root = createRoot(host);
    function Harness() {
      const folder = usePoe2BuildPlannerFolder();
      return <div>{folder.permission} · {folder.probe ?? 'unprobed'} · {folder.status}</div>;
    }
    try {
      await act(async () => { root.render(<Harness />); });
      expect(queryPermission).toHaveBeenCalledWith({ mode: 'readwrite' });
      expect(values).toHaveBeenCalledTimes(1);
      expect(getFileHandle).not.toHaveBeenCalled();
      expect(removeEntry).not.toHaveBeenCalled();
      expect(host.textContent).toContain('granted · unprobed');
      expect(host.textContent).toContain('Browser write permission granted.');
      expect(host.textContent).not.toContain('Choose Test access');
    } finally {
      act(() => root.unmount());
    }
  });
});
