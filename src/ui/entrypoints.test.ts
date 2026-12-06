import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (name: string) => readFileSync(resolve(root, name), 'utf8');

describe('site entrypoints', () => {
  it('opens on the game chooser and keeps the legacy hash forwarding', () => {
    const index = read('index.html');
    expect(index).toContain('/src/home-main.tsx');
    expect(index).toContain('./filter.html');
    expect(index).toContain('window.location.hash');
  });

  it('keeps the filter builder on its own page and one catalogue for both games', () => {
    expect(read('filter.html')).toContain('/src/main.tsx');
    expect(read('builds.html')).toContain('/src/builds-main.tsx');
    expect(read('src/builds-main.tsx')).toContain(
      "pageGame(window.location.search) === 'poe2'",
    );
    expect(read('vite.config.ts')).not.toContain('poe2-builds.html');
  });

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
    const wizard = read('src/ui/Wizard.tsx');
    const demo = read('src/ui/DemoPage.tsx');
    expect(wizard).toContain('const route = useHashRoute(');
    expect(wizard.indexOf("route.status === 'pending'")).toBeLessThan(
      wizard.indexOf('return <Poe1Wizard key='),
    );
    expect(demo).toContain('const route = useHashRoute(');
    expect(demo.indexOf("route.status === 'pending'")).toBeLessThan(
      demo.indexOf('return <Poe1DemoPage key='),
    );
    expect(demo.indexOf('gameFromHash(`#${hash}`)')).toBeLessThan(
      demo.indexOf('setState(parseWizardHash(`#${hash}`))'),
    );
    const loadFile = wizard.slice(wizard.indexOf('const loadFile ='));
    expect(loadFile.indexOf('isPoe1SelectionHash(file.selection)')).toBeLessThan(
      loadFile.indexOf('parseWizardHash(`#${file.selection}`)'),
    );
  });
});
