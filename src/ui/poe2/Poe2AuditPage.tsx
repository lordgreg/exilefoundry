import { useEffect, useState } from 'react';
import type { Poe2CandidateState } from './candidateState.ts';
import { encodePoe2CandidateHash } from './candidateState.ts';
import {
  POE2_LOCAL_BUILDS,
  POE2_LOCAL_CATALOGUE,
  compileLocalPoe2Filter,
} from './localCandidate.ts';
import { parsePoe2ClipboardText } from '../../core/demo/poe2/parse-clipboard.ts';
import { POE2_SIMULATOR_SAMPLES } from '../../core/demo/poe2/simulator-samples.ts';
import type { Poe2Rule } from '../../core/filter/poe2/types.ts';
import type { ThemeId } from '../../core/filter/themes.ts';
import { DEFAULT_THEME } from '../../core/filter/themes.ts';
import SiteHeader from '../SiteHeader.tsx';
import SiteFooter from '../SiteFooter.tsx';
import { PageHeading } from '../PageHeading.tsx';
import { ThemeSelector } from '../ThemeSelector.tsx';
import type { StyleFields } from '../filter-simulator/poe2/Poe2ClipboardView.tsx';
import { AuditCardGrid, AuditOutcomeCard } from '../audit/AuditCards.tsx';
import { AuditLoadingPage } from '../audit/AuditLoading.tsx';

type AuditKind = 'from-scratch' | 'family' | 'ascendancy' | 'build';
type AuditItem = {
  id: string;
  label: string;
  item: { className?: string; baseType?: string; waystoneTier?: number };
};
type AuditCell = {
  item: AuditItem;
  status: 'matched' | 'no-match' | 'incomplete' | 'compile-error';
  action?: 'Show' | 'Hide';
  index?: number;
  reason: string;
  rule?: Poe2Rule;
  style?: StyleFields;
};
type AuditRow = {
  id: string;
  presetId: string;
  presetLabel: string;
  kind: AuditKind;
  label: string;
  state: Poe2CandidateState;
  cells: AuditCell[];
};

const ITEMS: AuditItem[] = POE2_SIMULATOR_SAMPLES.flatMap((text, index) =>
  parsePoe2ClipboardText(text).flatMap(({ item, usable }) =>
    usable
      ? [{
          id: `item-${index}`,
          label: [item.baseType ?? item.className, item.rarity, item.waystoneTier ? `Tier ${item.waystoneTier}` : null].filter(Boolean).join(' · '),
          item: {
            ...(item.className ? { className: item.className } : {}),
            ...(item.baseType ? { baseType: item.baseType } : {}),
            ...(item.waystoneTier !== undefined ? { waystoneTier: item.waystoneTier } : {}),
          },
        }]
      : [],
  ),
);

function cssColor(color: readonly [number, number, number, number] | undefined) {
  return color
    ? `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${color[3] / 255})`
    : undefined;
}

function stateOptions(): { kind: AuditKind; label: string; base: Omit<Poe2CandidateState, 'phase' | 'strictness'> }[] {
  if (!POE2_LOCAL_CATALOGUE) return [];
  return [
    { kind: 'from-scratch', label: 'From Scratch', base: { mode: 'from-scratch' } },
    ...POE2_LOCAL_CATALOGUE.families.map((family) => ({
      kind: 'family' as const,
      label: family.name,
      base: { mode: 'family' as const, familyId: family.id },
    })),
    ...POE2_LOCAL_CATALOGUE.ascendancies.map((ascendancy) => ({
      kind: 'ascendancy' as const,
      label: ascendancy.name,
      base: { mode: 'ascendancy' as const, ascendancyId: ascendancy.id, familyId: ascendancy.defaultFamilyId },
    })),
    ...POE2_LOCAL_BUILDS.map((build) => ({
      kind: 'build' as const,
      label: build.name,
      base: { mode: 'build' as const, buildId: build.id },
    })),
  ];
}

function presetId(base: Omit<Poe2CandidateState, 'phase' | 'strictness'>) {
  const selector =
    'ascendancyId' in base
      ? base.ascendancyId
      : 'familyId' in base
        ? base.familyId
        : 'buildId' in base
          ? base.buildId
          : 'scratch';
  return `${base.mode}:${selector}`;
}

function outcomeClass(cell: AuditCell) {
  if (cell.status === 'incomplete' || cell.status === 'compile-error') {
    return 'bg-amber-950/60 hover:bg-amber-900/70';
  }
  if (cell.status === 'no-match') return 'bg-slate-950/70 hover:bg-slate-900';
  return cell.action === 'Show'
    ? 'bg-emerald-950/60 hover:bg-emerald-900/70'
    : 'bg-rose-950/70 hover:bg-rose-900';
}

