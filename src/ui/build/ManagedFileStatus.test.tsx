// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import ManagedFileStatus, { type ManagedFileStatusKind } from './ManagedFileStatus.tsx';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe('shared managed file status action', () => {
  it.each([
    ['current', 'Up to date', '✓'],
    ['outdated', 'Update required', '↻'],
    ['missing', 'Not saved locally', '↻'],
    ['permission', 'Permission needed', '!'],
    ['problem', 'Needs attention', '!'],
    ['disconnected', 'Not connected', ''],
    ['checking', 'Checking…', ''],
    ['unavailable', 'Unavailable', '!'],
  ] as const)('presents %s accurately and only acts when available', async (status, label, glyph) => {
    const host = document.createElement('div');
    const root = createRoot(host);
    const action = vi.fn();
    try {
      await act(async () => root.render(<ManagedFileStatus status={status as ManagedFileStatusKind}
        actionLabel="Refresh selected files" onAction={action} />));
      const button = host.querySelector('button')!;
      expect(button.textContent).toContain(label);
      if (glyph) expect(button.textContent).toContain(glyph);
      const inactive = status === 'checking' || status === 'unavailable';
      expect(button.disabled).toBe(inactive);
      expect(button.getAttribute('aria-label')).toBe(inactive ? label : `${label}: Refresh selected files`);
      await act(async () => button.click());
      expect(action).toHaveBeenCalledTimes(inactive ? 0 : 1);
    } finally { act(() => root.unmount()); }
  });
});
