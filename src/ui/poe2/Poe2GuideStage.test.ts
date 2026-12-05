// @vitest-environment happy-dom
import { inflateSync } from 'node:zlib';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('./Poe2TreeThumbnail.tsx', () => {
  const MockTreeThumbnail = ({ nodes, previousNodes, label, weaponSetAssignments }: {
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
  );
  return {
    default: MockTreeThumbnail,
    Poe2TreeThumbnail: MockTreeThumbnail,
    Poe2AscendancyPanel: () => createElement('div', null, 'Ascendancy fixture'),
  };
});

import {
  Poe2StagePanel,
  Poe2TreeComparison,
  Poe2PobCodeDiagnostics,
} from './Poe2GuideStage.tsx';
import draftReport from '../../poe2/builds/verification/spark-sorceress-chronomancer-draft.json';
import type { Poe2CheckpointEvidence } from '../../poe2/builds/catalogue.ts';

const mounted: Array<{ host: HTMLDivElement; root: Root }> = [];
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

afterEach(() => {
  for (const { host, root } of mounted.splice(0)) {
    act(() => root.unmount());
    host.remove();
  }
  document.body.replaceChildren();
});

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  act(() => root.render(element));
  mounted.push({ host, root });
  return { host, root };
}

const steps = [
  {
    id: 'campaign-level-42',
    trigger: 'Level 42 modeled checkpoint',
    description: 'Spark level 10 campaign allocation.',
    notes: 'Raw campaign metrics and node IDs belong in diagnostics.',
  },
  { id: 'endgame-level-90', trigger: 'Level 90 modeled checkpoint', description: 'Spark level 20 endgame allocation.' },
];

const campaignCode = draftReport.checkpoints[0].pobCode;
const endgameCode = draftReport.checkpoints[1].pobCode;

const checkpoints: Poe2CheckpointEvidence[] = [
  {
    id: 'campaign-level-42',
    measurements: {
      hitDps: 112.66,
      life: 1107,
      intelligence: 95,
      strength: 7,
      dexterity: 7,
      ehp: 2786.026,
      fireResist: 75,
      coldResist: 75,
      lightningResist: 75,
    },
    allocatedNodeIds: [1579, 1755],
    weaponSetAssignments: [{ weaponSet: 1 as const, nodeIds: [] as number[] }, { weaponSet: 2 as const, nodeIds: [] as number[] }],
    codeSha256: '280bea671140141e7702285cfe78cf899207209a40740ff04aaddc99cdd24745',
    inputSha256: '4713db66b359cf5fc4a6e096b0e917283bbcdea3f86bac4cfb151778a0952d15',
    pobCode: campaignCode,
  },
  {
    id: 'endgame-level-90',
    measurements: { hitDps: 1081.29, life: 2027, intelligence: 172 },
    allocatedNodeIds: [144, 1579],
    weaponSetAssignments: [{ weaponSet: 1 as const, nodeIds: [] as number[] }, { weaponSet: 2 as const, nodeIds: [] as number[] }],
    codeSha256: '92d0c0d6d375d58253eab676185a1f3607d598f7052041db95a2ebd3fd0e3848',
    inputSha256: 'ad5c50988305cd02e2d9a93a76928230cc38f7599a49a9ec0f69daf20081cfad',
    pobCode: endgameCode,
  },
];

async function flushPromises() {
  return new Promise((resolve) => setTimeout(resolve, 50));
}

