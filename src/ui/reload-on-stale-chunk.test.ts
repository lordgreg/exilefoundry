// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type RecoveryModule = typeof import('./reload-on-stale-chunk.ts');

let reload: ReturnType<typeof vi.fn>;

async function load(): Promise<RecoveryModule> {
  // Reset the module-level "installed" flag between tests.
  vi.resetModules();
  return import('./reload-on-stale-chunk.ts');
}

beforeEach(() => {
  window.sessionStorage.clear();
  reload = vi.fn();
  Object.defineProperty(window.location, 'reload', {
    configurable: true,
    value: reload,
  });
});

afterEach(() => {
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('stale chunk recovery', () => {
  it('reloads once, then surfaces the error instead of looping', async () => {
    const { reloadOnStaleChunk } = await load();

    const pending = reloadOnStaleChunk(new Error('old chunk'));
    expect(reload).toHaveBeenCalledTimes(1);

    let settled = false;
    void pending.then(
      () => { settled = true; },
      () => { settled = true; },
    );
    await Promise.resolve();
    expect(settled).toBe(false);

    expect(() => reloadOnStaleChunk(new Error('old chunk'))).toThrow('old chunk');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('recovers a nested Vite dynamic import failure once', async () => {
    const { installStaleChunkRecovery } = await load();
    installStaleChunkRecovery();
    installStaleChunkRecovery();

    window.dispatchEvent(new Event('vite:preloadError'));
    expect(reload).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new Event('vite:preloadError'));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
