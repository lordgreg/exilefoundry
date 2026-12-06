import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { AUDIT_CASES } from '../core/audit/cases.ts';
import {
  AUDIT_PHASES,
  AUDIT_STRICTNESS,
  buildAuditReport,
  type AuditBuild,
  type AuditReport,
  type AuditVariant,
} from '../core/audit/report.ts';
import { STRICTNESS_LABELS_PUBLIC } from '../core/filter/presets.ts';
import { DEFAULT_THEME, type ThemeId } from '../core/filter/themes.ts';
import SiteHeader from './SiteHeader.tsx';
import SiteFooter from './SiteFooter.tsx';
import { PageHeading } from './PageHeading.tsx';
import { AuditCardGrid, AuditOutcomeCard } from './audit/AuditCards.tsx';
import { AuditLoadingPage } from './audit/AuditLoading.tsx';
import { ThemeSelector } from './ThemeSelector.tsx';
const Poe2AuditPage = lazy(() => import('./poe2/Poe2AuditPage.tsx'));

const CASE_BY_ID = new Map(AUDIT_CASES.map((entry) => [entry.id, entry]));

interface Selection {
  build: string;
  phase: string;
  strictness: string;
  caseId: string;
}

function readHash(): Selection | null {
  const raw = window.location.hash.replace(/^#/, '');
  if (!raw) return null;
  const parts = raw.split('|');
  if (parts.length !== 4) return null;
  // Links are written with encodeURIComponent; labels contain ":" and "+".
  const decoded = parts.map((part) => {
    try {
      return decodeURIComponent(part);
    } catch {
      return part;
    }
  });
  const [build, phase, strictness, caseId] = decoded;
  if (!build || !phase || !strictness || !caseId) return null;
  return { build, phase, strictness, caseId };
}

function cellClass(shown: boolean, decidedBy: 'rule' | 'default'): string {
  if (!shown) return 'bg-zinc-800/70 hover:bg-zinc-700';
  if (decidedBy === 'default') return 'bg-sky-950/60 hover:bg-sky-900/70';
  return 'bg-emerald-950/60 hover:bg-emerald-900/70';
}

function cssColor(color: readonly number[] | undefined): string | undefined {
  if (!color || (color.length !== 3 && color.length !== 4)) return undefined;
  const [red, green, blue, alpha = 255] = color;
  return `rgba(${red}, ${green}, ${blue}, ${alpha / 255})`;
}

function Poe1TestsPage() {
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME);
  const [report, setReport] = useState<AuditReport | null>(null);
  const [reporting, setReporting] = useState(true);
  const [selection, setSelection] = useState<Selection | null>(() => readHash());
  const [buildLabel, setBuildLabel] = useState(() => readHash()?.build ?? '');

  // The report builds every preset variant. Defer it past the first paint so
  // the page shows its shell and a loading state instead of a blank screen.
  useEffect(() => {
    let active = true;
    setReporting(true);
    const timer = window.setTimeout(() => {
      const next = buildAuditReport({ theme });
      if (!active) return;
      setReport(next);
      setReporting(false);
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [theme]);

  const detail = useMemo(() => {
    if (!report || !selection) return null;
    const build = report.builds.find((entry) => entry.label === selection.build);
    const variant = build?.variants.find(
      (entry) =>
        entry.phase === selection.phase &&
        entry.strictness === selection.strictness,
    );
    const cell = variant?.cells.find((entry) => entry.caseId === selection.caseId);
    const auditCase = CASE_BY_ID.get(selection.caseId);
    if (!build || !variant || !cell || !auditCase) return null;
    return { build, variant, cell, auditCase };
  }, [report, selection]);

  if (!report) {
    return (
      <AuditLoadingPage
        game="poe1"
        label="Building the Path of Exile 1 behaviour audit…"
      />
    );
  }

  const selectedBuild =
    report.builds.find((build) => build.label === buildLabel) ?? report.builds[0];

  const totalVariants = report.builds.length * AUDIT_PHASES.length * AUDIT_STRICTNESS.length;

  function select(build: AuditBuild, variant: AuditVariant, caseId: string) {
    const next: Selection = {
      build: build.label,
      phase: variant.phase,
      strictness: variant.strictness,
      caseId,
    };
    setSelection(next);
    window.history.replaceState(
      null,
      '',
      `#${[next.build, next.phase, next.strictness, next.caseId]
        .map(encodeURIComponent)
        .join('|')}`,
    );
  }

  return (
    <div className="min-h-dvh" aria-busy={reporting}>
      <SiteHeader active="tests" />
      <div className="mx-auto flex max-w-6xl flex-col px-5 py-8 sm:px-8 sm:py-12">
      <header>
        <PageHeading
          eyebrow="Path of Exile 1"
          title="Behaviour audit"
          description="Every preset the generator ships, run through the real matcher against a catalog of labelled drops. Each cell shows whether the item is visible and, when you open it, the exact rule and emitted line that decided it."
        />
        <p className="mt-2 text-xs text-zinc-500">
          App v{report.version} - presets {report.presetVersion} - league{' '}
          {report.league} - {report.builds.length} builds - {totalVariants} variants
        </p>
      </header>

      <section className="mt-8 rounded-xl border border-ink-700 bg-ink-800/40 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-500 sm:max-w-2xl">
            Audit preset
            <span className="relative block w-full">
              <select
                aria-label="Select audit preset"
                value={selectedBuild?.label ?? ''}
                onChange={(event) => {
                  setBuildLabel(event.target.value);
                  setSelection(null);
                  window.history.replaceState(null, '', window.location.pathname + window.location.search);
                }}
                className="w-full appearance-none rounded-lg border border-ink-700 bg-ink-950 px-3 py-2.5 pr-10 text-sm font-medium normal-case tracking-normal text-zinc-100 shadow-sm outline-none transition focus:border-gold-400 focus:ring-2 focus:ring-gold-400/20"
              >
                {(['family', 'ascendancy'] as const).map((kind) => (
                  <optgroup key={kind} label={kind}>
                    {report.builds
                      .filter((build) => build.kind === kind)
                      .map((build) => (
                        <option key={build.label} value={build.label}>
                          {build.label}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="none"
                className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500"
              >
                <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </label>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-[10px] text-zinc-500 sm:pb-2">
            <span className="flex items-center gap-1">
              <span className="inline-block h-3 w-3 rounded-sm bg-emerald-950/80 ring-1 ring-emerald-700/60" />
              shown by rule
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-3 w-3 rounded-sm bg-sky-950/80 ring-1 ring-sky-700/60" />
              shown by default
            </span>
            <span className="flex items-center gap-1">
              <span className="inline-block h-3 w-3 rounded-sm bg-zinc-700 ring-1 ring-zinc-500/60" />
              hidden
            </span>
          </div>
        </div>
        <div className="mt-5 border-t border-ink-700 pt-4">
          <ThemeSelector theme={theme} onChange={setTheme} id="poe1-audit-theme" />
          {reporting && (
            <p role="status" className="mt-2 flex items-center gap-2 text-[11px] text-zinc-500">
              <span
                aria-hidden="true"
                className="size-3 animate-spin rounded-full border-2 border-ink-600 border-t-gold-300"
              />
              Rebuilding the report for this theme…
            </p>
          )}
        </div>
      </section>

      {detail && (
        <section className="mt-4 rounded-xl border border-gold-400/40 bg-ink-900/70 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-white">
              {detail.auditCase.label}{' '}
              <span className="ml-1 rounded bg-ink-700/70 px-1.5 py-0.5 text-[10px] font-normal text-zinc-300">
                {detail.auditCase.category}
              </span>
            </h2>
            <button
              type="button"
              onClick={() => setSelection(null)}
              className="text-xs text-zinc-500 hover:text-zinc-300"
            >
              close
            </button>
          </div>
          <dl className="mt-3 grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Preset" value={detail.build.label} />
            <Field
              label="Phase / strictness"
              value={`${detail.variant.phase} / ${STRICTNESS_LABELS_PUBLIC[detail.variant.strictness]}`}
            />
            <Field
              label="Outcome"
              value={detail.cell.provenance.shown ? 'shown' : 'hidden'}
            />
            <Field
              label="Decided by"
              value={
                detail.cell.provenance.decidedBy === 'rule'
                  ? `rule ${detail.cell.provenance.ruleId ?? ''} (${detail.cell.provenance.section ?? '?'})`
                  : 'default (no rule matched)'
              }
            />
            <Field
              label="Rule comment"
              value={detail.cell.provenance.comment ?? '-'}
            />
            <Field
              label="Emitted line"
              value={
                detail.cell.provenance.startLine !== undefined
                  ? `${detail.cell.provenance.startLine}${
                      detail.cell.provenance.endLine !== undefined &&
                      detail.cell.provenance.endLine !== detail.cell.provenance.startLine
                        ? `-${detail.cell.provenance.endLine}`
                        : ''
                    }`
                  : '-'
              }
            />
            <Field label="File" value={detail.variant.fileName} />
            <Field
              label="Item"
              value={`${detail.auditCase.item.baseType} - ${detail.auditCase.item.rarity} - ilvl ${detail.auditCase.item.itemLevel}`}
            />
            {detail.auditCase.note && (
              <Field label="Note" value={detail.auditCase.note} />
            )}
          </dl>
        </section>
      )}

      <main className="mt-6 space-y-2">
        {selectedBuild ? (
          <article
            key={selectedBuild.label}
            className="overflow-hidden rounded-xl border border-ink-700 bg-ink-800/30"
          >
            <div className="border-t border-ink-700">
                {selectedBuild.variants.map((variant, index) => (
                  <details
                    key={`${variant.phase}-${variant.strictness}`}
                    open={index === 0}
                    className="group min-w-0 border-b border-ink-700 last:border-b-0"
                  >
                    <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-ink-800/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold-400 open:bg-ink-800/50">
                      <span className="flex min-w-0 items-center gap-2.5 text-xs font-semibold text-zinc-200">
                        <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center rounded border border-ink-600 bg-ink-950/60 text-xs text-gold-300 transition-transform group-open:rotate-90">›</span>
                        <span>{variant.phase} <span className="text-zinc-600">/</span> {STRICTNESS_LABELS_PUBLIC[variant.strictness]}</span>
                      </span>
                      <span className="shrink-0 rounded-full border border-ink-700 bg-ink-950/60 px-2.5 py-1 text-[10px] text-zinc-400">
                        <span className="text-emerald-300">{variant.shown} shown</span>
                        <span className="px-1.5 text-zinc-700">·</span>
                        {variant.hidden} hidden
                      </span>
                    </summary>
                    <AuditCardGrid>
                      {variant.cells.map((cell) => {
                        const auditCase = CASE_BY_ID.get(cell.caseId);
                        if (!auditCase) return null;
                        const isSelected =
                          selection?.build === selectedBuild.label &&
                          selection.phase === variant.phase &&
                          selection.strictness === variant.strictness &&
                          selection.caseId === cell.caseId;
                        const provenance = cell.provenance;
                        return (
                          <AuditOutcomeCard
                            key={cell.caseId}
                            label={auditCase.label}
                            outcome={
                              provenance.shown
                                ? provenance.decidedBy === 'rule'
                                  ? 'shown by rule'
                                  : 'shown by default'
                                : 'hidden'
                            }
                            title={`${auditCase.label} · ${auditCase.category} · ${cell.caseId}`}
                            className={`${cellClass(provenance.shown, provenance.decidedBy)} ring-1 ring-ink-700`}
                            style={{
                              color: cssColor(provenance.style?.textColor),
                              backgroundColor: provenance.shown
                                ? cssColor(provenance.style?.backgroundColor)
                                : 'rgb(63 63 70)',
                              borderColor: cssColor(provenance.style?.borderColor),
                            }}
                            selected={isSelected}
                            onClick={() => select(selectedBuild, variant, cell.caseId)}
                          />
                        );
                      })}
                    </AuditCardGrid>
                  </details>
                ))}
            </div>
          </article>
        ) : (
          <p className="rounded-xl border border-ink-700 bg-ink-800/30 px-4 py-6 text-center text-sm text-zinc-500">
            No audit presets are available.
          </p>
        )}
      </main>

      <p className="mt-10 border-t border-ink-700 pt-4 text-[11px] text-zinc-600">
        Generated from the same rule set the builder downloads; the page never
        calls the network.
      </p>
      </div>
      <SiteFooter />
    </div>
  );
}

export default function TestsPage() {
  const isPoe2 = typeof window !== 'undefined' &&
    new URLSearchParams(window.location.hash.slice(1)).get('game') === 'poe2';
  if (!isPoe2) return <Poe1TestsPage />;
  return (
    <Suspense
      fallback={
        <AuditLoadingPage
          game="poe2"
          label="Loading the Path of Exile 2 behaviour audit…"
        />
      }
    >
      <Poe2AuditPage />
    </Suspense>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] uppercase tracking-wider text-zinc-600">
        {label}
      </dt>
      <dd className="break-words text-zinc-300">{value}</dd>
    </div>
  );
}
