import { useEffect, useMemo, useRef, useState } from 'react';
import type { Rule, RuleSection } from '../../core/filter/types.ts';
import {
  DEFAULT_THEME,
  type ThemeId,
} from '../../core/filter/themes.ts';
import { defaultRuleStyle } from '../../core/filter/rule-style.ts';
import { colorToHex, hexToColor } from '../../core/filter/style-utils.ts';
import { getGameEquipmentClasses } from '../../core/data/classes.ts';
import { getGameBaseTypeNames } from '../../core/data/game-base-registry.ts';
import { parseItemText } from '../../core/demo/parse-item.ts';
import {
  evaluateRules,
  type MatchResult,
  type PreviewItem,
} from '../../core/preview/match.ts';
import { TEMPLATES } from '../../core/rules/templates.ts';
import { rulesOverlap, templateIsCovered } from '../../core/rules/coverage.ts';
import { emittedRuleOrder } from '../../core/rules/order.ts';
import { focusTargetAt } from '../../core/rules/focus.ts';
import {
  customRuleProblem,
  type RuleVocabulary,
} from '../../core/rules/sanitize.ts';
import { hasEmptyListCondition } from '../../core/filter/rule-lists.ts';
import {
  POE2_DEFENCE_OPTIONS,
  poe2DefenceLabel,
  type Poe2DefenceOption,
  type Poe2DefenceTag,
} from '../../core/filter/poe2/defence.ts';
import {
  CHIPS,
  chipLabel,
  type ChipId,
  unionChipBases,
} from '../../core/rules/chips.ts';
import AdvancedRulesShell from './AdvancedRulesShell.tsx';
import AdvancedRuleRowActions from './AdvancedRuleRowActions.tsx';
import {
  RuleActionSelect,
  RuleEditorField,
} from './RuleEditorPrimitives.tsx';
import { usePersistedOpen } from '../usePersistedOpen.ts';
import {
  LOOT_LABEL_CLASS,
  lootLabelStyle,
} from '../filter-simulator/loot-label.ts';
const SECTION_LABELS: Record<RuleSection, string> = {
  gear: 'Build gear',
  gems: 'Gems',
  currency: 'Currency',
  maps: 'Maps & fragments',
  quest: 'Quest items',
  veiled: 'Veiled items',
  uniques: 'Uniques',
  junk: 'Junk hides',
  league: 'League drops',
  custom: 'Custom',
};

const CLASS_OPTIONS = [
  ...getGameEquipmentClasses('poe1'),
  'Maps',
  'Map Fragments',
  'Stackable Currency',
  'Skill Gems',
  'Support Gems',
  'Divination Cards',
];

const RARITIES = ['Any', 'Normal', 'Magic', 'Rare', 'Unique'] as const;
const KNOWN_BASES = new Set(getGameBaseTypeNames('poe1'));

interface ConditionLimits {
  itemLevel: number;
  sockets: number;
  linkedSockets?: number;
  mapTier: number;
  quality: number;
  stackSize: number;
}

const POE1_CONDITION_LIMITS: ConditionLimits = {
  itemLevel: 100,
  sockets: 6,
  linkedSockets: 6,
  mapTier: 17,
  quality: 200,
  stackSize: 50000,
};

const POE2_CONDITION_LIMITS: ConditionLimits = {
  itemLevel: 100,
  sockets: 4,
  mapTier: 16,
  quality: 50,
  stackSize: 10000,
};

function autoRuleComment(rule: Rule): string {
  const targets = [
    ...(rule.classNames ?? []),
    ...(rule.baseTypes ?? []),
    ...(rule.defence ? [poe2DefenceLabel(rule.defence)] : []),
  ];
  return `${rule.action} ${targets.length > 0 ? targets.join(', ') : 'any item'}`;
}

/** Seeds the rule editor, e.g. when the demo asks to turn an item into a rule. */
export interface RulePrefill {
  classes?: string[];
  bases?: string;
  rarity?: 'Normal' | 'Magic' | 'Rare' | 'Unique';
  ilvlMin?: string;
}

/**
 * A new rule is a Rule draft, so the same grouped editor writes both unsaved
 * and saved rules. Empty ranges and chips are removed by tidyRule.
 */
function defaultDraft(): Rule {
  return { action: 'Show', section: 'custom' };
}

function draftFromPrefill(prefill: RulePrefill | undefined): Rule {
  if (!prefill) return defaultDraft();
  const bases = prefill.bases ? splitList(prefill.bases) : [];
  const ilvl = prefill.ilvlMin ? number(prefill.ilvlMin) : undefined;
  return tidyRule({
    ...defaultDraft(),
    ...(prefill.classes?.length ? { classNames: [...prefill.classes] } : {}),
    ...(bases.length ? { baseTypes: bases } : {}),
    ...(prefill.rarity ? { rarity: prefill.rarity } : {}),
    ...(ilvl !== undefined ? { itemLevel: { min: ilvl } } : {}),
  });
}

function cx(...parts: (string | false | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

function groupRules(rules: readonly Rule[]): [RuleSection, Rule[]][] {
  const groups = new Map<RuleSection, Rule[]>();
  for (const rule of rules) {
    const section = rule.section ?? 'custom';
    const list = groups.get(section) ?? [];
    list.push(rule);
    groups.set(section, list);
  }
  return [...groups.entries()];
}

function splitList(value: string): string[] {
  return value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

/**
 * A comma-separated list input that keeps the text the user typed. Parsing on
 * every keystroke typed a comma away, so a second entry could not be started;
 * the draft only normalises when the field loses focus.
 */
function ListField({
  label,
  value,
  onCommit,
}: {
  label: string;
  value?: string[];
  onCommit: (values: string[]) => void;
}) {
  const [draft, setDraft] = useState(value?.join(', ') ?? '');
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(value?.join(', ') ?? '');
  }, [value, focused]);

  return (
    <label className="text-[10px] text-zinc-400">
      {label}
      <input
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
          onCommit(splitList(event.target.value));
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          setDraft(value?.join(', ') ?? '');
        }}
        className="mt-0.5 block w-full rounded border border-ink-600 bg-ink-800 px-2 py-1 text-xs text-zinc-200"
      />
    </label>
  );
}

