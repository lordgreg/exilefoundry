import type { PreviewItem, MatchResult, ItemRarity } from '../../../core/preview/match.ts';
import type { Rule } from '../../../core/filter/types.ts';
import type { Poe2Rule } from '../../../core/filter/poe2/types.ts';
import type { Poe2Color, Poe2Shape } from '../../../core/filter/poe2/types.ts';
import { parsePoe2ClipboardText, type Poe2ClipboardItem } from '../../../core/demo/poe2/parse-clipboard.ts';
import { POE2_SIMULATOR_SAMPLES } from '../../../core/demo/poe2/simulator-samples.ts';
import SoundLegend from '../SoundLegend.tsx';
import type { LegendGroup, LegendRow } from '../soundLegend.ts';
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

export const POE2_SIMULATOR_PREVIEW_ITEMS: PreviewItem[] = POE2_SIMULATOR_SAMPLES.flatMap((text, index) =>
  parsePoe2ClipboardText(text)
    .filter(({ usable }) => usable)
    .flatMap(({ item }) => {
      const converted = toPreviewItem(item, `poe2-sample-${index}`);
      return converted ? [converted] : [];
    }),
);

export function toPoe2ClipboardItem(item: PreviewItem): Poe2ClipboardItem {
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

export function poe2PreviewMatchResult(
  evaluator: Poe2Evaluator,
  item: PreviewItem,
): MatchResult {
  const result = evaluator(toPoe2ClipboardItem(item));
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
      sampleItems={POE2_SIMULATOR_PREVIEW_ITEMS}
      parseText={parseText}
      evaluate={evaluator ? (item) => poe2PreviewMatchResult(evaluator, item) : undefined}
      ruleDescription={(index) => ruleSummary(rules[index])}
      legend={<Poe2RuleLegend rules={rules} />}
    />
  );
}

function Poe2RuleLegend({ rules }: { rules: readonly Poe2Rule[] }) {
  const rows: LegendRow[] = rules.flatMap((rule, index) => {
    const iconStyle = rule.styles.find((style) => style.action === 'MinimapIcon');
    const soundStyle = rule.styles.find((style) => style.action === 'PlayAlertSound');
    const effectStyle = rule.styles.find((style) => style.action === 'PlayEffect');
    if (!iconStyle && !soundStyle && !effectStyle) return [];
    const conditions = rule.conditions
      .map(({ condition, operator, value }) => `${condition} ${operator} ${value}`)
      .join(' AND ');
    const icons = iconStyle && iconStyle.values[0] !== 0
      ? [{
          size: iconStyle.values[0] as 1 | 2,
          color: iconStyle.values[1] as LegendRow['icons'][number]['color'],
          shape: iconStyle.values[2] as LegendRow['icons'][number]['shape'],
        }]
      : [];
    const sounds = soundStyle ? [soundStyle.values[0] as number] : [];
    const details = [
      effectStyle ? `Effect: ${effectStyle.values[0]}` : null,
      soundStyle ? `Alert ${soundStyle.values[0]} at volume ${soundStyle.values[1]}` : null,
      iconStyle
        ? iconStyle.values[0] === 0
          ? 'No minimap icon'
          : `Minimap ${iconStyle.values[0]} ${iconStyle.values[1]} ${iconStyle.values[2]}`
        : null,
    ].filter(Boolean);
    return [{
      id: `poe2-rule-${index}`,
      title: `${rule.action}${conditions ? ` · ${conditions}` : ' · catch-all'}`,
      detail: details.join('; '),
      icons,
      sounds,
    }];
  });
  const groups: LegendGroup[] = rows.length > 0
    ? [{ title: 'PoE 2 filter rules', rows }]
    : [];
  return <SoundLegend groups={groups} />;
}
