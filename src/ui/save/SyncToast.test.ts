// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SyncToast, { type SyncNotice } from './SyncToast.tsx';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mounted: Array<{ host: HTMLDivElement; root: Root }> = [];

afterEach(() => {
  vi.useRealTimers();
  for (const { host, root } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
  document.body.replaceChildren();
});

function mount(notice: SyncNotice | null) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  mounted.push({ host, root });
  act(() => {
    root.render(createElement(SyncToast, { notice, onDismiss: () => {} }));
  });
  return { host, root };
}

describe('SyncToast', () => {
  it('keeps the notice mounted for the exit transition, then removes it', () => {
    vi.useFakeTimers();
    const { host, root } = mount({ kind: 'error', title: 'Filter sync failed' });

    expect(host.querySelector('[data-sync-notice]')?.getAttribute('data-visible')).toBe('true');

    act(() => {
      root.render(createElement(SyncToast, { notice: null, onDismiss: () => {} }));
    });
    expect(host.querySelector('[data-sync-notice]')?.getAttribute('data-visible')).toBe('false');

    act(() => {
      vi.advanceTimersByTime(180);
    });
    expect(host.querySelector('[data-sync-notice]')).toBeNull();
  });
});
