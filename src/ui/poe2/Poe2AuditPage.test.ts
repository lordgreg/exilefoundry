// @vitest-environment happy-dom
import { createElement } from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Poe2AuditPage from './Poe2AuditPage.tsx';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mounted: { host: HTMLDivElement; root: ReturnType<typeof createRoot> }[] = [];

afterEach(() => {
  vi.useRealTimers();
  for (const { host, root } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
});

describe('PoE 2 Behaviour audit page', () => {
  it('shows a loading state, then local candidate outcomes across selections and samples', async () => {
    vi.useFakeTimers();
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    mounted.push({ host, root });

    await act(async () => {
      root.render(createElement(Poe2AuditPage));
    });
    expect(host.textContent).toContain('Running the Path of Exile 2 behaviour audit');

    await act(async () => {
      vi.runAllTimers();
    });

    expect(host.textContent).toContain('Behaviour audit');
    expect(host.textContent).toContain('offline candidate evaluator');
    expect(host.textContent).toContain('not verified');
    expect(host.innerHTML).toContain('aria-label="Select audit preset"');
    expect(host.textContent).toContain('From Scratch');
    expect(host.innerHTML).toContain('label="Family"');
    expect(host.innerHTML).toContain('label="Ascendancy"');
    expect(host.innerHTML).toContain('label="Our builds"');
    expect(host.innerHTML).toMatch(/<details[^>]*open/);
    expect(host.innerHTML.match(/<details[^>]*open/g)).toHaveLength(1);
    expect(host.innerHTML).toContain('<summary');
    expect(host.textContent).toContain('Waystone');
    expect(host.textContent).toContain('Orb of Transmutation');
    expect(host.textContent).toContain('No candidate match');
    expect(host.innerHTML).toContain('grid-cols-1');
    expect(host.innerHTML).toContain('aria-pressed="false"');
    expect(host.textContent).not.toContain('GO');
    expect(host.textContent).not.toContain('STOP');
  }, 20_000);
});
