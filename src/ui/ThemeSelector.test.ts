import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { THEMES } from '../core/filter/themes.ts';
import { ThemeSelector } from './ThemeSelector.tsx';

describe('shared theme selector', () => {
  it('renders only shared theme names and selection state', () => {
    const html = renderToStaticMarkup(
      createElement(ThemeSelector, {
        theme: 'catppuccin',
        onChange: () => undefined,
      }),
    );
    for (const theme of THEMES) expect(html).toContain(theme.label);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(THEMES.length - 1);
    expect(html).not.toContain('palette preview');
    expect(html).not.toContain('background-color:');
    expect(html).not.toContain('palette');
  });
});
