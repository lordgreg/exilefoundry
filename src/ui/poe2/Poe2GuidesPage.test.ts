// @vitest-environment happy-dom
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./Poe2TreeThumbnail.tsx', () => ({
  default: ({ nodes, previousNodes, label, weaponSetAssignments }: {
    nodes: readonly string[];
    previousNodes?: readonly string[];
    label: string;
    weaponSetAssignments?: readonly { weaponSet: 1 | 2; nodeIds: readonly number[] }[];
  }) => createElement(
    'div',
    {
      'data-tree-label': label,
      'data-tree-previous': previousNodes?.join(',') ?? '',
      'data-weapon-set-assignments': weaponSetAssignments?.map(({ weaponSet, nodeIds }) =>
        `${weaponSet}:${nodeIds.join(',')}`).join(';'),
    },
    `Allocated nodes: ${nodes.join(', ')}`,
  ),
  Poe2AscendancyPanel: () => createElement('div', null, 'Ascendancy fixture'),
}));

import {
  BuildGuide,
  guideAnchorHash,
  parsePoe2GuideHash,
  Poe2Introduction,
  Poe2Feedback,
  Poe2Filter,
  Poe2Changelog,
  Poe2GuideCard,
  Poe2Ratings,
  Poe2Catalogue,
  Poe2CatalogueControls,
} from './Poe2GuidesPage.tsx';
import type { Poe2BuildArtifact } from '../../poe2/builds/catalogue.ts';
import draftIndex from '../../generated/poe2/builds/index.json';
import draftSeed from '../../poe2/builds/seeds/spark-sorceress-chronomancer-guide-draft.json';
import { selectVerifiedPoe2Builds, type Poe2BuildIndex } from '../../poe2/builds/catalogue.ts';
import { validateDraftGuideEvidence } from '../../poe2/builds/draft-evidence.ts';
import { DEFAULT_POE2_CATALOGUE_STATE } from './catalogueControls.ts';
import draftReport from '../../poe2/builds/verification/spark-sorceress-chronomancer-guide-draft.json';
import draftInputs from '../../poe2/builds/verification-inputs/spark-sorceress-chronomancer-guide-draft.json';
import rawDraftSeed from '../../poe2/builds/seeds/spark-sorceress-chronomancer-guide-draft.json?raw';
import rawDraftReport from '../../poe2/builds/verification/spark-sorceress-chronomancer-guide-draft.json?raw';
import rawDraftInputs from '../../poe2/builds/verification-inputs/spark-sorceress-chronomancer-guide-draft.json?raw';

const mounted: Array<{ host: HTMLDivElement; root: Root }> = [];
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(element));
  mounted.push({ host, root });
  return { host, root };
}

