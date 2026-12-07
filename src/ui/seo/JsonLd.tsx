import type { SchemaNode } from '../../core/seo.ts';

/**
 * JSON-LD block for the page's structured data.
 *
 * Page-level nodes (a guide's Article, a catalogue's ItemList) depend on data
 * the client resolves, so they are rendered with the page. `<` is escaped so a
 * summary can never close the script element.
 */
export function JsonLd({ data }: { data: SchemaNode }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, '\\u003c'),
      }}
    />
  );
}
