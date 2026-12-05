import { useMemo, useState } from 'react';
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
import type { StyleFields } from '../demo/poe2/Poe2ClipboardView.tsx';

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

function outcomeClass(cell: AuditCell) {
  if (cell.status === 'incomplete' || cell.status === 'compile-error') {
    return 'bg-amber-950/60 hover:bg-amber-900/70';
  }
  if (cell.status === 'no-match') return 'bg-slate-950/70 hover:bg-slate-900';
  return cell.action === 'Show'
    ? 'bg-emerald-950/60 hover:bg-emerald-900/70'
    : 'bg-rose-950/70 hover:bg-rose-900';
}

export default function Poe2AuditPage() {
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<'all' | AuditKind>('all');
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME);
  const [selection, setSelection] = useState<{ rowId: string; itemId: string } | null>(null);
  const rows = useMemo((): AuditRow[] => {
    const catalogue = POE2_LOCAL_CATALOGUE;
    if (!catalogue) return [];
    const phases = catalogue.phases;
    const strictness = catalogue.strictness;
    return stateOptions().flatMap(({ kind: rowKind, label, base }) =>
      phases.flatMap((phase) =>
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
            id: `${base.mode}:${'familyId' in base ? base.familyId : 'ascendancyId' in base ? base.ascendancyId : 'buildId' in base ? base.buildId : 'scratch'}:${phase.id}:${level.id}`,
            kind: rowKind,
            label: `${label} · ${phase.name} · ${level.name}`,
            state,
            cells,
          };
        }),
      ),
    );
  }, [theme]);
  const filtered = rows.filter((row) =>
    (kind === 'all' || row.kind === kind) &&
    row.label.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const selected = selection
    ? rows.find(({ id }) => id === selection.rowId)?.cells.find(({ item }) => item.id === selection.itemId)
    : undefined;
  const selectedRow = selection ? rows.find(({ id }) => id === selection.rowId) : undefined;
  const clientVerified = false;

  if (!POE2_LOCAL_CATALOGUE) {
    return <main className="mx-auto max-w-3xl px-6 py-12 text-sm text-red-300">The local PoE 2 audit catalogue is unavailable.</main>;
  }

  return (
    <div className="min-h-dvh">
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
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs text-zinc-400">
              Selection
              <select aria-label="Filter audit selection kind" value={kind} onChange={(event) => setKind(event.target.value as typeof kind)} className="ml-2 rounded border border-ink-600 bg-ink-950 px-2 py-1.5 text-xs text-zinc-200">
                <option value="all">All</option>
                <option value="from-scratch">From Scratch</option>
                <option value="family">Family</option>
                <option value="ascendancy">Ascendancy</option>
                <option value="build">Build fixture</option>
              </select>
            </label>
            <input aria-label="Filter audit selections" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter selections..." className="min-w-40 flex-1 rounded-lg border border-ink-700 bg-ink-950/60 px-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-600" />
            <span className="text-[11px] text-zinc-500">{filtered.length} selections · {ITEMS.length} samples each</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-[10px] text-zinc-500">
            <span><i className="mr-1 inline-block size-3 rounded-sm bg-emerald-950 ring-1 ring-emerald-700" />Show match</span>
            <span><i className="mr-1 inline-block size-3 rounded-sm bg-rose-950 ring-1 ring-rose-800" />Hide match</span>
            <span><i className="mr-1 inline-block size-3 rounded-sm bg-slate-950 ring-1 ring-slate-700" />No candidate match</span>
            <span><i className="mr-1 inline-block size-3 rounded-sm bg-amber-950 ring-1 ring-amber-700" />Incomplete / compile issue</span>
          </div>
          <div className="mt-5 max-w-3xl">
            <ThemeSelector
              theme={theme}
              onChange={setTheme}
              id="poe2-audit-theme"
            />
          </div>
        </section>

        {selected && selectedRow && (
          <section className="mt-4 rounded-xl border border-gold-400/40 bg-ink-900/70 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">{selected.item.label}</h2>
              <button type="button" onClick={() => setSelection(null)} className="text-xs text-zinc-500 hover:text-zinc-300">close</button>
            </div>
            <dl className="mt-3 grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <AuditField label="Selection" value={selectedRow.label} />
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
            <a href={`./poe2-filter.html${encodePoe2CandidateHash(selectedRow.state)}`} className="mt-3 inline-block text-xs text-gold-300 underline underline-offset-2">Open this candidate selection</a>
          </section>
        )}

        <main className="mt-6 space-y-2">
          {filtered.map((row) => (
            <article key={row.id} className="overflow-hidden rounded-xl border border-ink-700 bg-ink-800/30">
              <details>
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3 text-left">
                  <span className="text-sm text-zinc-200">{row.label}</span>
                  <span className="text-[10px] text-zinc-500">{row.cells.filter(({ status, action }) => status === 'matched' && action === 'Show').length} Show matches · offline</span>
                </summary>
                <div className="grid gap-2 border-t border-ink-700 p-3 sm:grid-cols-2 lg:grid-cols-4">
                  {row.cells.map((cell) => (
                    <button
                      key={cell.item.id}
                      type="button"
                      onClick={() => setSelection({ rowId: row.id, itemId: cell.item.id })}
                      title={`${cell.status}${cell.action ? ` · ${cell.action}` : ''}: ${cell.reason}`}
                      className={`min-h-16 rounded-lg p-2 text-left text-xs text-zinc-200 ${outcomeClass(cell)}`}
                    >
                      <span
                        className="block rounded border px-1.5 py-1 font-medium"
                        style={{
                          color: cssColor(cell.style?.textColor),
                          backgroundColor: cssColor(cell.style?.backgroundColor),
                          borderColor: cssColor(cell.style?.borderColor),
                        }}
                      >
                        {cell.item.label}
                      </span>
                      <span className="mt-1 block text-[10px] text-zinc-400">
                        {cell.status === 'matched' ? `${cell.action} · rule #${(cell.index ?? -1) + 1}` : cell.status}
                      </span>
                    </button>
                  ))}
                </div>
              </details>
            </article>
          ))}
          {filtered.length === 0 && <p className="py-8 text-center text-sm text-zinc-500">No matching candidate selections.</p>}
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
