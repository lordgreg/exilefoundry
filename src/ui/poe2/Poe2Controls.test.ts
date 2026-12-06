import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { defaultPoe2State } from './catalogue.ts';
import { testCatalogue } from './catalogueFixture.ts';
import { Poe2Controls } from './Poe2Controls.tsx';

describe('PoE 2 filter controls', () => {
  it('explains phase scope and preserves campaign, maps, and endgame options', () => {
    const markup = renderToStaticMarkup(
      createElement(Poe2Controls, {
        catalogue: testCatalogue,
        state: defaultPoe2State(testCatalogue),
        onChange: () => {},
      }),
    );

    expect(markup).toContain('Campaign');
    expect(markup).toContain('Maps');
    expect(markup).toContain('Endgame');
    expect(markup).toContain('Phase and strictness change visual emphasis only.');
    expect(markup).toContain('Gold and unlisted items remain visible');
    expect(markup).toContain('does not apply Gold thresholds');
  });
});
