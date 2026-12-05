import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PageHeading } from './PageHeading.tsx';

describe('PageHeading', () => {
  it('renders eyebrow, title and description with the shared page heading style', () => {
    const html = renderToStaticMarkup(
      createElement(PageHeading, {
        eyebrow: 'Path of Exile 1',
        title: 'Builds',
        description: 'Browse verified builds by class, playstyle or tags.',
      }),
    );
    expect(html).toContain('Path of Exile 1');
    expect(html).toContain('Builds');
    expect(html).toContain('Browse verified builds');
    expect(html).toContain('text-4xl');
    expect(html).toContain('sm:text-5xl');
    expect(html).toContain('tracking-tight');
    expect(html).toContain('text-white');
    expect(html).toContain('text-gold-400');
    expect(html).toContain('flex flex-wrap items-center gap-2');
    expect(html).toMatch(/<h1[^>]*>Builds<\/h1>/);
  });

  it('omits optional parts when not provided', () => {
    const html = renderToStaticMarkup(createElement(PageHeading, { title: 'Only title' }));
    expect(html).toContain('Only title');
    expect(html).not.toContain('text-gold-400');
    expect(html).not.toContain('max-w-xl');
  });
});
