import type { ReactNode } from 'react';

export interface PageHeadingProps {
  /**
   * Kicker shown above the title, e.g. "Path of Exile 1". Rendered in the
   * page's eyebrow style.
   */
  eyebrow?: ReactNode;
  /** Page title rendered in the h1. */
  title: ReactNode;
  /** Description paragraph below the title. */
  description?: ReactNode;
}

/**
 * Consistent page heading used across ExileFoundry subpages.
 *
 * Renders an optional eyebrow kicker, the page title in an h1, and an
 * optional description. Returns a fragment so the owning page supplies its
 * own `<header>` wrapper (avoiding nested sectioning elements).
 *
 * All subpages share one typography (text-4xl, sm:text-5xl), spacing and
 * structure so the Builds, Filter, Docs, Tests, Demo and PoE 2 pages read
 * as a single system. Section headings inside pages keep using h2/h3 so
 * the semantic hierarchy is preserved.
 */
export function PageHeading({
  eyebrow,
  title,
  description,
}: PageHeadingProps) {
  return (
    <>
      {eyebrow && (
        <p className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.28em] text-gold-400">
          {eyebrow}
        </p>
      )}
      <h1 className="mt-2 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
        {title}
      </h1>
      {description && (
        <p className="mt-2 max-w-xl text-sm text-zinc-400">{description}</p>
      )}
    </>
  );
}