describe('PoE 2 stage panel', () => {
  it('decodes the selected checkpoint and renders character, skills, equipment and measurements', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: campaignCode },
      progression: steps,
      checkpoint: checkpoints[0],
      requirements: {
        attributes: [{
          attribute: 'intelligence',
          amount: 65,
          appliesTo: 'spark  level: 10 (campaign checkpoint)',
        }, {
          attribute: 'intelligence',
          amount: 157,
          appliesTo: 'Spark level 20 at endgame level 90',
        }, {
          attribute: 'intelligence',
          amount: 66,
          appliesTo: 'Spark level 9 at campaign level 42',
        }, {
          attribute: 'strength',
          amount: 33,
          appliesTo: 'leveling milestone requirement',
        }],
        resources: [],
      },
      inflate: (bytes) => inflateSync(bytes),
    }));
    await act(async () => {
      await flushPromises();
    });
    const text = host.textContent ?? '';
    expect(text).toContain('This step');
    expect(text).toContain('Gear at level 42');
    expect(text).toContain('Gems at level 42');
    expect(text).toContain('Spark');
    expect(text).toContain('Rapid Casting I');
    expect(text).toContain('Controlled Destruction');
    expect(text).toContain('Main skill · L10');
    expect(text).toContain('Support · L1');
    expect(text).toContain('Siphoning Wand');
    expect(text).toContain("Hexer's Robe");
    expect(text).toContain('+1 to Level of all Spell Skills');
    expect(text).toContain('+80 to maximum Life');
    expect(text).toContain('Measurements');
    expect(host.querySelector<HTMLDetailsElement>('#measurements')?.open).toBe(false);
    expect(text).toContain('112.66');
    expect(text).toContain('1107');
    expect(text).toContain('95');
    expect(text).toContain('65 required · 95 measured');
    expect(text).not.toContain('157 required');
    expect(text).toContain('2 authored requirements do not match this checkpoint');
    expect(host.querySelector('[data-tree-label="campaign-level-42 passive tree"]')).not.toBeNull();
    // Internal checkpoint notes and hashes stay out of the reader flow.
    expect(text).not.toContain('Checkpoint notes');
    expect(text).not.toContain('Raw campaign metrics and node IDs');
    expect(text).toContain('Copy PoB2 code');
    expect(text).not.toContain('Checkpoint provenance');
    const measured = host.querySelector('[data-testid="poe2-measured-values"]');
    expect(measured?.getAttribute('data-gate-state')).toBeNull();
    expect(text).toContain('not a required target');
    // Known attributes are not discarded from the measured table.
    expect(measured?.querySelector('[data-metric="intelligence"]')?.textContent).toContain('95');
    expect(measured?.querySelector('[data-metric="ehp"]')?.textContent).toContain('2786');
    expect(measured?.querySelector('[data-metric="fireResist"]')?.textContent).toContain('75%');
    expect(measured?.querySelector('[data-metric="life"]')?.textContent).toContain('Maximum life');
  });

  it('renders only measurements from the selected checkpoint', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: campaignCode },
      progression: steps,
      checkpoint: {
        ...checkpoints[0],
      },
      inflate: (bytes) => inflateSync(bytes),
    }));
    await act(async () => {
      await flushPromises();
    });
    const text = host.textContent ?? '';
    expect(text).toContain('Maximum life');
    expect(text).toContain('Hit DPS');
    const measured = host.querySelector('[data-testid="poe2-measured-values"]');
    expect(measured?.getAttribute('data-gate-state')).toBeNull();
    expect(measured?.querySelector('[data-metric="life"]')?.textContent).toContain('1107');
    expect(measured?.querySelector('[data-metric="hitDps"]')?.textContent).toContain('112.66');
    expect(text).not.toContain('>=');
    const section = host.querySelector('#measurements');
    expect(section?.tagName).toBe('DETAILS');
    expect(section?.hasAttribute('open')).toBe(false);
    expect(section?.querySelector('summary')?.textContent).toContain('Measurements');
  });

  it('keeps DPS out of the stage header and shows it only in the measured table', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: campaignCode },
      checkpoint: checkpoints[0],
      inflate: (bytes) => inflateSync(bytes),
    }));
    await act(async () => {
      await flushPromises();
    });
    const stageHeading = host.querySelector('#stage-content-heading');
    expect(stageHeading?.parentElement?.textContent).not.toContain('Hit DPS');
    const measured = host.querySelector('[data-testid="poe2-measured-values"]');
    expect(measured?.querySelector('[data-metric="hitDps"]')?.textContent).toContain('112.66');
  });

  it('renders unknown numeric measurements with a neutral label instead of dropping them', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: campaignCode },
      checkpoint: {
        ...checkpoints[0],
        measurements: {
          ...checkpoints[0]!.measurements,
          customMetric: 12.345,
          spirit: 100,
        },
      },
      inflate: (bytes) => inflateSync(bytes),
    }));
    await act(async () => {
      await flushPromises();
    });
    const measured = host.querySelector('[data-testid="poe2-measured-values"]');
    expect(measured?.querySelector('[data-metric="spirit"]')?.textContent).toContain('Spirit');
    expect(measured?.querySelector('[data-metric="spirit"]')?.textContent).toContain('100');
    expect(measured?.querySelector('[data-metric="customMetric"]')?.textContent).toContain('Custom Metric');
    expect(measured?.querySelector('[data-metric="customMetric"]')?.textContent).toContain('12.35');
  });

  it('renders matched requirement notes in the attributes block', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: campaignCode },
      progression: steps,
      checkpoint: checkpoints[0],
      requirements: {
        attributes: [{
          attribute: 'intelligence',
          amount: 65,
          appliesTo: 'Spark level 10 at campaign level 42',
          notes: 'Pinned PoB2 gem requirement; measured character Intelligence is 95.',
        }],
        resources: [],
      },
      inflate: (bytes) => inflateSync(bytes),
    }));
    await act(async () => {
      await flushPromises();
    });
    expect(host.textContent).toContain('Pinned PoB2 gem requirement');
  });

  it('groups each main gem with only its own decoded supports and exposes a tooltip trigger', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: campaignCode },
      checkpoint: checkpoints[0],
      inflate: (bytes) => inflateSync(bytes),
    }));
    await act(async () => {
      await flushPromises();
    });
    const groups = host.querySelectorAll('[data-gem-group]');
    expect(groups).toHaveLength(1);
    const group = groups[0]!;
    expect(group.textContent).toContain('Spark');
    expect(group.textContent).toContain('Rapid Casting I');
    expect(group.textContent).toContain('Controlled Destruction');
    expect(group.textContent).not.toContain('Inevitable Agony');
    // Tooltip triggers are focusable and described for keyboard readers.
    const described = [...group.querySelectorAll('[aria-describedby]')];
    expect(described.length).toBeGreaterThanOrEqual(3);
    expect(described.every((entry) => entry.getAttribute('tabindex') === '0')).toBe(true);
    expect(host.textContent).toContain('Colour follows the pinned gem attribute metadata');
  });

  it('keeps the exact matching code in the Path of Building section without exposing diagnostics', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: campaignCode },
      checkpoint: checkpoints[0],
      inflate: (bytes) => inflateSync(bytes),
    }));
    await act(async () => {
      await flushPromises();
    });
    const text = host.textContent ?? '';
    expect(text).toContain('Copy PoB2 code');
    expect(text).not.toContain('Checkpoint provenance');
    expect(text).not.toContain('PoB2 code SHA-256');
    expect(text).not.toContain('Checkpoint notes');
    expect(text).not.toContain('Developer diagnostics');
    // No external paste exists for the draft, so no link may be fabricated.
    expect(text).toContain('not published yet');
    expect(text).not.toContain('pobb.in');
    expect(host.querySelector('#pob a[href]')).toBeNull();
  });

  it('keeps the matching code available on decode failure while withholding evidence hashes', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: 'invalid-code!!!' },
      checkpoint: { ...checkpoints[0], pobCode: 'invalid-code!!!' },
      inflate: (bytes) => inflateSync(bytes),
    }));
    await act(async () => {
      await flushPromises();
    });
    const text = host.textContent ?? '';
    expect(text).toContain('Could not validate');
    expect(text).toContain('Copy PoB2 code');
    expect(text).not.toContain('Checkpoint provenance');
    expect(text).not.toContain('280bea671140141e7702285cfe78cf899207209a40740ff04aaddc99cdd24745');
    expect(text).not.toContain('Siphoning Wand');
  });

  it('does not offer the authored code when the checkpoint report is missing', () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: campaignCode },
      checkpoint: undefined,
    }));
    const text = host.textContent ?? '';
    expect(text).toContain('The matching checkpoint report is missing.');
    expect(text).toContain('cannot be confirmed as the measured code');
    expect(text).not.toContain('Copy PoB2 code');
    expect(host.querySelector('textarea[aria-label="PoB2 build code"]')).toBeNull();
    expect(host.querySelector('[data-testid="poe2-measured-values"]')).toBeNull();
  });

  it('does not offer the authored code when the checkpoint report code differs', () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: campaignCode },
      checkpoint: { ...checkpoints[0], pobCode: endgameCode },
    }));
    const text = host.textContent ?? '';
    expect(text).toContain('different PoB2 codes');
    expect(text).toContain('not offered for import');
    expect(text).not.toContain('Copy PoB2 code');
    expect(host.querySelector('textarea[aria-label="PoB2 build code"]')).toBeNull();
    expect(host.querySelector('[data-testid="poe2-measured-values"]')).toBeNull();
  });

  it('does not match an authored requirement to a disabled gem', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: campaignCode },
      progression: steps,
      checkpoint: checkpoints[0],
      requirements: {
        attributes: [{
          attribute: 'intelligence',
          amount: 65,
          appliesTo: 'Spark level 10',
        }],
        resources: [],
      },
      inflate: (bytes) => {
        const xml = inflateSync(bytes).toString('utf8');
        const disabledSpark = xml.replace(
          /(<Gem\b[^>]*nameSpec="Spark"[^>]*\benabled=")true"/,
          '$1false"',
        );
        return Buffer.from(disabledSpark, 'utf8');
      },
    }));
    await act(async () => {
      await flushPromises();
    });

    const text = host.textContent ?? '';
    expect(text).toContain('1 authored requirement does not match this checkpoint');
    expect(text).not.toContain('65 required');
  });

  it('does not resolve a level-only requirement when multiple stages share that level', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: campaignCode },
      progression: [
        steps[0],
        { id: 'alternate-level-42', trigger: 'Level 42 alternate checkpoint' },
      ],
      checkpoint: checkpoints[0],
      requirements: {
        attributes: [{
          attribute: 'intelligence',
          amount: 65,
          appliesTo: 'Spark level 10 at level 42',
        }],
        resources: [],
      },
      inflate: (bytes) => inflateSync(bytes),
    }));
    await act(async () => {
      await flushPromises();
    });

    const text = host.textContent ?? '';
    expect(text).toContain('1 authored requirement does not match this checkpoint');
    expect(text).not.toContain('65 required');
  });

  it('renders endgame level and equipment from its own code when a different stage is selected', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[1], pobCode: endgameCode },
      checkpoint: checkpoints[1],
      inflate: (bytes) => inflateSync(bytes),
    }));
    await act(async () => {
      await flushPromises();
    });
    const text = host.textContent ?? '';
    expect(text).toContain('Gear at level 90');
    expect(text).toContain('Gems at level 90');
    expect(text).toContain('Frigid Wand');
    expect(text).toContain('Silk Robe');
    expect(text).toContain('+3 to Level of all Spell Skills');
    expect(text).toContain('1.1k');
  });

  it('can compare other checkpoints and fall back from a missing gear section', () => {
    const scroll = vi.spyOn(HTMLElement.prototype, 'scrollIntoView');
    try {
      const { host } = mount(createElement(Poe2StagePanel, {
        step: { ...steps[0], id: 'unmeasured' },
        checkpoint: undefined,
        anchorId: 'gear',
        comparing: true,
        onToggleComparison: () => {},
        comparison: {
          checkpoints,
          firstId: checkpoints[0].id,
          secondId: checkpoints[1].id,
          onChange: () => {},
        },
      }));

      expect(host.querySelector('#gear')).toBeNull();
      expect(scroll.mock.contexts).toContain(host.querySelector('#step-unmeasured'));
      expect(host.querySelectorAll('[data-tree-label]')).toHaveLength(1);
      expect(host.querySelector('[data-tree-label]')?.getAttribute('data-tree-label'))
        .toBe('campaign-level-42 to endgame-level-90 passive tree comparison');
    } finally {
      scroll.mockRestore();
    }
  });

  it('fails closed when the PoB2 code cannot be decoded', async () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: 'invalid-code!!!' },
      checkpoint: { ...checkpoints[0], pobCode: 'invalid-code!!!' },
      inflate: (bytes) => inflateSync(bytes),
    }));
    await act(async () => {
      await flushPromises();
    });
    const text = host.textContent ?? '';
    expect(text).toContain('Could not validate');
    expect(text).not.toContain('Sorceress');
    expect(text).not.toContain('Siphoning Wand');
    expect(text).not.toContain("Hexer's Robe");
  });

  it('shows no code-derived content when a checkpoint has no PoB2 code', () => {
    const markup = renderToStaticMarkup(createElement(Poe2StagePanel, {
      step: { ...steps[0], pobCode: undefined },
      checkpoint: checkpoints[0],
    }));
    expect(markup).toContain('No matching PoB2 build code is attached to this stage');
    expect(markup).not.toContain('Sorceress');
    expect(markup).not.toContain('Siphoning Wand');
    expect(markup).not.toContain("Hexer's Robe");
  });
});

