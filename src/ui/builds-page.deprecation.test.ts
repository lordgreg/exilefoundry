// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { POE1_DEPRECATIONS } from '../core/builds/deprecation.ts';
import BuildsPage from './BuildsPage.tsx';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe('PoE1 catalogue archive toggle', () => {
  it('reveals retired guide links on demand, while preserving active structured data', () => {
    localStorage.clear();
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    try {
      act(() => root.render(createElement(BuildsPage, { game: 'poe1' })));
      const publishedData = host.querySelector('script[type="application/ld+json"]')?.textContent;
      expect(publishedData).toBeTruthy();
      const toggle = host.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
      expect(toggle.checked).toBe(false);
      const retired = Object.keys(POE1_DEPRECATIONS);
      for (const id of retired) expect(host.querySelector(`a[href="./build.html#build=${id}"]`)).toBeNull();
      act(() => toggle.click());
      expect(toggle.checked).toBe(true);
      for (const id of retired) expect(host.querySelector(`a[href="./build.html#build=${id}"]`)?.closest('article')?.textContent).toContain('Deprecated');
      expect(host.querySelector('script[type="application/ld+json"]')?.textContent).toBe(publishedData);
      act(() => toggle.click());
      for (const id of retired) expect(host.querySelector(`a[href="./build.html#build=${id}"]`)).toBeNull();
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });
});