function buildRows(
  theme: ThemeId,
  preset: ReturnType<typeof stateOptions>[number],
): AuditRow[] {
  const catalogue = POE2_LOCAL_CATALOGUE;
  if (!catalogue) return [];
  const phases = catalogue.phases;
  const strictness = catalogue.strictness;
  const { kind: rowKind, label, base } = preset;
  return phases.flatMap((phase) =>
    strictness.map((level) => {
      const state = { ...base, phase: phase.id, strictness: level.id, theme } as Poe2CandidateState;
      const compiled = compileLocalPoe2Filter({ state, rules: [] });
      const cells = ITEMS.map((item): AuditCell => {
        if (!compiled.ok || !compiled.evaluate) {
          return {
            item,
            status: 'compile-error',
            reason: compiled.ok ? 'No offline evaluator was returned.' : compiled.diagnostics[0]?.message ?? 'Compilation failed.',
          };
        }
        const result = compiled.evaluate(item.item);
        return {
          item,
          status: result.status,
          ...(result.status === 'matched'
            ? {
                action: result.action,
                index: result.index,
                rule: compiled.rules?.[result.index],
                style: result.style,
              }
            : {}),
          reason: result.status === 'incomplete'
            ? result.missing.join('; ')
            : result.status === 'matched'
              ? `Matched rule ${result.index + 1} with action ${result.action}.`
              : result.reason,
        };
      });
      return {
        id: `${presetId(base)}:${phase.id}:${level.id}`,
        presetId: presetId(base),
        presetLabel: label,
        kind: rowKind,
        label: `${phase.name} / ${level.name}`,
        state,
        cells,
      };
    }),
  );
}