describe('PoE 2 tree comparison', () => {
  it('renders First tree stage and Second tree stage selectors and the compared tree', () => {
    const markup = renderToStaticMarkup(createElement(Poe2TreeComparison, {
      checkpoints,
      firstId: 'campaign-level-42',
      secondId: 'endgame-level-90',
      onChange: () => {},
    }));
    expect(markup).toContain('First tree stage');
    expect(markup).toContain('Second tree stage');
    expect(markup).toContain('value="campaign-level-42" selected');
    expect(markup).toContain('value="endgame-level-90" selected');
    expect(markup).toContain('data-tree-previous="1579,1755"');
    expect(markup).toContain('data-tree-label="campaign-level-42 to endgame-level-90 passive tree comparison"');
    expect(markup).toContain('Allocated nodes: 144, 1579');
  });

  it('omits checkpoints without allocation IDs from the comparison', () => {
    const markup = renderToStaticMarkup(createElement(Poe2TreeComparison, {
      checkpoints: [
        { ...checkpoints[0], allocatedNodeIds: undefined },
        { ...checkpoints[1], allocatedNodeIds: undefined },
      ],
      firstId: 'campaign-level-42',
      secondId: 'endgame-level-90',
      onChange: () => {},
    }));
    expect(markup).toContain('A comparison needs at least two measured checkpoints with recorded allocation IDs.');
    expect(markup).not.toContain('First tree stage');
  });
});

