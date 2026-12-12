import { beforeEach, describe, expect, it } from 'vitest';
import { readGemView, writeGemView } from './gem-view.ts';

function installStorage(): Map<string, string> {
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    },
  });
  return data;
}

let data: Map<string, string>;

beforeEach(() => {
  data = installStorage();
});

describe('PoE 2 gem view preference', () => {
  it('defaults to the socket board', () => {
    expect(readGemView()).toBe('board');
  });

  it('round-trips the table view under the ui namespace', () => {
    writeGemView('table');
    expect(readGemView()).toBe('table');
    expect(data.get('exilefoundry.ui.poe2-gems-view')).toBe('table');

    writeGemView('board');
    expect(readGemView()).toBe('board');
  });

  it('falls back to the board for an invalid stored value', () => {
    data.set('exilefoundry.ui.poe2-gems-view', 'grid');
    expect(readGemView()).toBe('board');
  });

  it('migrates the legacy preference key', () => {
    data.set('filterpath.ui.poe2-gems-view', 'table');
    expect(readGemView()).toBe('table');
    expect(data.get('exilefoundry.ui.poe2-gems-view')).toBe('table');
    expect(data.has('filterpath.ui.poe2-gems-view')).toBe(false);
  });
});