export default function Poe2AuditPage() {
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME);
  const [selection, setSelection] = useState<{ rowId: string; itemId: string } | null>(null);
  const [selectedPresetId, setSelectedPresetId] = useState('');
  const presets = stateOptions();
  const activePresetId = selectedPresetId || (presets[0] ? presetId(presets[0].base) : '');
  const activePreset = presets.find((preset) => presetId(preset.base) === activePresetId);
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  const [reporting, setReporting] = useState(true);

  // Compiling every sample for one preset is still expensive; defer it so the
  // shell paints and a loading state replaces the blank screen. Only the
  // selected preset is evaluated, so changing the dropdown stays fast.
  useEffect(() => {
    let active = true;
    setReporting(true);
    const timer = window.setTimeout(() => {
      const next = activePreset ? buildRows(theme, activePreset) : [];
      if (!active) return;
      setRows(next);
      setReporting(false);
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [theme, activePresetId]);

  if (!POE2_LOCAL_CATALOGUE) {
    return <main className="mx-auto max-w-3xl px-6 py-12 text-sm text-red-300">The local PoE 2 audit catalogue is unavailable.</main>;
  }

  if (!rows) {
    return (
      <AuditLoadingPage
        game="poe2"
        label="Running the Path of Exile 2 behaviour audit…"
      />
    );
  }

  const selectedPresetRows = rows.filter(({ presetId: id }) =>
    id === (selectedPresetId || rows[0]?.presetId),
  );
  const selectedPreset = selectedPresetRows[0];
  const selected = selection
    ? rows.find(({ id }) => id === selection.rowId)?.cells.find(({ item }) => item.id === selection.itemId)
    : undefined;
  const selectedRow = selection ? rows.find(({ id }) => id === selection.rowId) : undefined;
  const clientVerified = false;

  return (
    <div className="min-h-dvh" aria-busy={reporting}>
      <SiteHeader active="tests" game="poe2" />
      <div className="mx-auto flex max-w-6xl flex-col px-5 py-8 sm:px-8 sm:py-12">
        <header>
          <PageHeading
            eyebrow="Path of Exile 2 · local candidate"
            title="Behaviour audit"
            description="Runs the same offline candidate evaluator across reviewed clipboard examples and each candidate selection, phase and strictness. This reports local matching behavior only."
          />
          <p className="mt-2 text-xs text-amber-300">
            Client syntax and in-game item matching: {clientVerified ? 'verified' : 'not verified'}.
            No pass/fail thresholds are applied.
          </p>
        </header>

        <section className="mt-8 rounded-xl border border-ink-700 bg-ink-800/40 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-500 sm:max-w-2xl">
              Audit preset
              <span className="relative block w-full">
                <select
                  aria-label="Select audit preset"
                  value={activePresetId}
                  onChange={(event) => {
                    setSelectedPresetId(event.target.value);
                    setSelection(null);
                  }}
                  className="w-full appearance-none rounded-lg border border-ink-700 bg-ink-950 px-3 py-2.5 pr-10 text-sm font-medium normal-case tracking-normal text-zinc-100 shadow-sm outline-none transition focus:border-gold-400 focus:ring-2 focus:ring-gold-400/20"
                >
                  {(['from-scratch', 'family', 'ascendancy', 'build'] as AuditKind[]).map((kind) => (
                    <optgroup
                      key={kind}
                      label={{
                        'from-scratch': 'From Scratch',
                        family: 'Family',
                        ascendancy: 'Ascendancy',
                        build: 'Our builds',
                      }[kind]}
                    >
                      {presets
                        .filter((option) => option.kind === kind)
                        .map((option) => (
                          <option key={presetId(option.base)} value={presetId(option.base)}>{option.label}</option>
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
            <span className="pb-2 text-[10px] text-zinc-500">{selectedPresetRows.length} variants · {ITEMS.length} samples each</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[10px] text-zinc-500">
            <span><i className="mr-1 inline-block size-3 rounded-sm bg-emerald-950 ring-1 ring-emerald-700" />Show match</span>
            <span><i className="mr-1 inline-block size-3 rounded-sm bg-rose-950 ring-1 ring-rose-800" />Hide match</span>
            <span><i className="mr-1 inline-block size-3 rounded-sm bg-slate-950 ring-1 ring-slate-700" />No candidate match</span>
            <span><i className="mr-1 inline-block size-3 rounded-sm bg-amber-950 ring-1 ring-amber-700" />Incomplete / compile issue</span>
          </div>
          <div className="mt-5 border-t border-ink-700 pt-4">
            <ThemeSelector
              theme={theme}
              onChange={setTheme}
              id="poe2-audit-theme"
            />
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

        {selected && selectedRow && (
          <section className="mt-4 rounded-xl border border-gold-400/40 bg-ink-900/70 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">{selected.item.label}</h2>
              <button type="button" onClick={() => setSelection(null)} className="text-xs text-zinc-500 hover:text-zinc-300">close</button>
            </div>
            <dl className="mt-3 grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <AuditField label="Selection" value={`${selectedRow.presetLabel} · ${selectedRow.label}`} />
              <AuditField label="Outcome" value={selected.status === 'matched' ? selected.action ?? 'matched' : selected.status} />
              <AuditField label="Rule" value={selected.index === undefined ? 'none' : `rule #${selected.index + 1}`} />
              <AuditField label="Item" value={selected.item.label} />
              <AuditField label="Offline evaluator" value={selected.reason} />
              <AuditField label="Client behavior" value="not verified" />
              {selected.rule && (
                <AuditField
                  label="Rule details"
                  value={`${selected.rule.action} · ${selected.rule.conditions.map(({ condition, operator, value }) => `${condition} ${operator} ${value}`).join(' AND ') || '(catch-all)'} · ${selected.rule.styles.map(({ action, values }) => `${action} ${values.join(' ')}`).join('; ')}`}
                />
              )}
            </dl>
            <a href={`./filter.html?game=poe2${encodePoe2CandidateHash(selectedRow.state)}`} className="mt-3 inline-block text-xs text-gold-300 underline underline-offset-2">Open this candidate selection</a>
          </section>
        )}

        <main className="mt-6 space-y-2">
          {selectedPreset ? (
            <article key={selectedPreset.presetId} className="overflow-hidden rounded-xl border border-ink-700 bg-ink-800/30">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <span className="text-sm text-zinc-200">{selectedPreset.presetLabel}</span>
                <span className="text-[10px] text-zinc-500">{selectedPresetRows.length} phase / strictness variants · offline</span>
              </div>
              {selectedPresetRows.map((row, index) => (
                <details
                  key={row.id}
                  open={index === 0}
                  className="group border-t border-ink-700"
                >
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-ink-800/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold-400 open:bg-ink-800/50">
                    <span className="flex min-w-0 items-center gap-2.5 text-xs font-semibold text-zinc-200">
                      <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center rounded border border-ink-600 bg-ink-950/60 text-xs text-gold-300 transition-transform group-open:rotate-90">›</span>
                      <span>{row.label}</span>
                    </span>
                    <span className="shrink-0 rounded-full border border-ink-700 bg-ink-950/60 px-2.5 py-1 text-[10px] text-emerald-300">
                      {row.cells.filter(({ status, action }) => status === 'matched' && action === 'Show').length} show matches
                    </span>
                  </summary>
                  <AuditCardGrid>
                    {row.cells.map((cell) => (
                      <AuditOutcomeCard
                        key={cell.item.id}
                        onClick={() => setSelection({ rowId: row.id, itemId: cell.item.id })}
                        label={cell.item.label}
                        outcome={cell.status === 'matched' ? `${cell.action} · rule #${(cell.index ?? -1) + 1}` : cell.status}
                        title={`${cell.status}${cell.action ? ` · ${cell.action}` : ''}: ${cell.reason}`}
                        className={outcomeClass(cell)}
                        style={{
                          color: cssColor(cell.style?.textColor),
                          backgroundColor: cssColor(cell.style?.backgroundColor),
                          borderColor: cssColor(cell.style?.borderColor),
                        }}
                      />
                    ))}
                  </AuditCardGrid>
                </details>
              ))}
            </article>
          ) : <p className="py-8 text-center text-sm text-zinc-500">No candidate selections are available.</p>}
        </main>
      </div>
      <SiteFooter />
    </div>
  );
}

function AuditField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wide text-zinc-600">{label}</dt>
      <dd className="mt-0.5 break-words text-zinc-300">{value}</dd>
    </div>
  );
}
