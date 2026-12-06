// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { Poe2Builder } from './Poe2Builder.tsx';
import { testCatalogue } from './catalogueFixture.ts';
import type { Poe2EconomySnapshot } from './economy.ts';
import { defaultPoe2State } from './catalogue.ts';
import {
  compileLocalPoe2Filter,
  POE2_LOCAL_BUILDS,
  POE2_LOCAL_CATALOGUE,
} from './localCandidate.ts';

const economy: Poe2EconomySnapshot = {
  schemaVersion: 1,
  league: { id: 'Forbidden Rites', name: 'Forbidden Rites' },
  fetchedAt: '2026-12-01T23:50:02.599Z',
  source: 'https://poe.ninja/poe2/economy',
  coverage: { currency: 'exchange/current/overview', primaryCurrency: 'divine' },
  tiers: { currency: { 'Divine Orb': 1, 'Exalted Orb': 3 } },
};
const now = Date.parse('2026-12-02T00:50:02.599Z');
const mounted: Array<{ host: HTMLDivElement; root: Root }> = [];
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

function render(extra: Record<string, unknown> = {}): string {
  return renderToStaticMarkup(
    createElement(Poe2Builder, {
      catalogue: testCatalogue,
      economy,
      now,
      compile: { compile: () => ({ ok: false, diagnostics: [] }) },
      ...extra,
    }),
  );
}

