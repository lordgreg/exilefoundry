import type { CSSProperties, ReactNode } from 'react';
import type { ThemeId } from '../../core/filter/themes.ts';
import SiteHeader from '../SiteHeader.tsx';
import SiteFooter from '../SiteFooter.tsx';
import { PageHeading } from '../PageHeading.tsx';
import { ThemeSelector } from '../ThemeSelector.tsx';
import { AuditCardGrid, AuditOutcomeCard } from './AuditCards.tsx';
import { AuditLoadingPage } from './AuditLoading.tsx';

export interface AuditLegendItem {
  className: string;
  label: string;
}

export interface AuditPresetGroup {
  label: string;
  options: { value: string; label: string }[];
}

export interface AuditCellView {
  id: string;
  label: string;
  outcome: string;
  title: string;
  className: string;
  style?: CSSProperties;
  selected?: boolean;
  onClick: () => void;
}

export interface AuditVariantView {
  id: string;
  label: ReactNode;
  summary: ReactNode;
  cells: AuditCellView[];
}

export interface AuditDetailView {
  title: string;
  badge?: string;
  fields: { label: string; value: string }[];
  link?: { href: string; label: string };
}

/** One game's data, rendered by the single shared behaviour-audit page. */
export interface AuditPageModel {
  game: 'poe1' | 'poe2';
  eyebrow: string;
  description: string;
  /** Version/coverage line below the heading. */
  meta?: string;
  /** Warning line below the heading, e.g. an unverified client claim. */
  notice?: string;
  legend: AuditLegendItem[];
  presetGroups: AuditPresetGroup[];
  presetValue: string;
  /** Short note beside the preset dropdown, e.g. a variant count. */
  presetMeta?: string;
  onPresetChange: (value: string) => void;
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  themeInputId: string;
  reporting: boolean;
  articleHeader?: { title: string; meta: string };
  variants: AuditVariantView[];
  emptyLabel: string;
  detail: AuditDetailView | null;
  onCloseDetail: () => void;
  footnote?: string;
}

export function cssColor(color: readonly number[] | undefined): string | undefined {
  if (!color || (color.length !== 3 && color.length !== 4)) return undefined;
  const [red, green, blue, alpha = 255] = color;
  return `rgba(${red}, ${green}, ${blue}, ${alpha / 255})`;
}

/**
 * The behaviour audit page shared by both games. It owns one shell, heading,
 * preset selector, theme selector, detail panel and outcome grid; each game
 * supplies its data through the model.
 */
