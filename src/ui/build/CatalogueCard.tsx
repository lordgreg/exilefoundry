import type { ReactNode } from 'react';
import type { BuildChip } from '../../core/builds/types.ts';
import BuildChips from './BuildChips.tsx';

export interface CatalogueCardModel {
  classLine: string;
  name: string;
  href: string;
  subtitle?: string;
  summary?: string;
  chips?: BuildChip[];
  badge?: ReactNode;
  image?: string;
  /**
   * 480px backdrop variant. Cards paint the art at 22% opacity, so the
   * full-size guide hero (138-250 KB) is pure waste here; see
   * `scripts/assets/build-thumbnails.mjs`.
   */
  thumbnail?: string;
  draft?: boolean;
  /** The guide was not updated for the current league. */
  outdated?: boolean;
  deprecated?: boolean;
  testId?: string;
  chipsLabel?: string;
}

function OutdatedBadge() {
  return (
    <span
      title="This guide was not updated for the current league."
      className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-300"
    >
      Outdated
    </span>
  );
}

function DeprecatedBadge() {
  return (
    <span
      title="Archived guide; no longer recommended in the active catalogue."
      className="inline-block rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-300"
    >
      Deprecated
    </span>
  );
}

function Backdrop({ image, thumbnail }: { image?: string; thumbnail?: string }) {
  if (!image) return null;
  return (
    <>
      <img
        src={thumbnail ?? image}
        alt=""
        aria-hidden="true"
        width={480}
        height={270}
        loading="lazy"
        decoding="async"
        className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-center opacity-[0.22] transition-opacity duration-300 group-hover:opacity-[0.28]"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-ink-950/85 via-ink-950/65 to-ink-950/45" />
    </>
  );
}

export function CatalogueCard({ model }: { model: CatalogueCardModel }) {
  return (
    <article
      className={`group relative flex h-full flex-col overflow-hidden rounded-xl border bg-ink-900/40 p-4 ${
        model.draft ? 'border-amber-500/25' : 'border-ink-700'
      }`}
      data-testid={model.testId}
    >
      <Backdrop image={model.image} thumbnail={model.thumbnail} />
      <div className="relative flex flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.18em] text-zinc-400">{model.classLine}</p>
            <h2 className="mt-1 text-lg font-semibold leading-tight text-white">
              <a href={model.href} className="underline-offset-4 hover:underline">{model.name}</a>
            </h2>
            <p className="mt-0.5 text-[11px] text-zinc-400">{model.subtitle}</p>
            {model.deprecated && <DeprecatedBadge />}
          </div>
          {(model.outdated || model.badge) && (
            <div className="flex shrink-0 items-center gap-2">
              {model.outdated && <OutdatedBadge />}
              {model.badge}
            </div>
          )}
        </div>
        {model.summary && (
          <p className="mt-3 flex-1 text-sm leading-relaxed text-zinc-400">{model.summary}</p>
        )}
        {model.chips && <BuildChips chips={model.chips} ariaLabel={model.chipsLabel} />}
      </div>
    </article>
  );
}

export function CatalogueRow({ model }: { model: CatalogueCardModel }) {
  return (
    <article
      className={`group relative overflow-hidden rounded-lg border bg-ink-900/40 ${
        model.draft ? 'border-amber-500/25' : 'border-ink-700'
      }`}
      data-testid={model.testId}
    >
      <Backdrop image={model.image} thumbnail={model.thumbnail} />
      <div className="relative flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        {(model.outdated || model.badge) && (
          <div className="flex items-center gap-3 sm:w-16 sm:shrink-0">
            {model.badge}
            {model.outdated && <OutdatedBadge />}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[10px] uppercase tracking-[0.18em] text-zinc-400">{model.classLine}</p>
          <h2 className="mt-0.5 text-base font-semibold leading-tight text-white">
            <a href={model.href} className="underline-offset-4 hover:underline">{model.name}</a>
          </h2>
          {model.subtitle && <p className="mt-0.5 text-[11px] text-zinc-400">{model.subtitle}</p>}
          {model.deprecated && <DeprecatedBadge />}
          {model.summary && (
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-400">{model.summary}</p>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            {model.chips && <BuildChips chips={model.chips} bare ariaLabel={model.chipsLabel} />}
          </div>
        </div>
      </div>
    </article>
  );
}
