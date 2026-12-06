// @vitest-environment happy-dom
import { createElement } from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TestsPage from './TestsPage.tsx';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mounted: { host: HTMLDivElement; root: ReturnType<typeof createRoot> }[] = [];

afterEach(() => {
  vi.useRealTimers();
  for (const { host, root } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
});

describe('PoE 1 Behaviour audit page', () => {
  it('shows a loading state, then the preset dropdown and selected audit output', async () => {
    vi.useFakeTimers();
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    mounted.push({ host, root });

    await act(async () => {
      root.render(createElement(TestsPage));
    });
    expect(host.textContent).toContain('Building the Path of Exile 1 behaviour audit');

    await act(async () => {
      vi.runAllTimers();
    });

    expect(host.textContent).toContain('Behaviour audit');
    expect(host.innerHTML).toContain('aria-label="Select audit preset"');
    expect(host.innerHTML).toContain('shown by rule');
    expect(host.innerHTML).toContain('shown by default');
    expect(host.innerHTML).toContain('hidden');
    expect(host.innerHTML).toContain('variants');
    expect(host.innerHTML).toMatch(/<details[^>]*open/);
    expect(host.innerHTML.match(/<details[^>]*open/g)).toHaveLength(1);
    expect(host.innerHTML).toContain('<summary');
    expect(host.innerHTML).not.toContain('overflow-x-auto');
    expect(host.innerHTML).not.toContain('writing-mode:vertical-rl');
  });
});
