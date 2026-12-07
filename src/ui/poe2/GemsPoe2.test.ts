// @vitest-environment happy-dom
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import grimPillars from '../../builds-poe2/grim-pillars-spell-totem-oracle.json';
import GemsPoe2 from './GemsPoe2.tsx';

interface GuideStep {
  gems?: { slot: string; gems: (string | { name: string })[] }[];
}

const steps = grimPillars.steps as unknown as {
  leveling: { sub: GuideStep[] };
};
const groups = steps.leveling.sub[0]?.gems ?? [];

function render(): string {
  return renderToStaticMarkup(createElement(GemsPoe2, { groups, level: 1 }));
}

beforeEach(() => {
  window.localStorage.clear();
});

describe('PoE 2 gem panel', () => {
  it('renders the socket board by default', () => {
    const html = render();
    expect(html).toContain('Gems at this step');
    expect(html).toContain('Table view');
    expect(html).toContain('Contagion');
    expect(html).toContain('Unleash');
    expect(html).toContain('1/5 sockets');
    expect(html).toContain('Linked gems');
    expect(html).toContain('data-gem-colour="blue"');
  });

  it('renders the compact table from the stored preference', () => {
    window.localStorage.setItem('exilefoundry.ui.poe2-gems-view', 'table');
    const html = render();
    expect(html).toContain('Board view');
    expect(html).toContain('Gems, main first');
    expect(html).toContain('Slots');
    expect(html).toContain('Contagion');
    expect(html).not.toContain('Linked gems');
  });

  it('keeps role-specific colours and labels in the board', () => {
    const html = render();
    expect(html).toContain('Main skill');
    expect(html).toContain('Support gem');
    expect(html).toContain('Strength / Intelligence');
  });
});
