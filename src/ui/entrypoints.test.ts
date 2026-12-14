import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (name: string) => readFileSync(resolve(root, name), 'utf8');

describe('site entrypoints', () => {
  it('forwards a legacy selection hash unchanged and leaves the game chooser as the no-hash landing page', () => {
    const inlineScript = read('index.html').match(
      /<script>\s*([\s\S]*?)\s*<\/script>/,
    )?.[1];
    expect(inlineScript).toBeDefined();

    const legacyHash = '#archetype=necro-minions&phase=endgame&strictness=uber';
    const runLandingScript = (hash: string) => {
      const location = { hash, replace: (target: string) => replacements.push(target) };
      const replacements: string[] = [];
      runInNewContext(inlineScript!, { window: { location } });
      return replacements;
    };

    expect(runLandingScript(legacyHash)).toEqual([`./filter.html${legacyHash}`]);
    expect(runLandingScript('')).toEqual([]);
    expect(runLandingScript('#game=poe2&mode=start')).toEqual([
      './filter.html#game=poe2&mode=start',
    ]);
  });

  it('waits for route preflight before mounting PoE 1 sessions', () => {
    const builder = read('src/ui/FilterBuilder.tsx');
    const demo = read('src/ui/FilterSimulatorPage.tsx');
    expect(builder).toContain('const route = useHashRoute(');
    expect(builder.indexOf("route.status === 'pending'")).toBeLessThan(
      builder.indexOf('return <FilterPageBody key='),
    );
    expect(demo).toContain('const route = useHashRoute(');
    expect(demo.indexOf("route.status === 'pending'")).toBeLessThan(
      demo.indexOf('return <Poe1FilterSimulatorPage key='),
    );
    expect(demo.indexOf('gameFromHash(`#${hash}`)')).toBeLessThan(
      demo.indexOf('setState(parseWizardHash(`#${hash}`))'),
    );
    const loadFile = builder.slice(builder.indexOf('const loadFile ='));
    expect(loadFile.indexOf('isPoe1SelectionHash(file.selection)')).toBeLessThan(
      loadFile.indexOf('parseWizardHash(`#${file.selection}`)'),
    );
  });
});
