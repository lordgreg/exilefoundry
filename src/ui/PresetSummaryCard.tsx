import type { ReactNode } from 'react';

/**
 * Shared selected-filter summary surface for both game adapters. The body is
 * supplied by the adapter so game-specific counts, exports and warnings remain
 * tied to that game's generated filter.
 */
export default function PresetSummaryCard({
  eyebrow,
  title,
  description,
  backgroundImage,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  backgroundImage?: string;
  children: ReactNode;
}) {
  return (
    <section className="relative isolate overflow-hidden rounded-xl border border-gold-400/25 bg-ink-800/70 p-5">
      {backgroundImage && (
        <>
          <img
            src={backgroundImage}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className="pointer-events-none absolute inset-0 -z-10 h-full w-full select-none object-cover object-center opacity-25"
          />
          <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-ink-950/90 via-ink-950/70 to-ink-950/40" />
        </>
      )}
      <p className="text-[11px] uppercase tracking-[0.2em] text-gold-400">
        {eyebrow}
      </p>
      <h2 className="mt-1 text-2xl font-semibold text-white">{title}</h2>
      <p className="mt-1 text-sm leading-relaxed text-zinc-400">{description}</p>
      {children}
    </section>
  );
}
