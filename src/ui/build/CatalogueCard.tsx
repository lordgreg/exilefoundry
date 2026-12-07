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
  draft?: boolean;
  testId?: string;
  chipsLabel?: string;
}

function Backdrop({ image }: { image?: string }) {
  if (!image) return null;
  return (
    <>
      <img
        src={image}
        alt=""
        aria-hidden="true"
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
      <Backdrop image={model.image} />
      <div className="relative flex flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.18em] text-zinc-500">{model.classLine}</p>
            <h2 className="mt-1 text-lg font-semibold leading-tight text-white">
              <a href={model.href} className="underline-offset-4 hover:underline">{model.name}</a>
            </h2>
            <p className="mt-0.5 text-[11px] text-zinc-500">{model.subtitle}</p>
          </div>
          {model.badge && <div className="flex shrink-0 items-center gap-2">{model.badge}</div>}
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
      <Backdrop image={model.image} />
      <div className="relative flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        {model.badge && <div className="flex items-center gap-3 sm:w-16 sm:shrink-0">{model.badge}</div>}
        <div className="min-w-0 flex-1">
          <p className="text-[10px] uppercase tracking-[0.18em] text-zinc-500">{model.classLine}</p>
          <h2 className="mt-0.5 text-base font-semibold leading-tight text-white">
            <a href={model.href} className="underline-offset-4 hover:underline">{model.name}</a>
          </h2>
          {model.subtitle && <p className="mt-0.5 text-[11px] text-zinc-500">{model.subtitle}</p>}
          {model.summary && (
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-500">{model.summary}</p>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            {model.chips && <BuildChips chips={model.chips} bare ariaLabel={model.chipsLabel} />}
          </div>
        </div>
      </div>
    </article>
  );
}
