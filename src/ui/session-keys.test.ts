import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildSessionChannel,
  clearLiveHash,
  liveHashStorageKey,
  readLiveHash,
  writeLiveHash,
} from './session-keys.ts';

function installSessionStorage(): Map<string, string> {
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    },
  });
  return data;
}

describe('game session keys', () => {
  let data: Map<string, string>;

  beforeEach(() => {
    data = installSessionStorage();
  });

  it('keeps PoE 1 session names stable and gives PoE 2 independent names', () => {
    expect(liveHashStorageKey('poe1')).toBe('exilefoundry:hash');
    expect(buildSessionChannel('poe1')).toBe('exilefoundry');
    expect(liveHashStorageKey('poe2')).not.toBe(liveHashStorageKey('poe1'));
    expect(buildSessionChannel('poe2')).not.toBe(buildSessionChannel('poe1'));
  });

  it('round-trips raw session hashes and migrates legacy keys', () => {
    data.set('filterpath:hash', '#mode=build&id=rf');
    expect(readLiveHash('poe1')).toBe('#mode=build&id=rf');
    expect(data.get('exilefoundry:hash')).toBe('#mode=build&id=rf');
    expect(data.has('filterpath:hash')).toBe(false);

    data.set('filterpath:poe2:hash', '#mode=family');
    expect(readLiveHash('poe2')).toBe('#mode=family');
    expect(data.get('exilefoundry:poe2:hash')).toBe('#mode=family');
    expect(data.has('filterpath:poe2:hash')).toBe(false);

    writeLiveHash('poe1', '#updated');
    expect(data.get('exilefoundry:hash')).toBe('#updated');
    clearLiveHash('poe1');
    expect(data.has('exilefoundry:hash')).toBe(false);
  });
});
