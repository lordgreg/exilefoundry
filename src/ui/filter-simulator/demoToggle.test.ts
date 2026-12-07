import { beforeEach, describe, expect, it } from 'vitest';
import { readDemoToggle, writeDemoToggle } from './LootSimulator.tsx';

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

describe('demo sound/voice preferences', () => {
  let data: Map<string, string>;

  beforeEach(() => {
    data = installStorage();
  });

  it('migrates legacy demo-sound and demo-voice keys on read and writes under exilefoundry.*', () => {
    data.set('filterpath.demo-sound.v1', 'off');
    data.set('filterpath.demo-voice.v1', 'on');

    expect(readDemoToggle('demo-sound.v1')).toBe(false);
    expect(data.get('exilefoundry.demo-sound.v1')).toBe('off');
    expect(data.has('filterpath.demo-sound.v1')).toBe(false);

    expect(readDemoToggle('demo-voice.v1')).toBe(true);
    expect(data.get('exilefoundry.demo-voice.v1')).toBe('on');
    expect(data.has('filterpath.demo-voice.v1')).toBe(false);

    writeDemoToggle('demo-sound.v1', true);
    expect(data.get('exilefoundry.demo-sound.v1')).toBe('on');
  });
});
