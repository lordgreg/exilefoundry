import type { PreviewItem, MatchResult, ItemRarity } from '../../../core/preview/match.ts';
import type { Rule } from '../../../core/filter/types.ts';
import type { Poe2Rule } from '../../../core/filter/poe2/types.ts';
import type { Poe2Color, Poe2Shape } from '../../../core/filter/poe2/types.ts';
import { parsePoe2ClipboardText, type Poe2ClipboardItem } from '../../../core/demo/poe2/parse-clipboard.ts';
import { POE2_SIMULATOR_SAMPLES } from '../../../core/demo/poe2/simulator-samples.ts';
export type {
  Poe2ClipboardResult,
  Poe2ClipboardItem,
  Poe2ClipboardDiagnostic,
} from '../../../core/demo/poe2/parse-clipboard.ts';
import LootSimulator from '../LootSimulator.tsx';

export type Poe2EvaluationResult =
  | { status: 'matched'; index: number; action: 'Show' | 'Hide'; style?: StyleFields }
  | { status: 'no-match'; reason: string }
  | { status: 'incomplete'; missing: string[] };

export interface StyleFields {
  textColor?: readonly [number, number, number, number];
  borderColor?: readonly [number, number, number, number];
  backgroundColor?: readonly [number, number, number, number];
  fontSize?: number;
  alertSound?: readonly [number, number];
  effect?: string;
  minimapIcon?: readonly [number, string, string];
}

export interface Poe2Evaluator {
  (item: Poe2ClipboardItem): Poe2EvaluationResult;
}

function toPreviewItem(
  item: Poe2ClipboardItem,
  id: string,
): PreviewItem | null {
  if (!item.className || !item.rarity) return null;
  return {
    id,
    name: item.baseType ?? item.className,
    itemClass: item.className,
    baseType: item.baseType ?? '',
    rarity: item.rarity as ItemRarity,
    ...(item.itemLevel !== undefined ? { itemLevel: item.itemLevel } : {}),
    ...(item.stackSize !== undefined ? { stackSize: item.stackSize } : {}),
    ...(item.waystoneTier !== undefined ? { mapTier: item.waystoneTier } : {}),
  };
}

const SAMPLE_ITEMS: PreviewItem[] = POE2_SIMULATOR_SAMPLES.flatMap((text, index) =>
  parsePoe2ClipboardText(text)
    .filter(({ usable }) => usable)
    .flatMap(({ item }) => {
      const converted = toPreviewItem(item, `poe2-sample-${index}`);
      return converted ? [converted] : [];
    }),
);

function asPoe2Item(item: PreviewItem): Poe2ClipboardItem {
  return {
    className: item.itemClass,
    rarity: item.rarity,
    ...(item.baseType ? { baseType: item.baseType } : {}),
    ...(item.mapTier !== undefined ? { waystoneTier: item.mapTier } : {}),
    ...(item.itemLevel !== undefined ? { itemLevel: item.itemLevel } : {}),
    ...(item.stackSize !== undefined ? { stackSize: item.stackSize } : {}),
  };
}

function asStyle(fields: StyleFields | undefined): Rule['style'] {
  if (!fields) return undefined;
  return {
    ...(fields.textColor ? { textColor: fields.textColor } : {}),
    ...(fields.borderColor ? { borderColor: fields.borderColor } : {}),
    ...(fields.backgroundColor ? { backgroundColor: fields.backgroundColor } : {}),
    ...(fields.fontSize !== undefined ? { fontSize: fields.fontSize } : {}),
    ...(fields.alertSound ? { alertSound: fields.alertSound[0], alertVolume: fields.alertSound[1] } : {}),
    ...(fields.effect ? { playEffect: fields.effect as NonNullable<Rule['style']>['playEffect'] } : {}),
    ...(fields.minimapIcon ? {
      minimapIcon: {
        size: fields.minimapIcon[0] as 0 | 1 | 2,
        color: fields.minimapIcon[1] as Poe2Color,
        shape: fields.minimapIcon[2] as Poe2Shape,
      },
    } : {}),
  };
}

function toMatchResult(
  evaluator: Poe2Evaluator,
  item: PreviewItem,
): MatchResult {
  const result = evaluator(asPoe2Item(item));
  if (result.status !== 'matched') {
    return {
      shown: false,
      rule: null,
      index: -1,
      reason: result.status === 'incomplete'
        ? `Offline evaluation incomplete: ${result.missing.join(', ')}`
        : result.reason,
    };
  }
  return {
    shown: result.action === 'Show',
    rule: { action: result.action, style: asStyle(result.style) },
    index: result.index,
    reason: 'matched by the local offline candidate evaluator',
  };
}

function ruleSummary(rule: Poe2Rule | undefined): string | null {
  if (!rule) return null;
  const conditions = rule.conditions
    .map(({ condition, operator, value }) => `${condition} ${operator} ${value}`)
    .join(' AND ');
  const styles = rule.styles.map(({ action, values }) => `${action} ${values.join(' ')}`).join('; ');
  return `${rule.action}${conditions ? ` when ${conditions}` : ' (unconditional)'}${styles ? ` · ${styles}` : ''}`;
}

export default function Poe2ClipboardView({
  evaluator,
  rules = [],
  builderHash,
  label,
  fileName,
}: {
  evaluator?: Poe2Evaluator;
  rules?: readonly Poe2Rule[];
  builderHash: string;
  label: string;
  fileName: string;
}) {
  const parseText = (text: string) => {
    const parsed = parsePoe2ClipboardText(text);
    const items = parsed.flatMap((result, index) => {
      if (!result.usable) return [];
      const item = toPreviewItem(result.item, `poe2-paste-${index}`);
      return item ? [item] : [];
    });
    const errors = parsed.flatMap((result) => result.diagnostics.map(({ message }) => message));
    return {
      items,
      message: errors.length ? errors.join(' ') : 'No usable PoE 2 item blocks found.',
    };
  };
  return (
    <LootSimulator
      game="poe2"
      rules={[]}
      label={label}
      fileName={fileName}
      builderHash={builderHash.replace(/^#/, '')}
      sampleItems={SAMPLE_ITEMS}
      parseText={parseText}
      evaluate={evaluator ? (item) => toMatchResult(evaluator, item) : undefined}
      ruleDescription={(index) => ruleSummary(rules[index])}
      legend={<Poe2LootLegend rules={rules} />}
    />
  );
}

function Poe2LootLegend({ rules }: { rules: readonly Poe2Rule[] }) {
  const actionStyles = rules.flatMap(({ styles }) => styles);
  const counts = new Map<string, number>();
  for (const style of actionStyles) {
    const key = `${style.action} ${style.values.join(' ')}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return (
    <section className="mt-6 rounded-xl border border-ink-700 bg-ink-800/40 p-4">
      <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-300">
        Candidate style legend
      </h2>
      <p className="mt-1 text-[10px] leading-relaxed text-amber-300/80">
        Style rows summarize the generated candidate only. Their in-game visual,
        sound and minimap behavior have not been verified.
      </p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {[...counts].map(([action, count]) => (
          <li key={action} className="rounded border border-ink-700 bg-ink-900/60 px-3 py-2">
            <span className="font-mono text-xs text-zinc-200">{action}</span>
            <span className="ml-2 text-[10px] text-zinc-500">{count} candidate rules</span>
          </li>
        ))}
        {counts.size === 0 && (
          <li className="text-xs text-zinc-500">No explicit style arguments in this candidate.</li>
        )}
      </ul>
    </section>
  );
}