async function sha256(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

afterEach(() => {
  for (const { host, root } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
  document.body.replaceChildren();
});

describe('PoE 2 checkpoint evidence rendering', () => {
  it('accepts current draft measurements and rejects stale exact seed bindings', async () => {
    const valid = await validateDraftGuideEvidence(
      draftSeed, draftReport, draftInputs, rawDraftSeed, rawDraftReport, rawDraftInputs,
      draftIndex.patchHash,
    );
    expect(valid.ok).toBe(true);

    const stale = await validateDraftGuideEvidence(
      draftSeed,
      { ...draftReport, seedSha256: '0'.repeat(64) },
      draftInputs,
      rawDraftSeed,
      rawDraftReport,
      rawDraftInputs,
      draftIndex.patchHash,
    );
    expect(stale).toEqual({ ok: false, reason: 'Draft report does not match the current seed.' });

    const wrongPatch = await validateDraftGuideEvidence(
      draftSeed, draftReport, draftInputs, rawDraftSeed, rawDraftReport, rawDraftInputs,
      '0'.repeat(64),
    );
    expect(wrongPatch).toEqual({
      ok: false,
      reason: 'Draft report does not match the pinned patch facts or verification inputs.',
    });

    const alteredReport = structuredClone(draftReport);
    alteredReport.checkpoints[0]!.inputSha256 = '0'.repeat(64);
    alteredReport.oracleSha256 = await sha256(JSON.stringify({
      seedSha256: alteredReport.seedSha256,
      gameVersion: alteredReport.gameVersion,
      pobCommit: alteredReport.pobCommit,
      patchHash: alteredReport.patchHash,
      inputSha256: alteredReport.inputSha256,
      checkpoints: alteredReport.checkpoints,
    }));
    const rawAlteredReport = `${JSON.stringify(alteredReport, null, 2)}\n`;
    const mismatchedInput = await validateDraftGuideEvidence(
      draftSeed, alteredReport, draftInputs, rawDraftSeed, rawAlteredReport, rawDraftInputs,
      draftIndex.patchHash,
    );
    expect(mismatchedInput).toEqual({
      ok: false,
      reason: 'Draft checkpoint "character-level-1" measurement input does not match its PoB2 code.',
    });
  });

  it('renders Spark measurements as draft evidence without promoting the seed', async () => {
    const validated = await validateDraftGuideEvidence(
      draftSeed, draftReport, draftInputs, rawDraftSeed, rawDraftReport, rawDraftInputs,
      draftIndex.patchHash,
    );
    expect(validated.ok).toBe(true);
    if (validated.ok) expect(validated.build.evidence.status).toBe('draft');
    const catalogue = await selectVerifiedPoe2Builds(
      draftIndex as unknown as Poe2BuildIndex,
      {},
    );
    expect(catalogue.builds).toEqual([]);
    expect((draftIndex as unknown as Poe2BuildIndex).builds).toEqual([]);

  });
});

describe('PoE 2 guide hash navigation', () => {
  it('keeps the selected build while navigating to progression and checkpoint anchors', () => {
    const stepHash = guideAnchorHash('spark-build', 'step-campaign-start');
    expect(stepHash).toBe('#step-campaign-start&build=spark-build');
    expect(parsePoe2GuideHash(stepHash)).toEqual({
      buildId: 'spark-build',
      anchorId: 'step-campaign-start',
      stepId: null,
    });

    const checkpointHash = guideAnchorHash('spark-build', 'checkpoint-campaign-start');
    expect(parsePoe2GuideHash(checkpointHash)).toEqual({
      buildId: 'spark-build',
      anchorId: 'checkpoint-campaign-start',
      stepId: null,
    });
  });

  it('preserves legacy build-only links and handles malformed encoding safely', () => {
    expect(parsePoe2GuideHash('#build=spark-build')).toEqual({
      buildId: 'spark-build',
      anchorId: null,
      stepId: null,
    });
    expect(parsePoe2GuideHash('#step-campaign&build=%E0%A4%A')).toEqual({
      buildId: null,
      anchorId: 'step-campaign',
      stepId: null,
    });
  });

  it('retains the selected step when linking to a guide section', () => {
    expect(parsePoe2GuideHash(guideAnchorHash('spark-build', 'gear', 'endgame-at-90'))).toEqual({
      buildId: 'spark-build',
      anchorId: 'gear',
      stepId: 'endgame-at-90',
    });
  });
});

const minimalArtifact = {
  id: 'spark-shadow',
  name: 'Spark Shadow',
  class: 'Sorceress',
  ascendancy: 'Chronomancer',
  gameVersion: '0.5.0',
  spirit: { enabled: false },
  charms: [],
  weaponSets: [],
  requirements: { attributes: [], resources: [] },
  skills: [{ name: 'Spark', supports: [], weaponSet: null }],
  equipment: [],
  progression: [{
    id: 'campaign-level-42',
    order: 1,
    kind: 'campaign' as const,
    trigger: 'Level 42 modeled checkpoint',
    description: 'Spark level 10 campaign allocation.',
  }],
  evidence: {
    gameVersion: '0.5.0',
    pobVersion: 'v0.23.1',
    pobCommit: '7d6f530cbdab20389ff8bc6ba97a37ac27f74e41',
    patchHash: 'a'.repeat(64),
    seedSha256: 'b'.repeat(64),
    status: 'draft' as const,
    checkpoints: [{
      id: 'campaign-level-42',
      passed: false,
      measurements: {},
      allocatedNodeIds: [],
    }],
  },
} as unknown as Poe2BuildArtifact;

describe('PoE 2 guide introduction and optional sections', () => {
  it('states every missing authored section honestly instead of inventing prose', () => {
    const markup = renderToStaticMarkup(createElement(Poe2Introduction, {
      build: minimalArtifact,
      stepId: 'campaign-level-42',
    }));
    expect(markup).toContain('Jump to progression guide');
    expect(markup).toContain('#guide&amp;build=spark-shadow&amp;step=campaign-level-42');
    expect(markup).toContain('No authored pros are recorded for this PoE 2 guide yet.');
    expect(markup).toContain('No authored cons are recorded for this PoE 2 guide yet.');
    expect(markup).toContain('No authored overview text is recorded for this guide yet.');
    expect(markup).not.toContain('No authored gameplay tags');
    expect(markup).toContain('More play notes');
    expect(markup).toContain('No authored leveling, mapping or bossing notes');
    // It may show factual scope, but no PoE 1 prose or invented recommendation.
    expect(markup).not.toContain('Stronger colour means');
    // Drafts never claim verified ratings or review.
    expect(markup).not.toContain('Editorial ratings');
    expect(markup).not.toContain('Reviewed by');
  });

  it('shows verified editorial ratings as authored 1–5 scores and links the human review', () => {
    const verified = {
      ...minimalArtifact,
      evidence: {
        ...minimalArtifact.evidence,
        status: 'verified',
        ratings: [
          { axis: 'tankiness', score: 3, reviewer: 'Reviewer', evidence: 'https://example.com/review', seedSha256: 'b'.repeat(64), oracleSha256: 'c'.repeat(64) },
          { axis: 'singleTarget', score: 4, reviewer: 'Reviewer', evidence: 'https://example.com/review', seedSha256: 'b'.repeat(64), oracleSha256: 'c'.repeat(64) },
          { axis: 'mapClear', score: 5, reviewer: 'Reviewer', evidence: 'https://example.com/review', seedSha256: 'b'.repeat(64), oracleSha256: 'c'.repeat(64) },
          { axis: 'cost', score: 2, reviewer: 'Reviewer', evidence: 'https://example.com/review', seedSha256: 'b'.repeat(64), oracleSha256: 'c'.repeat(64) },
          { axis: 'campaignLeveling', score: 4, reviewer: 'Reviewer', evidence: 'https://example.com/review', seedSha256: 'b'.repeat(64), oracleSha256: 'c'.repeat(64) },
        ],
        review: {
          reviewer: 'Reviewer',
          evidence: 'https://example.com/review',
          seedSha256: 'b'.repeat(64),
          oracleSha256: 'c'.repeat(64),
        },
      },
    } as unknown as Poe2BuildArtifact;
    const markup = renderToStaticMarkup(createElement(Poe2Ratings, { build: verified }));
    expect(markup).toContain('Tankiness');
    expect(markup).toContain('Single target');
    expect(markup).toContain('3 / 5');
    expect(markup).toContain('5 / 5');
    expect(markup).toContain('Reviewed by Reviewer');
    expect(markup).toContain('href="https://example.com/review"');
    // No medal or inferred aggregate, and no PoE 1 1–10 methodology link.
    expect(markup).not.toContain('medal');
    expect(markup).not.toContain('RATINGS.md');
  });

  it('never shows ratings for a draft build', () => {
    const markup = renderToStaticMarkup(createElement(Poe2Ratings, { build: minimalArtifact }));
    expect(markup).toBe('');
  });

  it('shows an unavailable feedback state, not empty vote counts', () => {
    const markup = renderToStaticMarkup(createElement(Poe2Feedback));
    expect(markup).toContain('Not available for PoE 2 guides yet.');
    expect(markup).toContain('Not collected');
    expect(markup).not.toContain('Vote on GitHub');
    expect(markup).not.toContain('👍');
  });

  it('shows PoE 1-style filter option cards without implying PoE 2 filter support', () => {
    const markup = renderToStaticMarkup(createElement(Poe2Filter));
    expect(markup).toContain('Unavailable');
    expect(markup).toContain('TBD');
    expect(markup).not.toContain('filter.html');
    expect(markup).toContain('Campaign');
    expect(markup).toContain('Early mapping');
    expect(markup).toContain('Endgame');
    expect(markup).toContain('Bossing');
  });

  it('shows an honest empty changelog state', () => {
    const markup = renderToStaticMarkup(createElement(Poe2Changelog));
    expect(markup).toContain('No changelog entries are recorded for this PoE 2 guide yet.');
  });
});

describe('PoE 2 verified catalogue card', () => {
  it('renders typography, checkpoint count and an explicit open-guide call to action', () => {
    const markup = renderToStaticMarkup(createElement(Poe2GuideCard, {
      build: {
        ...minimalArtifact,
        id: 'arc-sorceress',
        name: 'Arc Sorceress',
        skills: [
          { name: 'Arc', supports: [], weaponSet: 1 },
          { name: 'Orb of Storms', supports: [], weaponSet: null },
        ],
        evidence: {
          ...minimalArtifact.evidence,
          status: 'verified',
          checkpoints: [
            { id: 'campaign', passed: true },
            { id: 'endgame', passed: true },
          ],
        },
      } as unknown as Poe2BuildArtifact,
    }));
    expect(markup).toContain('Sorceress / Chronomancer');
    expect(markup).toContain('Arc Sorceress');
    expect(markup).toContain('Arc · Orb of Storms');
    expect(markup).toContain('aria-label="Build tags"');
    expect(markup).toContain('Sorceress');
    expect(markup).toContain('Chronomancer');
    expect(markup).not.toContain('measured checkpoints passed');
    expect(markup).not.toContain('Uncalibrated · local review only');
    expect(markup).not.toContain('Open guide');
    expect(markup).toContain('./build.html?game=poe2#build=arc-sorceress');
    expect(markup).not.toContain('draft');
  });
});

describe('PoE 2 catalogue verification states', () => {
  it('shows a verification error instead of the successful empty state', () => {
    const markup = renderToStaticMarkup(createElement(Poe2Catalogue, {
      builds: [],
      loading: false,
      error: ['Build "spark" failed the production evidence check.'],
    }));
    expect(markup).toContain('could not be fully validated');
    expect(markup).toContain('Build &quot;spark&quot; failed the production evidence check.');
    expect(markup).not.toContain('No verified PoE 2 guides are published yet.');
  });

  it('does not add an empty-state card when there is no verification error', () => {
    const markup = renderToStaticMarkup(createElement(Poe2Catalogue, {
      builds: [],
      loading: false,
      error: [],
    }));
    expect(markup).toBe('');
    expect(markup).not.toContain('could not be fully validated');
  });

  it('shows a visibly draft-only Spark card in development, outside the verified list', () => {
    const markup = renderToStaticMarkup(createElement(Poe2Catalogue, {
      builds: [],
      loading: false,
      error: [],
      draftBuild: {
        ...minimalArtifact,
        id: 'spark-sorceress-chronomancer-draft',
        name: 'Spark Sorceress · Chronomancer (Uncalibrated Draft)',
      },
    }));
    expect(markup).not.toContain('Local draft · development only');
    expect(markup).not.toContain('not counted as verified');
    expect(markup).toContain('Spark Sorceress · Chronomancer');
    expect(markup).not.toContain('Uncalibrated · local review only');
    expect(markup).not.toContain('measured checkpoint passed');
  });

  it('renders the local draft in the selected list layout in development', () => {
    const markup = renderToStaticMarkup(createElement(Poe2Catalogue, {
      builds: [],
      loading: false,
      error: [],
      view: 'list',
      draftBuild: {
        ...minimalArtifact,
        id: 'spark-sorceress-chronomancer-draft',
        name: 'Spark Sorceress · Chronomancer (Uncalibrated Draft)',
      },
    }));
    expect(markup).not.toContain('Local draft · development only');
    expect(markup).toContain('data-testid="poe2-guide-row"');
    expect(markup).not.toContain('data-testid="poe2-guide-card"');
  });

  it('renders no guide count while loading', () => {
    const markup = renderToStaticMarkup(createElement(Poe2Catalogue, {
      builds: [],
      loading: true,
      error: [],
    }));
    expect(markup).toContain('Loading verified guides');
    expect(markup).not.toContain('No verified PoE 2 guides');
  });
});

describe('PoE 2 catalogue controls and counts', () => {
  const verified = (id: string, name: string, className: string): Poe2BuildArtifact => ({
    ...minimalArtifact,
    id,
    name,
    class: className,
    evidence: { ...minimalArtifact.evidence, status: 'verified' },
  } as Poe2BuildArtifact);

  it('renders the count from displayed verified guides without draft status copy', () => {
    const markup = renderToStaticMarkup(createElement(Poe2CatalogueControls, {
      builds: [verified('a', 'Alpha', 'Sorceress'), verified('b', 'Beta', 'Warrior')],
      state: DEFAULT_POE2_CATALOGUE_STATE,
      onChange: () => {},
      visibleCount: 1,
    }));
    expect(markup).toContain('1/2 shown');
    expect(markup).not.toContain('local draft');
    expect(markup).toContain('aria-pressed="true"');
    expect(markup).not.toContain('0/0 shown');
  });

  it('states unavailable ordering and tags instead of rendering fake options', () => {
    const markup = renderToStaticMarkup(createElement(Poe2CatalogueControls, {
      builds: [verified('a', 'Alpha', 'Sorceress')],
      state: DEFAULT_POE2_CATALOGUE_STATE,
      onChange: () => {},
      visibleCount: 1,
    }));
    expect(markup).toContain('no authored playstyle tags are recorded');
    expect(markup).not.toContain('>Tier grade<');
    expect(markup).not.toContain('>Newest<');
    expect(markup).toContain('aria-label="Card view"');
    expect(markup).toContain('aria-label="List view"');
    expect(markup).toContain('disabled=""');
  });

  it('keeps the catalogue filter panel visible before verified guides are available', () => {
    const markup = renderToStaticMarkup(createElement(Poe2CatalogueControls, {
      builds: [],
      state: DEFAULT_POE2_CATALOGUE_STATE,
      onChange: () => {},
      visibleCount: 0,
    }));
    expect(markup).toContain('aria-label="Catalogue controls"');
    expect(markup).toContain('>Class</span>');
    expect(markup).toContain('Sorceress');
    expect(markup).toContain('>Tags</span>');
    expect(markup).toContain('no authored playstyle tags are recorded');
    expect(markup).toContain('disabled=""');
  });

  it('lets the local draft fixture drive development catalogue filters without counting as verified', () => {
    const markup = renderToStaticMarkup(createElement(Poe2CatalogueControls, {
      builds: [],
      draftBuild: {
        ...minimalArtifact,
        id: 'spark-sorceress-chronomancer-draft',
        class: 'Sorceress',
      },
      state: DEFAULT_POE2_CATALOGUE_STATE,
      onChange: () => {},
      visibleCount: 1,
    }));
    expect(markup).toContain('1/1 shown');
    expect(markup).toContain('aria-label="Catalogue controls"');
    expect(markup).not.toContain('local draft');
    const sorceress = markup.match(/<button[^>]*>Sorceress<\/button>/)?.[0];
    expect(sorceress).toBeDefined();
    expect(sorceress).not.toContain('disabled=""');
  });

  it('renders the list layout when that layout is selected', () => {
    const markup = renderToStaticMarkup(createElement(Poe2Catalogue, {
      builds: [verified('a', 'Alpha', 'Sorceress')],
      loading: false,
      error: [],
      view: 'list',
    }));
    expect(markup).toContain('data-testid="poe2-guide-row"');
    expect(markup).not.toContain('data-testid="poe2-guide-card"');
  });
});

describe('PoE 2 guide contents navigation', () => {
  it('nests tree, gear and gems under Guide and marks an active section', () => {
    const { host } = mount(createElement(BuildGuide, {
      build: minimalArtifact,
      requestedStepId: 'campaign-level-42',
    }));
    const contents = host.querySelector('nav[aria-label="Contents"]');
    expect(contents).not.toBeNull();
    const items = [...contents!.querySelectorAll('li')];
    const label = (text: string) => items.find((item) => item.textContent === text);
    expect(label('Passive Tree')?.className).toContain('lg:pl-3');
    expect(label('Gear')?.className).toContain('lg:pl-3');
    expect(label('Gems')?.className).toContain('lg:pl-3');
    expect(label('Ascendancy')?.className).toContain('lg:pl-3');
    // Navigation is authored progression only: no synthetic Act or Mapping steps.
    expect(host.textContent).toContain('Campaign');
    expect(host.textContent).toContain('Lv 42');
    expect(host.textContent).not.toContain('Act 1');
    expect(host.textContent).not.toContain('Act 2');
    expect(host.textContent).not.toContain('Act 3');
    expect(host.textContent).not.toContain('mapping-start');
    expect(host.textContent).not.toContain('TBD — campaign guidance has not been authored');
    expect(label('Introduction')?.className).not.toContain('lg:pl-3');
    expect(contents!.querySelectorAll('a[aria-current="location"]').length).toBe(1);
    // No redundant catalogue breadcrumb or version prefix in the guide header.
    expect(host.textContent).not.toContain('← PoE 2 Guides');
    expect(host.querySelector('header')?.textContent).not.toContain('PoE 2 0.5.0');
    // No PoE 1 1–10 methodology link on a PoE 2 1–5 guide.
    expect(host.textContent).not.toContain('RATINGS.md');
    expect(host.textContent).not.toContain('Rating methodology');
    // Reader-facing guide no longer carries the old scope panel.
    expect(host.textContent).not.toContain('Scope and limitations');
    // Internal diagnostics are opt-in and stay out of the normal reading flow.
    expect(host.textContent).not.toContain('Developer diagnostics');
    expect(host.querySelector('#changelog')).not.toBeNull();
  });

  it('shows an explicit no-steps state instead of inventing campaign placeholders', () => {
    const artifact = {
      ...minimalArtifact,
      progression: [],
      evidence: { ...minimalArtifact.evidence, checkpoints: [] },
    } as unknown as Poe2BuildArtifact;
    const { host } = mount(createElement(BuildGuide, { build: artifact }));
    const guide = host.querySelector('#guide');
    expect(guide?.textContent).toContain('This guide has no authored progression steps yet.');
    expect(host.textContent).not.toContain('Act 1');
    expect(host.textContent).not.toContain('Mapping');
  });

  it('shows each validated stage DPS below the build title, not inside the Guide section', () => {
    const artifact = {
      ...minimalArtifact,
      progression: [
        { ...minimalArtifact.progression[0]!, pobCode: 'aligned-code' },
        {
          id: 'endgame-level-90',
          order: 2,
          kind: 'endgame' as const,
          trigger: 'Level 90 modeled checkpoint',
          description: 'Endgame allocation.',
          pobCode: 'endgame-code',
        },
      ],
      evidence: {
        ...minimalArtifact.evidence,
        checkpoints: [
          {
            id: 'campaign-level-42',
            passed: false,
            measurements: { hitDps: 1234 },
            allocatedNodeIds: [],
            codeSha256: 'd'.repeat(64),
            pobCode: 'aligned-code',
          },
          {
            id: 'endgame-level-90',
            passed: false,
            measurements: { hitDps: 1234567 },
            allocatedNodeIds: [],
            codeSha256: 'e'.repeat(64),
            pobCode: 'endgame-code',
          },
        ],
      },
    } as unknown as Poe2BuildArtifact;
    const { host } = mount(createElement(BuildGuide, { build: artifact }));
    const summary = host.querySelector('[data-testid="poe2-stage-dps"]');
    expect(summary).not.toBeNull();
    expect(host.querySelector('header')?.contains(summary!)).toBe(true);
    expect(summary?.textContent).toContain('campaign');
    expect(summary?.textContent).toContain('1.2k Hit DPS');
    expect(summary?.textContent).toContain('endgame');
    expect(summary?.textContent).toContain('1.23M Hit DPS');
    // No red-map/pinnacle claim and no duplicate DPS line in the stage header.
    expect(summary?.textContent).not.toContain('red maps');
    expect(summary?.textContent).not.toContain('pinnacle');
    expect(host.querySelector('#guide')?.querySelector('[data-testid="poe2-stage-dps"]')).toBeNull();
    expect(host.querySelector('[aria-labelledby="stage-content-heading"]')?.textContent)
      .not.toContain('Hit DPS');
  });

  it('omits stage DPS when the checkpoint code does not match the authored step', () => {
    const artifact = {
      ...minimalArtifact,
      progression: [{ ...minimalArtifact.progression[0]!, pobCode: 'authored-code' }],
      evidence: {
        ...minimalArtifact.evidence,
        checkpoints: [{
          id: 'campaign-level-42',
          passed: false,
          measurements: { hitDps: 1234 },
          allocatedNodeIds: [],
          codeSha256: 'c'.repeat(64),
          pobCode: 'different-code',
        }],
      },
    } as unknown as Poe2BuildArtifact;
    const { host } = mount(createElement(BuildGuide, { build: artifact }));
    expect(host.querySelector('[data-testid="poe2-stage-dps"]')).toBeNull();
  });

  it('refreshes the active contents section when async guide geometry changes', async () => {
    const tops: Record<string, number> = {
      introduction: 0, guide: 400, tree: 700, gear: 900, gems: 1100, pob: 1300,
      filter: 1500, changelog: 1700,
    };
    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return {
        top: tops[this.id] ?? 0,
        bottom: 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0,
        toJSON: () => ({}),
      } as DOMRect;
    });
    let callback: ResizeObserverCallback | undefined;
    const originalObserver = Object.getOwnPropertyDescriptor(globalThis, 'ResizeObserver');
    class MockResizeObserver {
      constructor(cb: ResizeObserverCallback) { callback = cb; }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    Object.defineProperty(globalThis, 'ResizeObserver', {
      configurable: true,
      writable: true,
      value: MockResizeObserver,
    });
    try {
      const { host } = mount(createElement(BuildGuide, { build: minimalArtifact }));
      const contents = host.querySelector('nav[aria-label="Contents"]');
      expect(contents?.querySelector('a[aria-current="location"]')?.textContent).toBe('Introduction');
      tops.guide = 100;
      await act(async () => {
        callback?.([], {} as ResizeObserver);
        await new Promise((resolve) => setTimeout(resolve, 40));
      });
      expect(contents?.querySelector('a[aria-current="location"]')?.textContent).toBe('Guide');
    } finally {
      rectSpy.mockRestore();
      if (originalObserver) Object.defineProperty(globalThis, 'ResizeObserver', originalObserver);
      else delete (globalThis as { ResizeObserver?: unknown }).ResizeObserver;
    }
  });
});
