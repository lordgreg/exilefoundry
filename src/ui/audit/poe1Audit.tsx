import { AUDIT_CASES } from '../../core/audit/cases.ts';
import {
  AUDIT_PHASES,
  AUDIT_STRICTNESS,
  type AuditBuild,
  type AuditProvenance,
  type AuditReport,
  type AuditVariant,
} from '../../core/audit/report.ts';
import { STRICTNESS_LABELS_PUBLIC } from '../../core/filter/presets.ts';
import type { ThemeId } from '../../core/filter/themes.ts';
import { cssColor, type AuditDetailView, type AuditPageModel } from './AuditPage.tsx';

const CASE_BY_ID = new Map(AUDIT_CASES.map((entry) => [entry.id, entry]));

export interface Poe1Selection {
  build: string;
  phase: string;
  strictness: string;
  caseId: string;
}

/**
 * Reads the canonical PoE 1 audit link: `#build|phase|strictness|caseId`.
 * Links are written with encodeURIComponent; labels contain ":" and "+".
 */
export function readPoe1Selection(hash: string): Poe1Selection | null {
  const raw = hash.replace(/^#/, '');
  if (!raw) return null;
  const parts = raw.split('|');
  if (parts.length !== 4) return null;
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

/** Canonical hash for a selected cell, encoded the same way links read it. */
export function encodePoe1Selection(selection: Poe1Selection): string {
  return `#${[selection.build, selection.phase, selection.strictness, selection.caseId]
    .map(encodeURIComponent)
    .join('|')}`;
}

function cellClass(shown: boolean, decidedBy: 'rule' | 'default'): string {
  if (!shown) return 'bg-zinc-800/70 hover:bg-zinc-700';
  if (decidedBy === 'default') return 'bg-sky-950/60 hover:bg-sky-900/70';
  return 'bg-emerald-950/60 hover:bg-emerald-900/70';
}

function findSelection(report: AuditReport, selection: Poe1Selection) {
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
}

function buildDetail(report: AuditReport, selection: Poe1Selection | null): AuditDetailView | null {
  if (!selection) return null;
  const match = findSelection(report, selection);
  if (!match) return null;
  const { build, variant, cell, auditCase } = match;
  const fields: { label: string; value: string }[] = [
    { label: 'Preset', value: build.label },
    {
      label: 'Phase / strictness',
      value: `${variant.phase} / ${STRICTNESS_LABELS_PUBLIC[variant.strictness]}`,
    },
    { label: 'Outcome', value: cell.provenance.shown ? 'shown' : 'hidden' },
    {
      label: 'Decided by',
      value:
        cell.provenance.decidedBy === 'rule'
          ? `rule ${cell.provenance.ruleId ?? ''} (${cell.provenance.section ?? '?'})`
          : 'default (no rule matched)',
    },
    { label: 'Rule comment', value: cell.provenance.comment ?? '-' },
    { label: 'Emitted line', value: emittedLine(cell.provenance) },
    { label: 'File', value: variant.fileName },
    {
      label: 'Item',
      value: `${auditCase.item.baseType} - ${auditCase.item.rarity} - ilvl ${auditCase.item.itemLevel}`,
    },
  ];
  if (auditCase.note) fields.push({ label: 'Note', value: auditCase.note });
  return { title: auditCase.label, badge: auditCase.category, fields };
}

function emittedLine(provenance: AuditProvenance): string {
  if (provenance.startLine === undefined) return '-';
  const end = provenance.endLine;
  return end !== undefined && end !== provenance.startLine
    ? `${provenance.startLine}-${end}`
    : `${provenance.startLine}`;
}

export interface Poe1AuditInput {
  report: AuditReport;
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  reporting: boolean;
  buildLabel: string;
  selection: Poe1Selection | null;
  onBuildChange: (label: string) => void;
  onSelect: (build: AuditBuild, variant: AuditVariant, caseId: string) => void;
  onCloseDetail: () => void;
}

/** Maps the PoE 1 report onto the shared audit page model. */
export function buildPoe1AuditModel(input: Poe1AuditInput): AuditPageModel {
  const { report, selection } = input;
  const selectedBuild =
    report.builds.find((build) => build.label === input.buildLabel) ?? report.builds[0];
  const totalVariants =
    report.builds.length * AUDIT_PHASES.length * AUDIT_STRICTNESS.length;

  return {
    game: 'poe1',
    eyebrow: 'Path of Exile 1',
    description:
      'Every preset the generator ships, run through the real matcher against a catalog of labelled drops. Each cell shows whether the item is visible and, when you open it, the exact rule and emitted line that decided it.',
    meta: `App v${report.version} - presets ${report.presetVersion} - league ${report.league} - ${report.builds.length} builds - ${totalVariants} variants`,
    legend: [
      { label: 'shown by rule', className: 'bg-emerald-950/80 ring-1 ring-emerald-700/60' },
      { label: 'shown by default', className: 'bg-sky-950/80 ring-1 ring-sky-700/60' },
      { label: 'hidden', className: 'bg-zinc-700 ring-1 ring-zinc-500/60' },
    ],
    presetGroups: (['family', 'ascendancy'] as const).map((kind) => ({
      label: kind,
      options: report.builds
        .filter((build) => build.kind === kind)
        .map((build) => ({ value: build.label, label: build.label })),
    })),
    presetValue: selectedBuild?.label ?? '',
    onPresetChange: input.onBuildChange,
    theme: input.theme,
    onThemeChange: input.onThemeChange,
    themeInputId: 'poe1-audit-theme',
    reporting: input.reporting,
    variants: selectedBuild ? variantViews(selectedBuild, selection, input.onSelect) : [],
    emptyLabel: 'No audit presets are available.',
    detail: buildDetail(report, selection),
    onCloseDetail: input.onCloseDetail,
    footnote:
      'Generated from the same rule set the builder downloads; the page never calls the network.',
  };
}

function variantViews(
  build: AuditBuild,
  selection: Poe1Selection | null,
  onSelect: Poe1AuditInput['onSelect'],
) {
  return build.variants.map((variant) => ({
    id: `${variant.phase}-${variant.strictness}`,
    label: (
      <>
        {variant.phase} <span className="text-zinc-400">/</span>{' '}
        {STRICTNESS_LABELS_PUBLIC[variant.strictness]}
      </>
    ),
    summary: (
      <span className="shrink-0 rounded-full border border-ink-700 bg-ink-950/60 px-2.5 py-1 text-[10px] text-zinc-400">
        <span className="text-emerald-300">{variant.shown} shown</span>
        <span className="px-1.5 text-zinc-700">·</span>
        {variant.hidden} hidden
      </span>
    ),
    cells: variant.cells.flatMap((cell) => {
      const auditCase = CASE_BY_ID.get(cell.caseId);
      if (!auditCase) return [];
      const provenance = cell.provenance;
      return [{
        id: cell.caseId,
        label: auditCase.label,
        outcome: provenance.shown
          ? provenance.decidedBy === 'rule'
            ? 'shown by rule'
            : 'shown by default'
          : 'hidden',
        title: `${auditCase.label} · ${auditCase.category} · ${cell.caseId}`,
        className: `${cellClass(provenance.shown, provenance.decidedBy)} ring-1 ring-ink-700`,
        style: {
          color: cssColor(provenance.style?.textColor),
          backgroundColor: provenance.shown
            ? cssColor(provenance.style?.backgroundColor)
            : 'rgb(63 63 70)',
          borderColor: cssColor(provenance.style?.borderColor),
        },
        selected:
          selection?.build === build.label &&
          selection.phase === variant.phase &&
          selection.strictness === variant.strictness &&
          selection.caseId === cell.caseId,
        onClick: () => onSelect(build, variant, cell.caseId),
      }];
    }),
  }));
}
