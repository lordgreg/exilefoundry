// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { Poe2FilterAdapter } from './Poe2FilterAdapter.tsx';
import { testCatalogue } from './catalogueFixture.ts';
import type { Poe2EconomySnapshot } from './economy.ts';
import { defaultPoe2State } from './catalogue.ts';
import { loadGameGoodState } from '../goodState.ts';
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
    createElement(Poe2FilterAdapter, {
      catalogue: testCatalogue,
      economy,
      now,
      compile: { compile: () => ({ ok: false, diagnostics: [] }) },
      ...extra,
    }),
  );
}

describe('PoE 2 filter adapter UI', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    for (const { host, root } of mounted.splice(0)) {
      act(() => root.unmount());
      host.remove();
    }
  });

  it('starts without an active selection or generated filter', () => {
    const html = render();
    expect(html).toContain('Path of Exile 2');
    expect(html).toContain('Nothing is selected yet');
    expect(html).not.toContain('From Scratch / Campaign / Soft');
    expect(html).toContain('aria-label="League"');
    expect(html).not.toContain('poe2-filter-theme-heading');
    expect(html).not.toContain('Editing filename');
    expect(html).not.toContain('Generate candidate filter');
    expect(html).toContain('How to install');
  });

  it('restores the last committed selection on a bare page', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    mounted.push({ host, root });

    await act(async () => {
      root.render(createElement(Poe2FilterAdapter, {
        catalogue: testCatalogue,
        economy,
        now,
        compile: { compile: () => ({ ok: false, diagnostics: [] }) },
        initialState: {
          mode: 'family',
          familyId: 'crossbow',
          phase: 'maps',
          strictness: 'strict',
        },
      }));
    });

    expect(loadGameGoodState('poe2')?.state).toMatchObject({
      mode: 'family',
      familyId: 'crossbow',
    });

    const html = render();
    expect(html).not.toContain('Nothing is selected yet');
    expect(html).toContain('Family preset');
    expect(html).toContain('Crossbow');
  });

  it('shows verification details only in expandable technical information', () => {
    const html = render();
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
    expect(html).toContain('PoE 2 filter output is generated locally in your browser; item matching is not verified against the live client.');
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
    expect(html).toContain('Campaign');
    expect(html).toContain('Maps');
    expect(html).toContain('Endgame');
    expect(html).not.toContain('/builds/');
  });

  it('exposes every supported selection mode and identifies the authored build profile', () => {
    if (!POE2_LOCAL_CATALOGUE) throw new Error('Expected the local PoE 2 catalogue');

    const html = renderToStaticMarkup(createElement(Poe2FilterAdapter, {
      catalogue: POE2_LOCAL_CATALOGUE,
      buildProfiles: POE2_LOCAL_BUILDS,
      compile: { compile: compileLocalPoe2Filter },
    }));

    for (const mode of ['By family', 'By ascendancy', 'Our builds', 'From scratch']) {
      expect(html).toContain(`>${mode}<`);
    }
    expect(html).not.toContain('By meta');

    const buildHtml = renderToStaticMarkup(createElement(Poe2FilterAdapter, {
      catalogue: POE2_LOCAL_CATALOGUE,
      buildProfiles: POE2_LOCAL_BUILDS,
      initialState: {
        mode: 'build',
        buildId: 'grim-pillars-spell-totem-oracle',
        phase: 'campaign',
        strictness: 'soft',
      },
      compile: { compile: compileLocalPoe2Filter },
    }));
    expect(buildHtml).toContain('Grim Pillars Spell Totem Oracle');
    expect(buildHtml).toContain('Druid / Oracle');
    expect(buildHtml).toContain('builds/grim-pillars-spell-totem-oracle.webp');
    expect(buildHtml).toContain('item matching is not verified');
    expect(buildHtml).toContain('item matching is not verified against the live client');
  });

  it('lists every authored build in Our builds', () => {
    if (!POE2_LOCAL_CATALOGUE) throw new Error('Expected the local PoE 2 catalogue');
    const html = renderToStaticMarkup(createElement(Poe2FilterAdapter, {
      catalogue: POE2_LOCAL_CATALOGUE,
      buildProfiles: POE2_LOCAL_BUILDS,
      initialState: {
        mode: 'build',
        buildId: 'arc-stormweaver',
        phase: 'campaign',
        strictness: 'soft',
      },
      compile: { compile: compileLocalPoe2Filter },
    }));
    expect(html).toContain('Arc Stormweaver');
    expect(html).toContain('Boneshatter Titan');
    expect(html).toContain('Grim Pillars Spell Totem Oracle');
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
      root.render(createElement(Poe2FilterAdapter, {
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
    expect(host.textContent).toContain('item matching is not verified');
    expect(host.textContent).toContain('Waystone');
    const preview = host.querySelector('details pre');
    expect(preview?.textContent).toContain('SetTextColor');
    expect(preview?.textContent).toContain('SetBackgroundColor');

    await clickButton('Download .filter');
    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(downloaded).toHaveLength(1);
    expect(await downloaded[0].text()).toBe(preview?.textContent);
    expect(revokeObjectURL).toHaveBeenCalledOnce();

    await clickButton('Our builds');
    await clickButton('Grim Pillars Spell Totem Oracle');
    expect(host.textContent).toContain('item matching is not verified');
    expect(host.textContent).toContain('Grim Pillars Spell Totem Oracle');
  });

  it('keeps phase and strictness available for a from-scratch PoE 2 filter', () => {
    const html = render({
      initialState: { mode: 'from-scratch', phase: 'maps', strictness: 'uber' },
      compile: { compile: compileLocalPoe2Filter },
    });
    expect(html).toContain('Campaign');
    expect(html).toContain('Maps');
    expect(html).toContain('Endgame');
    expect(html).toContain('Soft');
    expect(html).toContain('Strict');
    expect(html).toContain('Uber');
  });

  it('renders the shared summary, rules, share, preview and download surfaces', () => {
    if (!POE2_LOCAL_CATALOGUE) throw new Error('Expected the local PoE 2 catalogue');
    const html = renderToStaticMarkup(createElement(Poe2FilterAdapter, {
      catalogue: POE2_LOCAL_CATALOGUE,
      buildProfiles: POE2_LOCAL_BUILDS,
      compile: { compile: compileLocalPoe2Filter },
      initialState: {
        mode: 'family',
        familyId: POE2_LOCAL_CATALOGUE.families[0]!.id,
        phase: 'campaign',
        strictness: 'soft',
      },
    }));
    expect(html).toContain('Family preset');
    expect(html).toContain('Share or restore this filter');
    expect(html).toContain('Advanced rules');
    expect(html).toContain('Generated filter');
    expect(html).toContain('Download .filter');
    expect(html).toContain('Open PoE 2 Loot simulator');
  });

  it('applies the catalogue default immediately when a mode is selected', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    mounted.push({ host, root });
    await act(async () => {
      root.render(createElement(Poe2FilterAdapter, {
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

  it('shows ascendancy profiles with their descriptive warning', () => {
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

  it('renders the shared filter page order for the selected preset', () => {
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
    const save = html.indexOf('aria-label="Build name"');
    const download = html.indexOf('Download .filter');
    const share = html.indexOf('Share or restore this filter');
    const rules = html.indexOf('Advanced rules');
    const generated = html.indexOf('Generated filter');
    expect(summary).toBeGreaterThan(-1);
    expect(share).toBeGreaterThan(summary);
    expect(preview).toBeGreaterThan(share);
    expect(save).toBeGreaterThan(preview);
    expect(download).toBeGreaterThan(save);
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