function number(value: string): number | undefined {
  if (value.trim() === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

interface SearchOption {
  value: string;
  label: string;
  group?: string;
}

function SearchableDropdown({
  ariaLabel,
  valueLabel,
  placeholder,
  searchLabel,
  searchPlaceholder,
  emptyLabel,
  options,
  selectedValues = [],
  clearLabel,
  onSelect,
}: {
  ariaLabel: string;
  valueLabel: string;
  placeholder: string;
  searchLabel: string;
  searchPlaceholder: string;
  emptyLabel: string;
  options: readonly SearchOption[];
  selectedValues?: readonly string[];
  clearLabel?: string;
  onSelect: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const normalized = query.trim().toLowerCase();
  const matchRank = (label: string): number => {
    const value = label.toLowerCase();
    if (value === normalized) return 0;
    if (value.startsWith(normalized)) return 1;
    if (value.split(/[\s-]+/).some((word) => word.startsWith(normalized))) {
      return 2;
    }
    return 3;
  };
  const filtered = normalized
    ? options
        .filter((option) => option.label.toLowerCase().includes(normalized))
        .sort(
          (a, b) =>
            matchRank(a.label) - matchRank(b.label) ||
            a.label.localeCompare(b.label),
        )
    : options;
  const groups = new Map<string, SearchOption[]>();
  for (const option of filtered) {
    const key = normalized ? '' : (option.group ?? '');
    const list = groups.get(key) ?? [];
    list.push(option);
    groups.set(key, list);
  }

  return (
    <div ref={rootRef} className="relative mt-1">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setQuery('');
          setOpen((current) => !current);
        }}
        className="flex w-full items-center justify-between gap-2 rounded border border-ink-600 bg-ink-800 px-2 py-1 text-left text-xs normal-case text-zinc-200"
      >
        <span className={valueLabel ? 'truncate' : 'truncate text-zinc-400'}>
          {valueLabel || placeholder}
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.6}
          className={cx(
            'size-3 shrink-0 text-zinc-500 transition-transform',
            open && 'rotate-180',
          )}
        >
          <path d="M4 6l4 4 4-4" />
        </svg>
      </button>
      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 rounded border border-ink-600 bg-ink-900 p-1 shadow-xl">
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchLabel}
            className="block w-full rounded border border-ink-600 bg-ink-800 px-2 py-1 text-xs text-zinc-200"
          />
          <div
            role="listbox"
            aria-label={ariaLabel}
            className="mt-1 max-h-64 overflow-y-auto"
          >
            {clearLabel !== undefined && (
              <button
                type="button"
                role="option"
                aria-selected={valueLabel === ''}
                onClick={() => {
                  onSelect('');
                  setOpen(false);
                }}
                className="block w-full rounded px-2 py-1 text-left text-xs text-zinc-400 hover:bg-ink-700"
              >
                {clearLabel}
              </button>
            )}
            {filtered.length === 0 && (
              <p className="px-2 py-1 text-xs text-zinc-500">{emptyLabel}</p>
            )}
            {[...groups.entries()].map(([group, groupOptions]) => (
              <div key={group}>
                {group && (
                  <p className="px-2 py-1 text-[9px] uppercase tracking-wide text-zinc-500">
                    {group}
                  </p>
                )}
                {groupOptions.map((option) => {
                  const selected = selectedValues.includes(option.value);
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        onSelect(option.value);
                        setOpen(false);
                      }}
                      className={cx(
                        'block w-full rounded px-2 py-1 text-left text-xs hover:bg-ink-700',
                        selected ? 'text-gold-200' : 'text-zinc-300',
                      )}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function targetLabel(rule: Rule): string {
  if (hasEmptyListCondition(rule)) return 'nothing (empty list, not written)';
  if (rule.baseTypes?.length) return `${rule.baseTypes.length} base types`;
  if (rule.classNames?.length) return rule.classNames.join(', ');
  return 'any item';
}

function ruleSummary(rule: Rule): string {
  const parts = [targetLabel(rule)];
  if (rule.defence) parts.push(poe2DefenceLabel(rule.defence));
  if (rule.chips?.length) {
    parts.push(rule.chips.map((chip) => chipLabel(chip)).join(' + '));
  }
  if (rule.hasExplicitMod?.length) {
    parts.push(`mod: ${rule.hasExplicitMod.join(', ')}`);
  }
  if (rule.rarity) parts.push(rule.rarity);
  if (rule.itemLevel?.min !== undefined) parts.push(`ilvl ${rule.itemLevel.min}+`);
  if (rule.itemLevel?.max !== undefined) parts.push(`ilvl <=${rule.itemLevel.max}`);
  if (rule.sockets?.min !== undefined) parts.push(`${rule.sockets.min}+ sockets`);
  if (rule.linkedSockets?.min !== undefined) {
    parts.push(`${rule.linkedSockets.min}+ links`);
  }
  if (rule.quality?.min !== undefined) parts.push(`${rule.quality.min}%+ quality`);
  if (rule.stackSize?.min !== undefined) parts.push(`stack ${rule.stackSize.min}+`);
  if (rule.stackSize?.max !== undefined) parts.push(`stack <=${rule.stackSize.max}`);
  if (rule.mapTier?.min !== undefined) parts.push(`T${rule.mapTier.min}+`);
  return parts.join(', ');
}

function hasConditions(rule: Rule): boolean {
  return Boolean(
    rule.classNames?.length ||
      rule.baseTypes?.length ||
      rule.defence !== undefined ||
      rule.hasExplicitMod?.length ||
      rule.rarity ||
      rule.itemLevel ||
      rule.dropLevel ||
      rule.areaLevel ||
      rule.stackSize ||
      rule.quality ||
      rule.sockets ||
      rule.linkedSockets ||
      rule.mapTier ||
      rule.corrupted !== undefined ||
      rule.identified !== undefined,
  );
}

function conditionSignature(rule: Rule): string {
  return JSON.stringify({
    classNames: rule.classNames,
    baseTypes: rule.baseTypes,
    defence: rule.defence,
    hasExplicitMod: rule.hasExplicitMod,
    rarity: rule.rarity,
    itemLevel: rule.itemLevel,
    dropLevel: rule.dropLevel,
    areaLevel: rule.areaLevel,
    stackSize: rule.stackSize,
    quality: rule.quality,
    sockets: rule.sockets,
    linkedSockets: rule.linkedSockets,
    mapTier: rule.mapTier,
    corrupted: rule.corrupted,
    identified: rule.identified,
  });
}

function makeId(): string {
  return `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Stable editor key; older stored rules may not have an id. */
function customRuleKey(rule: Rule, index: number): string {
  return rule.id ?? `index-${index}`;
}

const RANGE_KEYS = [
  'itemLevel',
  'dropLevel',
  'areaLevel',
  'stackSize',
  'quality',
  'sockets',
  'linkedSockets',
  'mapTier',
] as const;

/**
 * Removes empty ranges so a cleared field stops counting as a condition. An
 * emptied Classes or Base types list is kept: dropping it would silently widen
 * the rule, so the generator skips it and the editor asks for a value instead.
 */
function tidyRule(rule: Rule): Rule {
  const next: Rule = { ...rule };
  for (const key of RANGE_KEYS) {
    const range = next[key];
    if (range && range.min === undefined && range.max === undefined) {
      delete next[key];
    }
  }
  if (next.chips?.length === 0) delete next.chips;
  return next;
}

function DropStylePreview({
  rule,
  style,
}: {
  rule: Rule;
  style: NonNullable<Rule['style']>;
}) {
  const label = rule.baseTypes?.[0]?.trim() || 'Example drop';
  const shown = rule.action !== 'Hide';
  const fontSize = Math.round(
    Math.min(22, Math.max(11, (style.fontSize ?? 40) * 0.45)),
  );
  return (
    <div className="mt-2 rounded-lg border border-ink-700 bg-ink-950/70 px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] uppercase tracking-wide text-zinc-500">
          Drop preview
        </span>
        {!shown && (
          <span className="text-[10px] text-zinc-500">hidden rule</span>
        )}
      </div>
      <div className="mt-2 flex min-h-10 items-center justify-center overflow-hidden rounded bg-black/30 px-2 py-2">
        <span
          className={cx(
            LOOT_LABEL_CLASS,
            'inline-block',
            !shown && 'opacity-40 grayscale',
          )}
          style={{
            ...lootLabelStyle(style, 'Rare', shown),
            fontSize: `${fontSize}px`,
          }}
        >
          {label}
        </span>
      </div>
    </div>
  );
}

function StyleEditor({
  rule,
  onChange,
  defaultStyle,
}: {
  rule: Rule;
  onChange: (patch: Partial<Rule>) => void;
  defaultStyle: NonNullable<Rule['style']>;
}) {
  const update = (style: Partial<NonNullable<Rule['style']>>) =>
    onChange({ style: { ...defaultStyle, ...rule.style, ...style } });
  const previewStyle = { ...defaultStyle, ...rule.style };

  return (
    <details className="mt-1">
      <summary className="cursor-pointer text-[10px] uppercase tracking-wide text-zinc-400">
        Style
      </summary>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <label className="text-[10px] text-zinc-400">
          Text
          <input
            type="color"
            value={colorToHex(rule.style?.textColor ?? defaultStyle.textColor)}
            onChange={(event) =>
              update({ textColor: hexToColor(event.target.value) })
            }
            className="mt-0.5 block h-7 w-full rounded border border-ink-600 bg-ink-800"
          />
        </label>
        <label className="text-[10px] text-zinc-400">
          Border
          <input
            type="color"
            value={colorToHex(rule.style?.borderColor ?? defaultStyle.borderColor)}
            onChange={(event) =>
              update({ borderColor: hexToColor(event.target.value) })
            }
            className="mt-0.5 block h-7 w-full rounded border border-ink-600 bg-ink-800"
          />
        </label>
        <label className="text-[10px] text-zinc-400">
          Background
          <input
            type="color"
            value={colorToHex(
              rule.style?.backgroundColor ?? defaultStyle.backgroundColor,
            )}
            onChange={(event) =>
              update({ backgroundColor: hexToColor(event.target.value) })
            }
            className="mt-0.5 block h-7 w-full rounded border border-ink-600 bg-ink-800"
          />
        </label>
        <label className="text-[10px] text-zinc-400">
          Font
          <input
            type="number"
            min={18}
            max={45}
            value={rule.style?.fontSize ?? defaultStyle.fontSize ?? 40}
            onChange={(event) => update({ fontSize: Number(event.target.value) })}
            className="mt-0.5 block w-full rounded border border-ink-600 bg-ink-800 px-1 py-1 text-xs text-zinc-200"
          />
        </label>
        <label className="text-[10px] text-zinc-400">
          Sound
          <select
            value={String(rule.style?.alertSound ?? 'None')}
            onChange={(event) =>
              update({
                alertSound:
                  event.target.value === 'None'
                    ? 'None'
                    : Number(event.target.value),
              })
            }
            className="mt-0.5 block w-full rounded border border-ink-600 bg-ink-800 px-1 py-1 text-xs text-zinc-200"
          >
            <option value="None">None</option>
            {Array.from({ length: 16 }, (_, index) => (
              <option key={index + 1} value={index + 1}>
                {index + 1}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end">
          <button
            type="button"
            onClick={() => onChange({ style: undefined })}
            className="rounded border border-ink-600 px-2 py-1 text-[10px] text-zinc-400"
          >
            Reset to theme
          </button>
        </div>
      </div>
      <DropStylePreview rule={rule} style={previewStyle} />
    </details>
  );
}

function NumberField({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value?: number;
  max?: number;
  onChange: (value: number | undefined) => void;
}) {
  return (
    <label className="text-[10px] text-zinc-400">
      {label}
      <input
        type="number"
        min={0}
        max={max}
        value={value ?? ''}
        onChange={(event) => {
          const next = number(event.target.value);
          onChange(
            next !== undefined && max !== undefined
              ? Math.min(next, max)
              : next,
          );
        }}
        className="mt-0.5 block w-full rounded border border-ink-600 bg-ink-800 px-1.5 py-1 text-xs text-zinc-200"
      />
    </label>
  );
}

/**
 * The grouped Target / Conditions / Options editor shared by the new-rule
 * draft and saved rules, so both surfaces stay identical.
 */
function RuleFields({
  rule,
  onChange,
  classOptions,
  basesByClass,
  defenceOptions,
  conditionLimits,
  themeId,
  chips,
  showChips = false,
  dropEmptyLists = false,
}: {
  rule: Rule;
  onChange: (patch: Partial<Rule>) => void;
  classOptions: readonly string[];
  basesByClass?: Readonly<Record<string, readonly string[]>>;
  defenceOptions?: readonly Poe2DefenceOption[];
  conditionLimits: ConditionLimits;
  themeId: ThemeId;
  chips: typeof CHIPS;
  showChips?: boolean;
  dropEmptyLists?: boolean;
}) {
  const defaultStyle = defaultRuleStyle(rule, themeId);
  const classNames = rule.classNames ?? [];
  const selectedBases = rule.baseTypes ?? [];
  const classSet = new Set(classNames);
  const hasTarget = classNames.length > 0 || selectedBases.length > 0;
  const mapRelevant =
    !hasTarget ||
    classSet.has('Waystones') ||
    classSet.has('Maps') ||
    classSet.has('Map Fragments');
  const stackRelevant =
    !hasTarget ||
    classSet.has('Stackable Currency') ||
    classSet.has('Currency') ||
    selectedBases.some(
      (base) =>
        base === 'Gold' ||
        (basesByClass?.['Stackable Currency']?.includes(base) ?? false),
    );
  const pruneConditions = (
    nextClassNames: readonly string[],
    nextBases: readonly string[],
  ): Partial<Rule> => {
    const nextHasTarget = nextClassNames.length > 0 || nextBases.length > 0;
    const nextClasses = new Set(nextClassNames);
    const nextMap =
      !nextHasTarget ||
      nextClasses.has('Waystones') ||
      nextClasses.has('Maps') ||
      nextClasses.has('Map Fragments');
    const nextStack =
      !nextHasTarget ||
      nextClasses.has('Stackable Currency') ||
      nextClasses.has('Currency') ||
      nextBases.some(
        (base) =>
          base === 'Gold' ||
          (basesByClass?.['Stackable Currency']?.includes(base) ?? false),
      );
    return {
      ...(nextMap || rule.mapTier === undefined ? {} : { mapTier: undefined }),
      ...(nextStack || rule.stackSize === undefined
        ? {}
        : { stackSize: undefined }),
    };
  };
  const baseGroups = basesByClass
    ? (classNames.length > 0
        ? classNames
            .map((name) => ({ name, bases: basesByClass[name] ?? [] }))
            .filter((group) => group.bases.length > 0)
        : Object.entries(basesByClass)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([name, bases]) => ({ name, bases })))
    : [];
  const classDropdownOptions: SearchOption[] = classOptions.map((entry) => ({
    value: entry,
    label: entry,
  }));
  const baseDropdownOptions: SearchOption[] = baseGroups.flatMap((group) =>
    group.bases.map((base) => ({
      value: base,
      label: base,
      group: group.name,
    })),
  );
  const commitList = (key: 'classNames' | 'baseTypes', values: string[]) => {
    const next =
      values.length > 0 || (!dropEmptyLists && (rule[key]?.length ?? 0) > 0)
        ? values
        : undefined;
    if (key === 'classNames') {
      onChange({
        classNames: next,
        ...pruneConditions(next ?? [], selectedBases),
      });
    } else {
      onChange({
        baseTypes: next,
        ...pruneConditions(classNames, next ?? []),
      });
    }
  };

  return (
    <div className="grid gap-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <RuleEditorField label="Action">
          <RuleActionSelect
            action={rule.action}
            onChange={(action) => onChange({ action })}
          />
        </RuleEditorField>
        <RuleEditorField label="Rarity">
          <select
            value={rule.rarity ?? 'Any'}
            onChange={(event) =>
              onChange({
                rarity:
                  event.target.value === 'Any'
                    ? undefined
                    : (event.target.value as Rule['rarity']),
              })
            }
            className="mt-1 block w-full rounded border border-ink-600 bg-ink-800 px-2 py-1 text-xs normal-case text-zinc-200"
          >
            {RARITIES.map((entry) => (
              <option key={entry} value={entry}>
                {entry}
              </option>
            ))}
          </select>
        </RuleEditorField>
      </div>

      <div>
        <p className="text-[10px] uppercase tracking-wide text-zinc-400">
          Item classes
        </p>
        <SearchableDropdown
          ariaLabel="Add item class"
          valueLabel={classNames.join(', ')}
          placeholder="Add item class…"
          searchLabel="Search item classes"
          searchPlaceholder="Search item classes…"
          emptyLabel="No matching item classes"
          options={classDropdownOptions}
          selectedValues={classNames}
          onSelect={(value) => {
            if (value && !classNames.includes(value)) {
              commitList('classNames', [...classNames, value]);
            }
          }}
        />
        {classNames.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {classNames.map((entry) => (
              <button
                key={entry}
                type="button"
                onClick={() =>
                  commitList(
                    'classNames',
                    classNames.filter((name) => name !== entry),
                  )
                }
                className="rounded-full border border-ink-600 px-2 py-0.5 text-[10px] text-zinc-300"
              >
                {entry} ×
              </button>
            ))}
          </div>
        )}
      </div>

      {basesByClass ? (
        <div>
          <p className="text-[10px] uppercase tracking-wide text-zinc-400">
            Base type
          </p>
          <SearchableDropdown
            ariaLabel="Select base type"
            valueLabel={selectedBases[0] ?? ''}
            placeholder={
              baseGroups.length === 0
                ? 'No base types for the selected item classes'
                : 'Any base type'
            }
            searchLabel="Search base types"
            searchPlaceholder="Search base types…"
            emptyLabel="No matching base types"
            options={baseDropdownOptions}
            selectedValues={selectedBases}
            clearLabel={baseGroups.length > 0 ? 'Any base type' : undefined}
            onSelect={(value) => {
              const nextBases = value ? [value] : [];
              onChange({
                baseTypes: value ? [value] : undefined,
                ...pruneConditions(classNames, nextBases),
              });
            }}
          />
        </div>
      ) : (
        <ListField
          label="Base types (comma separated)"
          value={rule.baseTypes}
          onCommit={(values) => commitList('baseTypes', values)}
        />
      )}

      {defenceOptions && (
        <div>
          <p className="text-[10px] uppercase tracking-wide text-zinc-400">
            Base defence
          </p>
          <select
            aria-label="Base defence"
            value={rule.defence ?? ''}
            onChange={(event) =>
              onChange({
                defence: event.target.value
                  ? (event.target.value as Poe2DefenceTag)
                  : undefined,
              })
            }
            className="mt-1 block w-full rounded border border-ink-600 bg-ink-800 px-2 py-1 text-xs normal-case text-zinc-200"
          >
            <option value="">Any defence</option>
            {defenceOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[10px] text-zinc-500">
            {defenceOptions.find((option) => option.id === rule.defence)?.hint ??
              'Matches base defence types, e.g. Energy Shield only adds pure-ES bases.'}
          </p>
        </div>
      )}

      {showChips && chips.length > 0 && (
        <div>
          <p className="text-[10px] uppercase tracking-wide text-zinc-400">
            Quick chips
          </p>
          <div className="mt-1 flex flex-wrap gap-1">
            {chips.map((chip) => {
              const active = rule.chips?.includes(chip.id) ?? false;
              return (
                <button
                  key={chip.id}
                  type="button"
                  title={chip.hint}
                  aria-pressed={active}
                  onClick={() =>
                    onChange({
                      chips: active
                        ? (rule.chips ?? []).filter((id) => id !== chip.id)
                        : [...(rule.chips ?? []), chip.id],
                    })
                  }
                  className={cx(
                    'rounded-full border px-2 py-0.5 text-[10px]',
                    active
                      ? 'border-gold-400/60 bg-gold-400/10 text-gold-200'
                      : 'border-ink-600 text-zinc-300 hover:border-ink-500',
                  )}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
          {rule.chips && rule.chips.length > 0 && (
            <p className="mt-1 text-[10px] text-zinc-400">
              {unionChipBases(rule.chips as ChipId[]).length} base types
              selected.
            </p>
          )}
        </div>
      )}

      <div className="border-t border-ink-700/60 pt-3">
        <p className="text-[10px] uppercase tracking-wide text-zinc-400">
          Conditions
        </p>
        <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <NumberField
            label="ilvl min"
            value={rule.itemLevel?.min}
            max={conditionLimits.itemLevel}
            onChange={(min) =>
              onChange({ itemLevel: { ...rule.itemLevel, min } })
            }
          />
          <NumberField
            label="ilvl max"
            value={rule.itemLevel?.max}
            max={conditionLimits.itemLevel}
            onChange={(max) =>
              onChange({ itemLevel: { ...rule.itemLevel, max } })
            }
          />
          <NumberField
            label="Sockets"
            value={rule.sockets?.min}
            max={conditionLimits.sockets}
            onChange={(min) => onChange({ sockets: { min } })}
          />
          {conditionLimits.linkedSockets !== undefined && (
            <NumberField
              label="Links"
              value={rule.linkedSockets?.min}
              max={conditionLimits.linkedSockets}
              onChange={(min) => onChange({ linkedSockets: { min } })}
            />
          )}
          {mapRelevant && (
            <NumberField
              label="Map tier"
              value={rule.mapTier?.min}
              max={conditionLimits.mapTier}
              onChange={(min) => onChange({ mapTier: { min } })}
            />
          )}
          <NumberField
            label="Quality"
            value={rule.quality?.min}
            max={conditionLimits.quality}
            onChange={(min) => onChange({ quality: { min } })}
          />
          {stackRelevant && (
            <>
              <NumberField
                label="Stack min"
                value={rule.stackSize?.min}
                max={conditionLimits.stackSize}
                onChange={(min) =>
                  onChange({ stackSize: { ...rule.stackSize, min } })
                }
              />
              <NumberField
                label="Stack max"
                value={rule.stackSize?.max}
                max={conditionLimits.stackSize}
                onChange={(max) =>
                  onChange({ stackSize: { ...rule.stackSize, max } })
                }
              />
            </>
          )}
        </div>
      </div>

      <div className="border-t border-ink-700/60 pt-3">
        <p className="text-[10px] uppercase tracking-wide text-zinc-400">
          Options
        </p>
        <label className="mt-1.5 block text-[10px] uppercase tracking-wide text-zinc-400">
          Comment
          <input
            value={rule.comment ?? ''}
            onChange={(event) => onChange({ comment: event.target.value })}
            placeholder="Rule name"
            className="mt-1 block w-full rounded border border-ink-600 bg-ink-800 px-2 py-1 text-xs normal-case text-zinc-200"
          />
        </label>
        <label className="mt-2 flex items-center gap-2 text-[10px] text-zinc-400">
          <input
            type="checkbox"
            checked={!!rule.continue}
            onChange={(event) => onChange({ continue: event.target.checked })}
            className="size-3 accent-gold-400"
          />
          Continue to later rules
        </label>
        <StyleEditor
          rule={rule}
          onChange={onChange}
          defaultStyle={defaultStyle}
        />
      </div>
    </div>
  );
}

/** A compact on/off switch for a rule row. */
function RuleToggle({
  on,
  label,
  onChange,
}: {
  on: boolean;
  label: string;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cx(
        'mt-0.5 inline-flex h-4 w-7 shrink-0 items-center rounded-full border transition-colors',
        on ? 'border-gold-400/50 bg-gold-400/30' : 'border-ink-600 bg-ink-800',
      )}
    >
      <span
        className={cx(
          'block size-2.5 rounded-full transition-transform',
          on ? 'translate-x-3.5 bg-gold-300' : 'translate-x-0.5 bg-zinc-500',
        )}
      />
    </button>
  );
}

function actionBadgeClass(action: Rule['action']): string {
  return action === 'Show'
    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
    : 'border-ink-600 bg-ink-800 text-zinc-400';
}

export default function AdvancedRules({
  baseRules,
  customRules,
  focusIndex,
  prefill,
  onChange,
  resetKey,
  classOptions = CLASS_OPTIONS,
  knownBases = KNOWN_BASES,
  basesByClass,
  ruleVocabulary,
  preserveStyleOnCopy = true,
  chips = CHIPS,
  templates = TEMPLATES,
  parseItem = parseItemText,
  evaluate = evaluateRules,
  defaultCustomStyle,
  game = 'poe1',
  themeId = DEFAULT_THEME,
}: {
  baseRules: Rule[];
  customRules: Rule[];
  /** Index into the emitted rule list to scroll to and highlight. */
  focusIndex?: number;
  prefill?: RulePrefill;
  onChange: (rules: Rule[]) => string | null | void;
  resetKey?: number;
  classOptions?: readonly string[];
  knownBases?: ReadonlySet<string>;
  /** When provided, base types use a dropdown grouped and filtered by class. */
  basesByClass?: Readonly<Record<string, readonly string[]>>;
  /** Game-specific registry names for validating edited conditions. */
  ruleVocabulary?: RuleVocabulary;
  /** False when the game cannot represent a preset's style on a custom rule. */
  preserveStyleOnCopy?: boolean;
  chips?: typeof CHIPS;
  templates?: typeof TEMPLATES;
  parseItem?: (text: string, options?: { areaLevel?: number }) => PreviewItem[];
  evaluate?: (rules: readonly Rule[], item: PreviewItem) => MatchResult;
  /** Optional override for the initial custom style; otherwise the active theme supplies it. */
  defaultCustomStyle?: Rule['style'] | null;
  game?: 'poe1' | 'poe2';
  themeId?: ThemeId;
}) {
  const customStyle = defaultCustomStyle ?? undefined;
  const conditionLimits =
    game === 'poe2' ? POE2_CONDITION_LIMITS : POE1_CONDITION_LIMITS;
  const [draft, setDraft] = useState<Rule>(() => draftFromPrefill(prefill));
  const [adding, setAdding] = useState(prefill !== undefined);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Rule | null>(null);
  const [open, setOpen] = usePersistedOpen('advanced-rules-open');
  const previousResetKey = useRef(resetKey);
  const [search, setSearch] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [testText, setTestText] = useState('');
  const [testAreaLevel, setTestAreaLevel] = useState(68);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [dragged, setDragged] = useState<number | null>(null);
  const [highlightKey, setHighlightKey] = useState<string | null>(null);
  // A deep link from the loot simulator waits here until the section is open:
  // content inside a closed <details> cannot be scrolled to.
  const [pendingFocus, setPendingFocus] = useState(
    prefill !== undefined || focusIndex !== undefined,
  );
  const editorRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Record<string, HTMLDetailsElement | null>>({});

  useEffect(() => {
    if (previousResetKey.current !== resetKey) {
      previousResetKey.current = resetKey;
      setOpen(false);
      setAdding(false);
      setExpandedId(null);
      setEditDraft(null);
      setDraft(defaultDraft());
      setMessage(null);
      setEditError(null);
    }
  }, [resetKey, setOpen]);

  const wasAdding = useRef(adding);
  useEffect(() => {
    if (adding && !wasAdding.current) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          editorRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
        });
      });
    }
    wasAdding.current = adding;
  }, [adding]);

  const scratch = baseRules.some((rule) => rule.id === 'scratch-base');
  const locked = groupRules(
    baseRules.filter((rule) => rule.id !== 'scratch-base'),
  );
  const lockedCount = locked.reduce((sum, [, rules]) => sum + rules.length, 0);

  const presetRules = useMemo(
    () =>
      baseRules.filter(
        (rule) =>
          // Quest and veiled rules are always-on safety nets, not something a
          // custom rule is said to override.
          rule.section !== 'quest' &&
          rule.section !== 'veiled' &&
          rule.section !== 'custom',
      ),
    [baseRules],
  );

  // Preset rules each custom rule can match, and therefore override, because
  // My rules are evaluated first.
  const overrides = useMemo(
    () =>
      customRules.map((rule) =>
        presetRules.filter((preset) => rulesOverlap(rule, preset)),
      ),
    [customRules, presetRules],
  );

  const reveal = (elementId: string, key: string) => {
    setHighlightKey(key);
    // A deep link can expand the target row in this commit; wait for that
    // layout before asking the browser where to scroll.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document
          .getElementById(elementId)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
    window.setTimeout(() => setHighlightKey(null), 2500);
  };

  const jumpToPresetRule = (rule: Rule) => {
    if (!rule.id) return;
    if (rule.section) sectionRefs.current[rule.section]?.setAttribute('open', '');
    reveal(`preset-rule-${rule.id}`, `preset:${rule.id}`);
  };

  const jumpToCustomRule = (index: number) => {
    const rule = customRules[index];
    if (!rule) return;
    const key = customRuleKey(rule, index);
    setAdding(false);
    setExpandedId(key);
    setEditDraft(JSON.parse(JSON.stringify(rule)) as Rule);
    reveal(`custom-rule-${key}`, `custom:${key}`);
  };

  // Deep link from the loot simulator: reveal the deciding rule, or seed the
  // editor from the item that was pasted. Opens the section first, then acts
  // once it has rendered open.
  useEffect(() => {
    if (!pendingFocus) return;
    if (!open) {
      setOpen(true);
      return;
    }
    setPendingFocus(false);
    if (prefill) {
      requestAnimationFrame(() => {
        editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }
    if (focusIndex === undefined) return;
    const target = focusTargetAt(focusIndex, baseRules, customRules);
    if (target?.kind === 'custom') jumpToCustomRule(target.index);
    else if (target) jumpToPresetRule(target.rule);
    // Runs for the deep link only; later edits must not re-scroll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pendingFocus]);
  const coveredTemplates = new Set(
    templates
      .filter((template) => templateIsCovered(template, baseRules))
      .map((template) => template.id),
  );
  const addRules = (rules: Rule[]): string | null => {
    const error = onChange([...customRules, ...rules]);
    return typeof error === 'string' ? error : null;
  };

  const copyRule = (rule: Rule) => {
    const copy = JSON.parse(JSON.stringify(rule)) as Rule;
    delete copy.id;
    delete copy.disabled;
    if (!preserveStyleOnCopy) delete copy.style;
    copy.section = 'custom';
    copy.comment = rule.comment?.trim()
      ? `Copy: ${rule.comment.trim()}`
      : `Copy: ${ruleSummary(rule)}`;
    setExpandedId(null);
    setEditDraft(null);
    setDraft(tidyRule(copy));
    setAdding(true);
    setMessage(
      'Loaded preset rule into the new rule form. Adjust it, then choose Add rule.',
    );
    requestAnimationFrame(() => {
      editorRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });
  };

  const copyGroup = (rules: Rule[]) => {
    const error = addRules(
      rules.map((rule) => ({
        ...JSON.parse(JSON.stringify(rule)),
        id: makeId(),
        section: 'custom' as RuleSection,
      })),
    );
    if (error) {
      setMessage(`Group not added: ${error}`);
      return;
    }
    setMessage(`Copied ${rules.length} preset rule(s) into My rules.`);
  };

  const addDraft = () => {
    const bases = [
      ...new Set([
        ...(draft.baseTypes ?? []),
        ...unionChipBases((draft.chips ?? []) as ChipId[]),
      ]),
    ].sort();
    const unknown = bases.filter((base) => !knownBases.has(base));
    if (unknown.length > 0) {
      setMessage(`Unknown base type(s): ${unknown.join(', ')}`);
      return;
    }
    const rule: Rule = {
      ...draft,
      id: makeId(),
      section: 'custom',
    };
    if (bases.length) rule.baseTypes = bases;
    else delete rule.baseTypes;
    if (!rule.chips?.length) delete rule.chips;
    if (!rule.continue) delete rule.continue;
    rule.comment = draft.comment?.trim() || autoRuleComment(rule);
    if (rule.action === 'Show' && !rule.style) {
      rule.style = customStyle ?? defaultRuleStyle(rule, themeId);
    }
    const problem = customRuleProblem(rule, ruleVocabulary);
    if (problem) {
      setMessage(`Rule not added: ${problem}`);
      return;
    }
    const error = addRules([rule]);
    if (error) {
      setMessage(`Rule not added: ${error}`);
      return;
    }
    setDraft(defaultDraft());
    setAdding(false);
    setExpandedId(null);
    setMessage('Added rule to My rules.');
    reveal(`custom-rule-${rule.id}`, `custom:${rule.id}`);
  };

  const cancelDraft = () => {
    setDraft(defaultDraft());
    setAdding(false);
    setMessage(null);
  };

  const updateDraft = (patch: Partial<Rule>) => {
    setDraft((current) => tidyRule({ ...current, ...patch }));
  };

  const startAdding = () => {
    setExpandedId(null);
    setEditDraft(null);
    setEditError(null);
    setAdding(true);
    setMessage(null);
  };

  const toggleRule = (index: number) => {
    const rule = customRules[index];
    if (!rule) return;
    const key = customRuleKey(rule, index);
    setAdding(false);
    setEditError(null);
    if (expandedId === key) {
      setExpandedId(null);
      setEditDraft(null);
      return;
    }
    setExpandedId(key);
    setEditDraft(JSON.parse(JSON.stringify(rule)) as Rule);
  };

  const updateRule = (index: number, patch: Partial<Rule>) => {
    onChange(
      customRules.map((rule, ruleIndex) =>
        ruleIndex === index ? tidyRule({ ...rule, ...patch }) : rule,
      ),
    );
  };

  const updateEditDraft = (patch: Partial<Rule>) => {
    setEditError(null);
    setEditDraft((current) =>
      current ? tidyRule({ ...current, ...patch }) : current,
    );
  };

  const finishEditing = () => {
    const index = customRules.findIndex(
      (rule, ruleIndex) => customRuleKey(rule, ruleIndex) === expandedId,
    );
    if (index < 0 || !editDraft) {
      setExpandedId(null);
      setEditDraft(null);
      setEditError(null);
      return;
    }
    const savedDraft: Rule = {
      ...editDraft,
      comment: editDraft.comment?.trim() || autoRuleComment(editDraft),
    };
    if (savedDraft.action === 'Show' && !savedDraft.style) {
      savedDraft.style = customStyle ?? defaultRuleStyle(savedDraft, themeId);
    }
    const error = onChange(
      customRules.map((rule, ruleIndex) =>
        ruleIndex === index ? savedDraft : rule,
      ),
    );
    if (typeof error === 'string') {
      setEditError(error);
      return;
    }
    setExpandedId(null);
    setEditDraft(null);
    setEditError(null);
    setMessage(null);
  };

  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= customRules.length) return;
    const rules = [...customRules];
    [rules[index], rules[target]] = [rules[target]!, rules[index]!];
    onChange(rules);
  };

  const remove = (index: number) => {
    const rule = customRules[index];
    if (rule && customRuleKey(rule, index) === expandedId) {
      setExpandedId(null);
      setEditDraft(null);
      setEditError(null);
    }
    onChange(customRules.filter((_, ruleIndex) => ruleIndex !== index));
  };

  const duplicate = (index: number) => {
    const copy = JSON.parse(
      JSON.stringify(customRules[index]),
    ) as Rule;
    copy.id = makeId();
    onChange([
      ...customRules.slice(0, index + 1),
      copy,
      ...customRules.slice(index + 1),
    ]);
  };

  const drop = (index: number) => {
    if (dragged === null || dragged === index) return;
    const rules = [...customRules];
    const [moved] = rules.splice(dragged, 1);
    rules.splice(index, 0, moved!);
    onChange(rules);
    setDragged(null);
  };

  const warnings: string[] = [];
  const catchAll = customRules.findIndex(
    (rule) => !hasConditions(rule) && !customRuleProblem(rule, ruleVocabulary),
  );
  if (catchAll >= 0 && catchAll < customRules.length - 1) {
    warnings.push(
      `Rule #${catchAll + 1} matches every item, so later My rules can never run.`,
    );
  }
  const seen = new Map<string, number>();
  customRules.forEach((rule, index) => {
    const serialized = conditionSignature(rule);
    const first = seen.get(serialized);
    if (first !== undefined) {
      warnings.push(`My rules #${first + 1} and #${index + 1} are identical.`);
    } else {
      seen.set(serialized, index);
    }
    const problem = customRuleProblem(rule, ruleVocabulary);
    if (problem) {
      warnings.push(`My rules #${index + 1} is not written: ${problem}`);
      return;
    }
    const unknown = (rule.baseTypes ?? []).filter(
      (base) => !knownBases.has(base),
    );
    if (unknown.length > 0) {
      warnings.push(`Unknown base type(s): ${unknown.join(', ')}`);
    }
  });

  const expandedIndex =
    expandedId === null
      ? -1
      : customRules.findIndex(
          (rule, index) => customRuleKey(rule, index) === expandedId,
        );

  const testItem = () => {
    const [item] = parseItem(testText, { areaLevel: testAreaLevel });
    if (!item) {
      setTestResult('No item block found.');
      return;
    }
    const result = evaluate(emittedRuleOrder(baseRules, customRules), item);
    setTestResult(
      `${result.shown ? 'Shown' : 'Hidden'} by ${
        result.index >= 0 ? `rule #${result.index + 1}` : 'default'
      }: ${result.reason}`,
    );
  };

  return (
    <AdvancedRulesShell
      open={open}
      onToggle={setOpen}
      counts={`${lockedCount} locked preset ${lockedCount === 1 ? 'rule' : 'rules'}, ${customRules.length} My ${customRules.length === 1 ? 'rule' : 'rules'}`}
      description={
        <>
          The preset is locked. My rules are evaluated first, so a copied preset
          rule overrides it until you remove the copy.
        </>
      }
    >
      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[11px] uppercase tracking-[0.16em] text-zinc-400">
              My rules ({customRules.length})
            </h3>
            {!adding && (
              <button
                type="button"
                onClick={startAdding}
                className="rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-300 transition-colors hover:border-ink-500"
              >
                + Add rule
              </button>
            )}
          </div>

          {message && (
            <p className="mt-2 rounded-lg border border-ink-600 bg-ink-900/60 px-3 py-2 text-xs text-zinc-300">
              {message}
            </p>
          )}
          {warnings.map((warning, index) => (
            <p
              key={`${index}-${warning}`}
              className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
            >
              {warning}
            </p>
          ))}

          {customRules.length > 0 && (
            <div className="mt-2.5 flex flex-col gap-2">
              {customRules.map((rule, index) => {
                const key = customRuleKey(rule, index);
                const isOpen = index === expandedIndex;
                return (
                  <div
                    key={rule.id ?? index}
                    id={`custom-rule-${key}`}
                    draggable
                    onDragStart={() => setDragged(index)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => drop(index)}
                    className={cx(
                      'rounded-lg border p-2.5 transition-colors',
                      highlightKey === `custom:${key}`
                        ? 'border-gold-400 bg-ink-900/50 ring-2 ring-gold-400/40'
                        : isOpen
                          ? 'border-ink-600 bg-ink-900/70'
                          : 'border-ink-700 bg-ink-900/50',
                      rule.disabled && 'opacity-50',
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggleRule(index)}
                        className="flex min-w-0 flex-1 items-start gap-2 rounded text-left"
                      >
                        <span
                          title="Drag to reorder"
                          className="w-6 shrink-0 cursor-grab pt-0.5 text-[10px] text-zinc-500"
                        >
                          #{index + 1}
                        </span>
                        <span
                          className={cx(
                            'mt-0.5 shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide',
                            actionBadgeClass(rule.action),
                          )}
                        >
                          {rule.action}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-medium text-white">
                            {rule.comment?.trim() || autoRuleComment(rule)}
                          </span>
                          <span className="mt-0.5 block text-[11px] leading-4 text-zinc-400">
                            {ruleSummary(rule)}
                          </span>
                        </span>
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 16 16"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.6}
                          className={cx(
                            'mt-0.5 size-3 shrink-0 text-zinc-500 transition-transform',
                            isOpen && 'rotate-180',
                          )}
                        >
                          <path d="M4 6l4 4 4-4" />
                        </svg>
                      </button>
                      <RuleToggle
                        on={!rule.disabled}
                        label={`Rule ${index + 1} enabled`}
                        onChange={(on) => updateRule(index, { disabled: !on })}
                      />
                      <AdvancedRuleRowActions
                        index={index}
                        count={customRules.length}
                        onMove={move}
                        onDuplicate={duplicate}
                        onDelete={remove}
                      />
                    </div>

                    {overrides[index]!.length > 0 && (
                      <p className="mt-1 flex min-w-0 items-baseline gap-1 pl-8 text-[10px] text-amber-300/80">
                        <span className="shrink-0">Overrides preset</span>
                        <button
                          type="button"
                          onClick={() => jumpToPresetRule(overrides[index]![0]!)}
                          title={
                            overrides[index]![0]!.comment ??
                            ruleSummary(overrides[index]![0]!)
                          }
                          className="min-w-0 truncate text-left underline underline-offset-2 hover:text-amber-100"
                        >
                          {overrides[index]![0]!.comment ??
                            ruleSummary(overrides[index]![0]!)}
                        </button>
                        {overrides[index]!.length > 1 && (
                          <span className="shrink-0">
                            +{overrides[index]!.length - 1} more
                          </span>
                        )}
                      </p>
                    )}

                    {isOpen && (
                      <div className="mt-3 border-t border-ink-700/60 pt-3">
                        <RuleFields
                          rule={editDraft ?? rule}
                          onChange={updateEditDraft}
                          classOptions={classOptions}
                          basesByClass={basesByClass}
                          defenceOptions={
                            game === 'poe2' ? POE2_DEFENCE_OPTIONS : undefined
                          }
                          conditionLimits={conditionLimits}
                          themeId={themeId}
                          chips={chips}
                        />
                        {editError && (
                          <p
                            role="alert"
                            className="mt-2 rounded border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200"
                          >
                            Rule not saved: {editError}
                          </p>
                        )}
                        <div className="mt-3 flex justify-end">
                          <button
                            type="button"
                            onClick={finishEditing}
                            className="rounded border border-ink-600 px-3 py-1 text-xs text-zinc-300 transition-colors hover:border-ink-500"
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {customRules.length === 0 && !adding && (
            <div className="mt-3 rounded-lg border border-dashed border-ink-700 px-4 py-6 text-center">
              <p className="text-xs text-zinc-400">No custom rules yet.</p>
              <p className="mt-1 text-[11px] text-zinc-500">
                Add a rule, or start from a template.
              </p>
              <button
                type="button"
                onClick={startAdding}
                className="mt-3 rounded bg-gold-400 px-3 py-1.5 text-xs font-semibold text-ink-950 hover:bg-gold-300"
              >
                + Add your first rule
              </button>
            </div>
          )}

          {adding && (
            <div
              ref={editorRef}
              className="mt-2.5 rounded-lg border border-gold-400/30 bg-ink-900/50 p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cx(
                    'rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide',
                    actionBadgeClass(draft.action),
                  )}
                >
                  {draft.action}
                </span>
                <span className="text-xs font-medium text-white">New rule</span>
                <span className="ml-auto text-[10px] text-zinc-500">
                  Not added yet
                </span>
              </div>

              {templates.length > 0 && (
                <div className="mt-3">
                  <p className="text-[10px] uppercase tracking-wide text-zinc-400">
                    Templates
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {templates.map((template) => {
                      const inPreset = coveredTemplates.has(template.id);
                      return (
                        <button
                          key={template.id}
                          type="button"
                          title={
                            inPreset
                              ? 'The current preset already covers this. Adding the template overrides its styling.'
                              : template.description
                          }
                          onClick={() => {
                            const added = template.rules.map((rule) => ({
                              ...JSON.parse(JSON.stringify(rule)),
                              id: makeId(),
                              section: 'custom' as RuleSection,
                            }));
                            const error = addRules(added);
                            if (error) {
                              setMessage(`Template not added: ${error}`);
                              return;
                            }
                            setMessage(
                              inPreset
                                ? `Added ${template.name}. It is already in the preset; this copy overrides its style.`
                                : `Added template: ${template.name}.`,
                            );
                            if (
                              !draft.comment?.trim() &&
                              !hasConditions(draft) &&
                              !draft.chips?.length
                            ) {
                              setDraft(defaultDraft());
                              setAdding(false);
                              const first = added[0];
                              if (first?.id) {
                                reveal(
                                  `custom-rule-${first.id}`,
                                  `custom:${first.id}`,
                                );
                              }
                            }
                          }}
                          className={cx(
                            'rounded-full border px-2.5 py-1 text-[10px]',
                            inPreset
                              ? 'border-emerald-500/40 text-emerald-200/90 hover:border-emerald-400/60'
                              : 'border-ink-600 text-zinc-300 hover:border-ink-500',
                          )}
                        >
                          + {template.name}
                          {inPreset && (
                            <span className="ml-1.5 hidden text-[9px] uppercase tracking-wide text-emerald-400 sm:inline">
                              in preset
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {coveredTemplates.size > 0 && (
                    <p className="mt-1 text-[10px] text-zinc-400">
                      “In preset” means the current preset already does this;
                      adding it only overrides the preset’s styling.
                    </p>
                  )}
                </div>
              )}

              <div className="mt-3 border-t border-ink-700/60 pt-3">
                <RuleFields
                  rule={draft}
                  onChange={updateDraft}
                  classOptions={classOptions}
                  basesByClass={basesByClass}
                  defenceOptions={
                    game === 'poe2' ? POE2_DEFENCE_OPTIONS : undefined
                  }
                  conditionLimits={conditionLimits}
                  themeId={themeId}
                  chips={chips}
                  showChips
                  dropEmptyLists
                />
              </div>

              <div className="mt-3 flex flex-wrap gap-2 border-t border-ink-700/60 pt-3">
                <button
                  type="button"
                  onClick={addDraft}
                  className="rounded bg-gold-400 px-3 py-1.5 text-xs font-semibold text-ink-950 hover:bg-gold-300"
                >
                  Add rule
                </button>
                <button
                  type="button"
                  onClick={cancelDraft}
                  className="rounded border border-ink-600 px-3 py-1.5 text-xs text-zinc-300 hover:border-ink-500"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <details className="group mt-3 rounded-lg border border-ink-700 bg-ink-900/30 px-3 py-2">
            <summary className="flex cursor-pointer list-none items-center gap-2 text-[11px] text-zinc-400 [&::-webkit-details-marker]:hidden">
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.6}
                className="size-3 shrink-0 text-zinc-500 transition-transform group-open:rotate-90"
              >
                <path d="M6 4l4 4-4 4" />
              </svg>
              Test an item
              <span className="ml-auto text-[10px] text-zinc-500">
                paste an item block
              </span>
            </summary>
            <textarea
              value={testText}
              onChange={(event) => setTestText(event.target.value)}
              placeholder="Paste an item block"
              className="mt-2 h-20 w-full rounded border border-ink-600 bg-ink-950 p-2 font-mono text-[10px] text-zinc-300"
            />
            <label className="mt-1 flex items-center gap-2 text-[10px] text-zinc-400">
              Area level
              <input
                type="number"
                min={1}
                max={100}
                value={testAreaLevel}
                onChange={(event) =>
                  setTestAreaLevel(Number(event.target.value) || 1)
                }
                className="w-16 rounded border border-ink-600 bg-ink-950 px-1 py-0.5 font-mono text-[10px] text-zinc-300"
              />
              <span className="text-zinc-400">
                leveling stages tighten on this
              </span>
            </label>
            <button
              type="button"
              onClick={testItem}
              className="mt-1 rounded border border-ink-600 px-2 py-1 text-xs text-zinc-300"
            >
              Test item
            </button>
            {testResult && (
              <p className="mt-2 text-xs text-zinc-400">{testResult}</p>
            )}
          </details>
        </div>

        <div className="min-w-0">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-[11px] uppercase tracking-[0.16em] text-zinc-400">
              Locked preset ({lockedCount}{' '}
              {lockedCount === 1 ? 'rule' : 'rules'})
            </h3>
          </div>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search preset rules"
            disabled={scratch}
            className="mt-2 w-full rounded border border-ink-600 bg-ink-800 px-2 py-1 text-xs text-zinc-200 disabled:opacity-40"
          />
          {scratch ? (
            <p className="mt-2 rounded-lg border border-ink-700 bg-ink-900/40 px-3 py-2 text-xs text-zinc-400">
              From Scratch has no preset. Everything starts{' '}
              {baseRules.some(
                (rule) =>
                  rule.comment?.startsWith('From scratch') &&
                  rule.action === 'Show',
              )
                ? 'visible'
                : 'hidden'}
              ; add My rules to change that.
            </p>
          ) : (
            <div className="mt-2 space-y-2">
              {locked.map(([section, rules]) => {
                const visibleRules = rules.filter((rule) => {
                  if (!search.trim()) return true;
                  const haystack = `${rule.comment ?? ''} ${ruleSummary(rule)}`;
                  return haystack.toLowerCase().includes(search.toLowerCase());
                });
                if (visibleRules.length === 0) return null;
                return (
                  <details
                    key={section}
                    ref={(element) => {
                      sectionRefs.current[section] = element;
                    }}
                    className="rounded border border-ink-700/70"
                  >
                    <summary className="flex cursor-pointer items-center justify-between gap-2 px-2 py-1.5 text-[11px] uppercase tracking-wide text-zinc-400">
                      <span>
                        {SECTION_LABELS[section]} ({visibleRules.length})
                      </span>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.preventDefault();
                          copyGroup(visibleRules);
                        }}
                        className="rounded border border-ink-600 px-1.5 py-0.5 text-[9px] normal-case tracking-normal text-zinc-400"
                      >
                        Copy group
                      </button>
                    </summary>
                    <ul className="space-y-1 border-t border-ink-700/60 p-2">
                      {visibleRules.map((rule) => (
                        <li
                          key={rule.id}
                          id={`preset-rule-${rule.id}`}
                          className={cx(
                            'flex items-start gap-2 rounded px-1 text-[11px] text-zinc-400 transition-colors',
                            highlightKey === `preset:${rule.id}` &&
                              'bg-gold-400/10 ring-1 ring-gold-400/40',
                          )}
                        >
                          <span
                            className={cx(
                              'shrink-0 font-mono',
                              rule.action === 'Show'
                                ? 'text-emerald-400'
                                : 'text-zinc-400',
                            )}
                          >
                            {rule.action === 'Show' ? 'S' : 'H'}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="text-zinc-400">
                              {rule.comment ?? 'rule'}
                            </span>{' '}
                            - {ruleSummary(rule)}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyRule(rule)}
                            className="shrink-0 text-[10px] text-zinc-400 underline underline-offset-2 hover:text-zinc-300"
                          >
                            copy
                          </button>
                        </li>
                      ))}
                    </ul>
                  </details>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AdvancedRulesShell>
  );
}
