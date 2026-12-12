import { parsePoe2ClipboardText } from '../../core/demo/poe2/parse-clipboard.ts';
import { POE2_SIMULATOR_SAMPLES } from '../../core/demo/poe2/simulator-samples.ts';
import type { Poe2Rule } from '../../core/filter/poe2/types.ts';
import type { ThemeId } from '../../core/filter/themes.ts';
import {
  POE2_LOCAL_BUILDS,
  POE2_LOCAL_CATALOGUE,
  compileLocalPoe2Filter,
} from '../poe2/local-candidate.ts';
import { encodePoe2CandidateHash, type Poe2CandidateState } from '../poe2/candidate-state.ts';
import type { StyleFields } from '../filter-simulator/poe2/Poe2ClipboardView.tsx';
import type { AuditPageModel } from './AuditPage.tsx';
import { cssColor } from './AuditPage.tsx';

export type Poe2AuditKind = 'from-scratch' | 'family' | 'ascendancy' | 'build';

export interface Poe2AuditItem {
  id: string;
  label: string;
  item: { className?: string; baseType?: string; waystoneTier?: number };
}

export interface Poe2AuditCell {
  item: Poe2AuditItem;
  status: 'matched' | 'no-match' | 'incomplete' | 'compile-error';
  action?: 'Show' | 'Hide';
  index?: number;
  reason: string;
  rule?: Poe2Rule;
  style?: StyleFields;
}

export interface Poe2AuditRow {
  id: string;
  presetId: string;
  presetLabel: string;
  kind: Poe2AuditKind;
  label: string;
  state: Poe2CandidateState;
  cells: Poe2AuditCell[];
}

export interface Poe2AuditPreset {
  kind: Poe2AuditKind;
  label: string;
  base: Omit<Poe2CandidateState, 'phase' | 'strictness'>;
}

export interface Poe2AuditSelection {
  rowId: string;
  itemId: string;
}