describe('PoE 2 checkpoint diagnostics', () => {
  it('keeps notes, hashes and raw IDs in a quiet expandable diagnostics section', () => {
    const markup = renderToStaticMarkup(createElement(Poe2PobCodeDiagnostics, {
      step: { id: 'campaign-level-42', pobCode: campaignCode, notes: 'Raw campaign metrics and node IDs belong in diagnostics.' },
      checkpoint: checkpoints[0],
    }));
    expect(markup).toContain('Developer diagnostics');
    expect(markup).toContain('Checkpoint provenance');
    expect(markup).toContain('Raw campaign metrics and node IDs belong in diagnostics.');
    expect(markup).toContain('PoB2 code SHA-256');
    expect(markup).toContain('Measurement input SHA-256');
    expect(markup).toContain('280bea671140141e7702285cfe78cf899207209a40740ff04aaddc99cdd24745');
    expect(markup).toContain('Allocated node IDs');
    expect(markup).toContain('1579, 1755');
    expect(markup).toContain('PoB2 build code');
  });

  it('shows explicit TBD goals and attributes for an unmeasured outline step', () => {
    const { host } = mount(createElement(Poe2StagePanel, {
      step: {
        id: 'outline-campaign',
        trigger: 'Campaign outline',
        description: 'TBD — no campaign checkpoint has been authored.',
        placeholder: true,
      },
      checkpoint: undefined,
    }));
    const text = host.textContent ?? '';
    expect(text).toContain('TBD — no campaign checkpoint has been authored.');
    expect(text).toContain('Attributes to look for');
    expect(text).toContain('TBD — no verified attribute requirements');
    expect(text).toContain('Placeholder step');
    expect(text).not.toContain('gate failure');
  });

  it('renders nothing when there are no diagnostics', () => {
    const markup = renderToStaticMarkup(createElement(Poe2PobCodeDiagnostics, {
      step: { id: 'campaign-level-42', pobCode: undefined },
      checkpoint: { id: 'campaign-level-42' },
    }));
    expect(markup).not.toContain('Developer diagnostics');
  });
});