describe('PoE 2 builder UI', () => {
  afterEach(() => {
    for (const { host, root } of mounted.splice(0)) {
      act(() => root.unmount());
      host.remove();
    }
  });

  it('starts without an active selection or generated filter', () => {
    const html = render();
    expect(html).toContain('Path of Exile 2');
    expect(html).toContain('beta');
    expect(html).toContain('Nothing is selected yet');
    expect(html).not.toContain('From Scratch / Campaign / Soft');
    expect(html).toContain('aria-label="League"');
    expect(html).not.toContain('poe2-filter-theme-heading');
    expect(html).not.toContain('Editing filename');
    expect(html).not.toContain('Generate candidate filter');
    expect(html).toContain('How to install');
  });

  it('shows verification details only in expandable technical information', () => {
    const html = render();
    expect(html).toContain('beta');
    expect(html).not.toContain('assumed rather than verified');
    expect(html).not.toContain('not production-enabled');
    expect(html).not.toContain('build.html');
  });

  it('keeps clipboard parsing on the simulator and shows the visual preview below the selected summary', () => {
    const html = render({
      initialState: defaultPoe2State(testCatalogue),
      compile: {
        compile: () => ({
          ok: true,
          evaluate: () => ({ status: 'no-match', reason: 'No offline candidate rule matched.' }),
          metrics: { ruleCount: 2, baseTypeCount: 1 },
        }),
      },
    });
    expect(html).toContain('PoE 2 is a local development candidate; production downloads remain disabled.');
    expect(html).not.toContain('Local candidate preview; not verified for in-game behavior.');
    expect(html).toContain('Open PoE 2 Loot simulator');
    expect(html).not.toContain('Paste clipboard text');
    expect(html).not.toContain('Item Class:');
  });

  it('renders the catalogue controls and marks the active selection', () => {
    const html = render({
      initialState: {
        mode: 'family',
        familyId: 'crossbow',
        phase: 'campaign',
        strictness: 'soft',
      },
    });
    expect(html).toContain('Family preset');
    expect(html).toContain('Spear &amp; Shield');
    expect(html).toContain('Wand &amp; Focus');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('Crossbows.');
  });

  it('exposes every supported selection mode and identifies the Spark build as a draft fixture', () => {
    if (!POE2_LOCAL_CATALOGUE) throw new Error('Expected the local PoE 2 catalogue');

    const html = renderToStaticMarkup(createElement(Poe2Builder, {
      catalogue: POE2_LOCAL_CATALOGUE,
      buildProfiles: POE2_LOCAL_BUILDS,
      compile: { compile: compileLocalPoe2Filter },
    }));

    for (const mode of ['By family', 'By ascendancy', 'By build', 'From scratch']) {
      expect(html).toContain(`>${mode}<`);
    }
    expect(html).not.toContain('By meta');

    const buildHtml = renderToStaticMarkup(createElement(Poe2Builder, {
      catalogue: POE2_LOCAL_CATALOGUE,
      buildProfiles: POE2_LOCAL_BUILDS,
      initialState: {
        mode: 'build',
        buildId: POE2_LOCAL_BUILDS[0].id,
        phase: 'campaign',
        strictness: 'soft',
      },
      compile: { compile: compileLocalPoe2Filter },
    }));
    expect(buildHtml).toContain('Spark · Chronomancer (filter fixture)');
    expect(buildHtml).toContain('item matching is not verified');
    expect(buildHtml).toContain('production downloads remain disabled');
  });

  it('keeps the customized generated preview byte-identical to the validated download', async () => {
    const catalogue = POE2_LOCAL_CATALOGUE;
    if (!catalogue) throw new Error('Expected the local PoE 2 catalogue');

    const downloaded: Blob[] = [];
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      downloaded.push(blob as Blob);
      return 'blob:poe2-candidate-test';
    });
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    mounted.push({ host, root });

    await act(async () => {
      root.render(createElement(Poe2Builder, {
        catalogue,
        buildProfiles: POE2_LOCAL_BUILDS,
        compile: { compile: compileLocalPoe2Filter },
      }));
    });

    const clickButton = async (label: string, matchIndex = 0) => {
      const button = [...host.querySelectorAll<HTMLButtonElement>('button')]
        .filter((candidate) => candidate.textContent?.includes(label))[matchIndex];
      expect(button, `expected a button containing "${label}"`).toBeTruthy();
      await act(async () => button!.click());
    };

    await clickButton('By family');
    await clickButton('Wand & Focus');
    await clickButton('Maps');
    await clickButton('Dracula');

    expect(host.textContent).toContain('Wand & Focus');
    expect(host.textContent).toContain('Maps');
    expect(host.textContent).toContain('local development candidate');
    expect(host.textContent).toContain('offline candidate preview');
    expect(host.textContent).toContain('Waystone');
    const preview = host.querySelector('details pre');
    expect(preview?.textContent).toContain('SetTextColor');
    expect(preview?.textContent).toContain('SetBackgroundColor');

    await clickButton('Download .filter');
    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(downloaded).toHaveLength(1);
    expect(await downloaded[0].text()).toBe(preview?.textContent);
    expect(revokeObjectURL).toHaveBeenCalledOnce();

    await clickButton('By build');
    await clickButton('Spark · Chronomancer (filter fixture)');
    expect(host.textContent).toContain('item matching is not verified');
    expect(host.textContent).toContain('Spark · Chronomancer (filter fixture)');
  });

  it('applies the catalogue default immediately when a mode is selected', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    mounted.push({ host, root });
    await act(async () => {
      root.render(createElement(Poe2Builder, {
        catalogue: testCatalogue,
        economy,
        now,
        compile: { compile: () => ({ ok: false, diagnostics: [] }) },
      }));
    });

    await act(async () => {
      [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
        .find((button) => button.textContent?.toLowerCase().includes('family'))?.click();
    });

    expect(host.textContent).toContain('Spear & Shield');
    expect(host.textContent).toContain('Family preset');
    expect(host.textContent).not.toContain('Nothing is selected yet');
  });

  it('shows ascendancy profiles with their descriptive beta warning', () => {
    const html = render({
      initialState: {
        mode: 'ascendancy',
        ascendancyId: 'witchhunter',
        familyId: 'crossbow',
        phase: 'endgame',
        strictness: 'uber',
      },
    });
    expect(html).toContain('Mercenary / Ascendancy');
    expect(html).toContain('Crossbow equipment focus.');
    expect(html).toContain('Witchhunter');
  });

  it('puts download and share controls in the right preset card above the preview', () => {
    const html = render({
      initialState: {
        mode: 'family',
        familyId: 'crossbow',
        phase: 'campaign',
        strictness: 'soft',
      },
      compile: { compile: compileLocalPoe2Filter },
    });

    const summary = html.indexOf('Crossbow');
    const preview = html.indexOf('Open PoE 2 Loot simulator');
    const download = html.indexOf('Download .filter');
    const share = html.indexOf('Copy PoE 2 code');
    const filename = html.indexOf('In-game filter name');
    const buildName = html.indexOf('aria-label="Build name"');
    const save = html.indexOf('Save build and filters folder');
    const folder = html.indexOf('Filters folder');
    const rules = html.indexOf('Advanced rules');
    const generated = html.indexOf('Generated filter');
    expect(summary).toBeGreaterThan(-1);
    expect(download).toBeGreaterThan(summary);
    expect(share).toBeGreaterThan(download);
    expect(filename).toBeGreaterThan(summary);
    expect(preview).toBeGreaterThan(summary);
    expect(save).toBeGreaterThan(preview);
    expect(buildName).toBeGreaterThan(save);
    expect(folder).toBeGreaterThan(buildName);
    expect(rules).toBeGreaterThan(save);
    expect(generated).toBeGreaterThan(rules);
    expect(html).toContain('exilefoundry2-crossbow-campaign-soft.filter');
    expect(html).not.toContain('aria-label="Editing filename"');
    expect(html).not.toContain('Saved PoE 2 builds');
    expect(html).not.toContain('Candidate verification details');
    expect(html).not.toContain('does not infer a build from rolled mods');
    expect(html.match(/Download \.filter/g)).toHaveLength(1);
  });

  it('keeps PoE 2 guide routes out of the builder', () => {
    const html = render();
    expect(html).toContain('Path of Exile 2');
    expect(html).not.toContain('build.html');
  });
});