/** Reviewed clipboard samples, parsed once and reused for every row. */
export const POE2_AUDIT_ITEMS: Poe2AuditItem[] = POE2_SIMULATOR_SAMPLES.flatMap((text, index) =>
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

/** Every candidate selection the audit covers, grouped for the preset dropdown. */
export function poe2AuditStateOptions(): Poe2AuditPreset[] {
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

/** Stable dropdown value for a candidate selection. */
export function poe2AuditPresetId(base: Omit<Poe2CandidateState, 'phase' | 'strictness'>): string {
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

function outcomeClass(cell: Poe2AuditCell): string {
  if (cell.status === 'incomplete' || cell.status === 'compile-error') {
    return 'bg-amber-950/60 hover:bg-amber-900/70';
  }
  if (cell.status === 'no-match') return 'bg-slate-950/70 hover:bg-slate-900';
  return cell.action === 'Show'
    ? 'bg-emerald-950/60 hover:bg-emerald-900/70'
    : 'bg-rose-950/70 hover:bg-rose-900';
}

/** Compiles one candidate selection across every phase and strictness. */
export function buildPoe2AuditRows(theme: ThemeId, preset: Poe2AuditPreset): Poe2AuditRow[] {
  const catalogue = POE2_LOCAL_CATALOGUE;
  if (!catalogue) return [];
  const { kind, label, base } = preset;
  return catalogue.phases.flatMap((phase) =>
    catalogue.strictness.map((level) => {
      const state = { ...base, phase: phase.id, strictness: level.id, theme } as Poe2CandidateState;
      const compiled = compileLocalPoe2Filter({ state, rules: [] });
      const cells = POE2_AUDIT_ITEMS.map((item): Poe2AuditCell => {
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
        id: `${poe2AuditPresetId(base)}:${phase.id}:${level.id}`,
        presetId: poe2AuditPresetId(base),
        presetLabel: label,
        kind,
        label: `${phase.name} / ${level.name}`,
        state,
        cells,
      };
    }),
  );
}

/** The oscillating point between stored selection and rendered preset. */
export function activePoe2PresetId(
  presets: readonly Poe2AuditPreset[],
  selectedPresetId: string,
): string {
  return selectedPresetId || (presets[0] ? poe2AuditPresetId(presets[0].base) : '');
}

export interface Poe2AuditModelInput {
  presets: readonly Poe2AuditPreset[];
  rows: Poe2AuditRow[];
  selectedPresetId: string;
  selection: Poe2AuditSelection | null;
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  reporting: boolean;
  onPresetChange: (presetId: string) => void;
  onSelect: (selection: Poe2AuditSelection) => void;
  onCloseDetail: () => void;
}

/** Maps the PoE 2 local candidate rows onto the shared audit page model. */
export function buildPoe2AuditModel(input: Poe2AuditModelInput): AuditPageModel {
  const { rows, selection } = input;
  const presetId = activePoe2PresetId(input.presets, input.selectedPresetId);
  // Selecting another preset keeps the previous rows until the deferred
  // rebuild replaces them, matching the pre-refactor page.
  const selectedPresetRows = rows.filter((row) => row.presetId === (input.selectedPresetId || rows[0]?.presetId));
  const selectedPreset = selectedPresetRows[0];
  const selectedRow = selection ? rows.find((row) => row.id === selection.rowId) : undefined;
  const cell = selection
    ? selectedRow?.cells.find(({ item }) => item.id === selection.itemId)
    : undefined;

  const detail = cell && selectedRow
    ? {
        title: cell.item.label,
        fields: poe2DetailFields(selectedRow, cell),
        link: {
          href: `./filter.html?game=poe2${encodePoe2CandidateHash(selectedRow.state)}`,
          label: 'Open this candidate selection',
        },
      }
    : null;

  return {
    game: 'poe2',
    eyebrow: 'Path of Exile 2 · local candidate',
    description:
      'Runs the same offline candidate evaluator across reviewed clipboard examples and each candidate selection, phase and strictness. This reports local matching behavior only.',
    notice: 'Client syntax and in-game item matching: not verified. No pass/fail thresholds are applied.',
    legend: [
      { label: 'Show match', className: 'bg-emerald-950 ring-1 ring-emerald-700' },
      { label: 'Hide match', className: 'bg-rose-950 ring-1 ring-rose-800' },
      { label: 'No candidate match', className: 'bg-slate-950 ring-1 ring-slate-700' },
      { label: 'Incomplete / compile issue', className: 'bg-amber-950 ring-1 ring-amber-700' },
    ],
    presetGroups: (['from-scratch', 'family', 'ascendancy', 'build'] as const).map((kind) => ({
      label: {
        'from-scratch': 'From Scratch',
        family: 'Family',
        ascendancy: 'Ascendancy',
        build: 'Our builds',
      }[kind],
      options: input.presets
        .filter((preset) => preset.kind === kind)
        .map((preset) => ({
          value: poe2AuditPresetId(preset.base),
          label: preset.label,
        })),
    })),
    presetValue: presetId,
    presetMeta: `${selectedPresetRows.length} variants · ${POE2_AUDIT_ITEMS.length} samples each`,
    onPresetChange: input.onPresetChange,
    theme: input.theme,
    onThemeChange: input.onThemeChange,
    themeInputId: 'poe2-audit-theme',
    reporting: input.reporting,
    articleHeader: selectedPreset
      ? {
          title: selectedPreset.presetLabel,
          meta: `${selectedPresetRows.length} phase / strictness variants · offline`,
        }
      : undefined,
    variants: selectedPresetRows.map((row) => ({
      id: row.id,
      label: row.label,
      summary: (
        <span className="shrink-0 rounded-full border border-ink-700 bg-ink-950/60 px-2.5 py-1 text-[10px] text-emerald-300">
          {row.cells.filter(({ status, action }) => status === 'matched' && action === 'Show').length} show matches
        </span>
      ),
      cells: row.cells.map((entry) => ({
        id: entry.item.id,
        label: entry.item.label,
        outcome: entry.status === 'matched'
          ? `${entry.action} · rule #${(entry.index ?? -1) + 1}`
          : entry.status,
        title: `${entry.status}${entry.action ? ` · ${entry.action}` : ''}: ${entry.reason}`,
        className: outcomeClass(entry),
        style: {
          color: cssColor(entry.style?.textColor),
          backgroundColor: cssColor(entry.style?.backgroundColor),
          borderColor: cssColor(entry.style?.borderColor),
        },
        selected:
          selection?.rowId === row.id && selection.itemId === entry.item.id,
        onClick: () => input.onSelect({ rowId: row.id, itemId: entry.item.id }),
      })),
    })),
    emptyLabel: POE2_LOCAL_CATALOGUE
      ? 'No candidate selections are available.'
      : 'The local PoE 2 audit catalogue is unavailable.',
    detail,
    onCloseDetail: input.onCloseDetail,
  };
}

function poe2DetailFields(row: Poe2AuditRow, cell: Poe2AuditCell) {
  const fields = [
    { label: 'Selection', value: `${row.presetLabel} · ${row.label}` },
    { label: 'Outcome', value: cell.status === 'matched' ? cell.action ?? 'matched' : cell.status },
    { label: 'Rule', value: cell.index === undefined ? 'none' : `rule #${cell.index + 1}` },
    { label: 'Item', value: cell.item.label },
    { label: 'Offline evaluator', value: cell.reason },
    { label: 'Client behavior', value: 'not verified' },
  ];
  if (cell.rule) {
    fields.push({
      label: 'Rule details',
      value: `${cell.rule.action} · ${cell.rule.conditions.map(({ condition, operator, value }) => `${condition} ${operator} ${value}`).join(' AND ') || '(catch-all)'} · ${cell.rule.styles.map(({ action, values }) => `${action} ${values.join(' ')}`).join('; ')}`,
    });
  }
  return fields;
}