export function AuditPage({
  game,
  loadingLabel,
  model,
}: {
  game: 'poe1' | 'poe2';
  loadingLabel: string;
  model: AuditPageModel | null;
}) {
  if (!model) return <AuditLoadingPage game={game} label={loadingLabel} />;

  return (
    <div className="min-h-dvh" aria-busy={model.reporting}>
      <SiteHeader active="tests" game={model.game} />
      <div className="mx-auto flex max-w-6xl flex-col px-5 py-8 sm:px-8 sm:py-12">
        <header>
          <PageHeading
            eyebrow={model.eyebrow}
            title="Behaviour audit"
            description={model.description}
          />
          {model.meta && <p className="mt-2 text-xs text-zinc-400">{model.meta}</p>}
          {model.notice && <p className="mt-2 text-xs text-amber-300">{model.notice}</p>}
        </header>

        <section className="mt-8 rounded-xl border border-ink-700 bg-ink-800/40 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400 sm:max-w-2xl">
              Audit preset
              <span className="relative block w-full">
                <select
                  aria-label="Select audit preset"
                  value={model.presetValue}
                  onChange={(event) => model.onPresetChange(event.target.value)}
                  className="w-full appearance-none rounded-lg border border-ink-700 bg-ink-950 px-3 py-2.5 pr-10 text-sm font-medium normal-case tracking-normal text-zinc-100 shadow-sm outline-none transition focus:border-gold-400 focus:ring-2 focus:ring-gold-400/20"
                >
                  {model.presetGroups.map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.options.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  fill="none"
                  className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400"
                >
                  <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </label>
            {model.presetMeta && (
              <span className="pb-2 text-[10px] text-zinc-400">{model.presetMeta}</span>
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[10px] text-zinc-400">
            {model.legend.map((item) => (
              <span key={item.label} className="flex items-center gap-1">
                <span className={`inline-block size-3 rounded-sm ${item.className}`} />
                {item.label}
              </span>
            ))}
          </div>
          <div className="mt-5 border-t border-ink-700 pt-4">
            <ThemeSelector theme={model.theme} onChange={model.onThemeChange} id={model.themeInputId} />
            {model.reporting && (
              <p role="status" className="mt-2 flex items-center gap-2 text-[11px] text-zinc-400">
                <span
                  aria-hidden="true"
                  className="size-3 animate-spin rounded-full border-2 border-ink-600 border-t-gold-300"
                />
                Rebuilding the report for this theme…
              </p>
            )}
          </div>
        </section>

        {model.detail && (
          <section className="mt-4 rounded-xl border border-gold-400/40 bg-ink-900/70 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">
                {model.detail.title}
                {model.detail.badge && (
                  <span className="ml-1 rounded bg-ink-700/70 px-1.5 py-0.5 text-[10px] font-normal text-zinc-300">
                    {model.detail.badge}
                  </span>
                )}
              </h2>
              <button
                type="button"
                onClick={model.onCloseDetail}
                className="text-xs text-zinc-400 hover:text-zinc-300"
              >
                close
              </button>
            </div>
            <dl className="mt-3 grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2 lg:grid-cols-3">
              {model.detail.fields.map((field) => (
                <AuditField key={field.label} label={field.label} value={field.value} />
              ))}
            </dl>
            {model.detail.link && (
              <a
                href={model.detail.link.href}
                className="mt-3 inline-block text-xs text-gold-300 underline underline-offset-2"
              >
                {model.detail.link.label}
              </a>
            )}
          </section>
        )}

        <main className="mt-6 space-y-2">
          {model.variants.length > 0 ? (
            <article
              key={model.presetValue}
              className="overflow-hidden rounded-xl border border-ink-700 bg-ink-800/30"
            >
              {model.articleHeader && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <span className="text-sm text-zinc-200">{model.articleHeader.title}</span>
                  <span className="text-[10px] text-zinc-400">{model.articleHeader.meta}</span>
                </div>
              )}
              <div className="border-t border-ink-700">
                {model.variants.map((variant, index) => (
                  <details
                    key={variant.id}
                    open={index === 0}
                    className="group min-w-0 border-b border-ink-700 last:border-b-0"
                  >
                    <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-ink-800/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold-400 open:bg-ink-800/50">
                      <span className="flex min-w-0 items-center gap-2.5 text-xs font-semibold text-zinc-200">
                        <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center rounded border border-ink-600 bg-ink-950/60 text-xs text-gold-300 transition-transform group-open:rotate-90">›</span>
                        <span>{variant.label}</span>
                      </span>
                      {variant.summary}
                    </summary>
                    <AuditCardGrid>
                      {variant.cells.map((cell) => (
                        <AuditOutcomeCard
                          key={cell.id}
                          label={cell.label}
                          outcome={cell.outcome}
                          title={cell.title}
                          className={cell.className}
                          selected={cell.selected}
                          style={cell.style}
                          onClick={cell.onClick}
                        />
                      ))}
                    </AuditCardGrid>
                  </details>
                ))}
              </div>
            </article>
          ) : (
            <p className="rounded-xl border border-ink-700 bg-ink-800/30 px-4 py-6 text-center text-sm text-zinc-400">
              {model.emptyLabel}
            </p>
          )}
        </main>

        {model.footnote && (
          <p className="mt-10 border-t border-ink-700 pt-4 text-[11px] text-zinc-400">
            {model.footnote}
          </p>
        )}
      </div>
      <SiteFooter />
    </div>
  );
}

function AuditField({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] uppercase tracking-wider text-zinc-400">{label}</dt>
      <dd className="break-words text-zinc-300">{value}</dd>
    </div>
  );
}
