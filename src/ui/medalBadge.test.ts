import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import MedalBadge from './MedalBadge.tsx';

describe('MedalBadge', () => {
  it('explains the endgame scope without exposing evidence or campaign details', () => {
    const html = renderToStaticMarkup(createElement(MedalBadge, { medal: 'S', small: true }));
    expect(html).toContain('endgame medal S');
    expect(html).toContain('Campaign leveling does not affect it.');
    expect(html).not.toContain('provisional');
    expect(html).not.toContain('UNMEASURED');
    expect(html).not.toContain('claim');
  });
});
