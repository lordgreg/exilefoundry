import { useEffect, useRef, useState, type ReactNode } from 'react';
import { getPoe2Registry, validatePoe2MyRule, validatePoe2MyRules } from './poe2Registry.ts';
import type { Poe2Rule } from '../../core/filter/poe2/types.ts';
import AdvancedRulesShell from '../rules/AdvancedRulesShell.tsx';
import AdvancedRuleRowActions from '../rules/AdvancedRuleRowActions.tsx';
import {
  RuleActionSelect,
  RuleEditorActions,
  RuleEditorCard,
  RuleEditorField,
} from '../rules/RuleEditorPrimitives.tsx';
import {
  poe2PresetRuleToMyRule,
  poe2RuleSignature,
  type Poe2MyRule,
} from './poe2RulesModel.ts';
import type { Poe2Evaluator } from '../filter-simulator/poe2/Poe2ClipboardView.tsx';
import { parsePoe2ClipboardText } from '../../core/demo/poe2/parse-clipboard.ts';
import {
  POE2_CANDIDATE_APPEARANCES,
  type Poe2CandidateAppearanceId,
} from '../../core/filter/poe2/appearance.ts';

export interface Poe2MyRulesPanelProps {
  rules: readonly Record<string, unknown>[];
  notices: readonly string[];
  onChange: (rules: readonly Record<string, unknown>[]) => void;
  onClear: () => void;
  presetRules?: readonly Poe2Rule[];
  evaluate?: Poe2Evaluator;
  resetKey?: number;
}

function RuleEditor({
  registry,
  initialRule,
  onSave,
  onCancel,
}: {
  registry: ReturnType<typeof getPoe2Registry>;
  initialRule?: Poe2MyRule;
  onSave: (rule: Poe2MyRule) => void;
  onCancel: () => void;
}) {
  const [conditionType, setConditionType] = useState<'Class' | 'BaseType'>(
    initialRule?.Class ? 'Class' : 'BaseType',
  );
  const [action, setAction] = useState<'Show' | 'Hide'>(initialRule?.action ?? 'Show');
  const [value, setValue] = useState(initialRule?.Class ?? initialRule?.BaseType ?? '');
  const [appearance, setAppearance] = useState(initialRule?.appearance ?? '');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const rule: Poe2MyRule = {
      action,
    };
    if (conditionType === 'Class') {
      rule.Class = value.trim();
    } else {
      rule.BaseType = value.trim();
    }
    if (appearance) rule.appearance = appearance as Poe2CandidateAppearanceId;

    const validation = validatePoe2MyRule(rule);
    if (!validation.ok) {
      setError(validation.message ?? 'Invalid rule.');
      return;
    }

    setError(null);
    onSave(rule);
  };

  const options = conditionType === 'Class' ? registry.classes : registry.bases;
  const placeholder = conditionType === 'Class' ? 'Select a class…' : 'Select a base type…';

  return (
    <form onSubmit={handleSubmit} className="mt-3 space-y-2">
      <RuleEditorCard>
        <div className="grid gap-2 sm:grid-cols-2">
          <RuleEditorField label="Action">
            <RuleActionSelect
              action={action}
              onChange={(nextAction) => {
                setAction(nextAction);
                if (nextAction === 'Hide') setAppearance('');
              }}
            />
          </RuleEditorField>
          <RuleEditorField label="Condition">
            <select
              value={conditionType}
              onChange={(e) => setConditionType(e.target.value as 'Class' | 'BaseType')}
              className="mt-1 block w-full min-w-[140px] rounded border border-ink-600 bg-ink-800 px-2 py-1 text-xs normal-case text-zinc-200"
            >
              <option value="Class">Class</option>
              <option value="BaseType">BaseType</option>
            </select>
          </RuleEditorField>
        </div>
        {action === 'Hide' && (
          <p className="text-[10px] leading-relaxed text-amber-300/80">
            Offline candidate only: Hide is limited to Waystones from an observed
            probe. Its in-game effect has not been independently match-tested.
          </p>
        )}
        {action === 'Show' && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <RuleEditorField label="Candidate style" className="flex-1">
              <select
                id="poe2-rule-appearance"
                value={appearance}
                onChange={(event) => setAppearance(event.target.value)}
                className="mt-1 block w-full min-w-[180px] rounded border border-ink-600 bg-ink-800 px-2 py-1 text-xs normal-case text-zinc-200"
              >
                <option value="">Default priority style</option>
                {POE2_CANDIDATE_APPEARANCES.map(({ id, label }) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </select>
              </RuleEditorField>
            </div>
            <p className="text-[10px] leading-relaxed text-amber-300/80">
              Style arguments occur in probe fixtures. Their use on this item rule,
              visual result, sound and minimap behavior are not client-verified.
            </p>
          </>
        )}
        <RuleEditorField label="Value">
          <select
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="mt-1 block w-full min-w-[140px] rounded border border-ink-600 bg-ink-800 px-2 py-1 text-xs normal-case text-zinc-200"
          >
            <option value="" disabled>
              {placeholder}
            </option>
            {options.map((option) => (
              <option key={option} value={option}>
                {option}
                {registry.matched.includes(option) ? ' - target matched' : ''}
              </option>
            ))}
          </select>
        </RuleEditorField>
        <p className="text-[10px] leading-relaxed text-zinc-500">
          Only names marked "target matched" have a positive match on the target
          client. Unmarked names loaded without a rejected filter but were not
          match-tested.
        </p>
        {error && <p className="text-[10px] text-red-400">{error}</p>}
        <RuleEditorActions
          saveLabel={initialRule ? 'Save changes' : 'Add rule'}
          onCancel={onCancel}
        />
      </RuleEditorCard>
    </form>
  );
}

function RuleItem({
  rule,
  index,
  onEdit,
  children,
}: {
  rule: Record<string, unknown>;
  index: number;
  onEdit: (_rule: Record<string, unknown>, index: number) => void;
  children?: ReactNode;
}) {
  const className = rule.Class as string | undefined;
  const baseType = rule.BaseType as string | undefined;
  const appearance = POE2_CANDIDATE_APPEARANCES.find(
    ({ id }) => id === rule.appearance,
  )?.label;
  const label = [
    rule.action === 'Hide' ? 'Hide' : 'Show',
    className ? `Class: "${className}"` : baseType ? `BaseType: "${baseType}"` : 'Invalid rule',
    appearance,
  ].filter(Boolean).join(' · ');

  return (
    <li className="flex flex-wrap items-center gap-2 rounded bg-ink-900/60 px-2 py-1.5">
      <span className="flex-1 min-w-0 font-mono text-[10px] text-zinc-400 truncate">
        {label}
      </span>
      <button
        type="button"
        onClick={() => onEdit(rule, index)}
        className="rounded border border-ink-600 px-2 py-0.5 text-[10px] text-zinc-300 transition-colors hover:border-ink-500"
      >
        Edit
      </button>
      {children}
    </li>
  );
}

export function Poe2MyRulesPanel({
  rules,
  notices,
  onChange,
  onClear,
  presetRules = [],
  evaluate,
  resetKey,
}: Poe2MyRulesPanelProps) {
  const registry = getPoe2Registry();
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState(false);
  const previousResetKey = useRef(resetKey);
  const [presetQuery, setPresetQuery] = useState('');
  const [testText, setTestText] = useState('');
  const [testResult, setTestResult] = useState<string | null>(null);
  const [validationNotice, setValidationNotice] = useState<string | null>(null);

  useEffect(() => {
    if (previousResetKey.current !== resetKey) {
      previousResetKey.current = resetKey;
      setOpen(false);
    }
  }, [resetKey]);

  const commitRules = (next: readonly Record<string, unknown>[]) => {
    const validation = validatePoe2MyRules(next);
    if (!validation.ok) {
      setValidationNotice(validation.errors.join(' '));
      return;
    }
    setValidationNotice(null);
    onChange(validation.validRules);
  };

  const handleAdd = () => {
    setAdding(true);
    setEditingIndex(null);
  };

  const handleEdit = (_rule: Record<string, unknown>, index: number) => {
    setEditingIndex(index);
    setAdding(false);
  };

  const handleSave = (rule: Poe2MyRule) => {
    const nextRules = [...rules];
    if (editingIndex !== null) {
      nextRules[editingIndex] = rule;
    } else {
      nextRules.push(rule);
    }
    commitRules(nextRules);
    setEditingIndex(null);
    setAdding(false);
  };

  const handleCancel = () => {
    setEditingIndex(null);
    setAdding(false);
  };

  const handleRemove = (index: number) => {
    const nextRules = [...rules];
    nextRules.splice(index, 1);
    commitRules(nextRules);
    if (editingIndex === index) setEditingIndex(null);
    else if (editingIndex !== null && editingIndex > index) setEditingIndex(editingIndex - 1);
  };

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= rules.length) return;
    const next = [...rules];
    [next[index], next[target]] = [next[target]!, next[index]!];
    commitRules(next);
  };

  const duplicate = (index: number) => {
    const next = [...rules];
    next.splice(index + 1, 0, { ...rules[index]! });
    commitRules(next);
  };

  const duplicateWarnings = rules.flatMap((rule, index) => {
    const prior = rules.findIndex(
      (candidate, candidateIndex) =>
        candidateIndex < index &&
        poe2RuleSignature(candidate) === poe2RuleSignature(rule),
    );
    return prior >= 0
      ? [`My rules #${prior + 1} and #${index + 1} use the same condition; the earlier rule shadows the later one.`]
      : [];
  });
  const matchingPreset = presetRules
    .map((rule, index) => ({ rule, index }))
    .filter(({ rule }) =>
      `${rule.action} ${rule.conditions.map(({ condition, value }) => `${condition} ${value}`).join(' ')}`
        .toLowerCase()
        .includes(presetQuery.trim().toLowerCase()),
    );

  const copyPreset = (rule: Poe2Rule) => {
    const converted = poe2PresetRuleToMyRule(rule);
    if (!converted.ok) return;
    const next = [...rules, converted.rule];
    commitRules(next);
  };

  const quickRules = [
    { label: 'Currency', rule: { action: 'Show', Class: 'Stackable Currency' } },
    { label: 'Skill gems', rule: { action: 'Show', Class: 'Uncut Skill Gems' } },
    { label: 'Support gems', rule: { action: 'Show', Class: 'Uncut Support Gems' } },
    { label: 'Waystones', rule: { action: 'Show', Class: 'Waystones' } },
    { label: 'Gold', rule: { action: 'Show', BaseType: 'Gold' } },
    { label: 'Divine Orb', rule: { action: 'Show', BaseType: 'Divine Orb' } },
    { label: 'Hide Waystones', rule: { action: 'Hide', Class: 'Waystones' } },
  ].filter(({ rule }) =>
    validatePoe2MyRule(rule).ok &&
    !rules.some((existing) => poe2RuleSignature(existing) === poe2RuleSignature(rule)),
  );
  const templates = presetRules
    .map((rule) => ({ rule, converted: poe2PresetRuleToMyRule(rule) }))
    .filter((entry) => entry.converted.ok)
    .slice(0, 6);

  const resultLabel = (result: ReturnType<Poe2Evaluator>) =>
    result.status === 'matched'
      ? `${result.action} by candidate rule #${result.index + 1}`
      : result.status === 'incomplete'
        ? `Incomplete: ${result.missing.join(', ')}`
        : `No candidate rule matched: ${result.reason}`;

  const testPastedItem = () => {
    if (!evaluate) return;
    const parsed = parsePoe2ClipboardText(testText);
    const candidate = parsed.find(({ usable }) => usable);
    if (!candidate) {
      setTestResult(parsed.flatMap(({ diagnostics }) => diagnostics.map(({ message }) => message)).join(' ') || 'No usable item found.');
      return;
    }
    setTestResult(resultLabel(evaluate(candidate.item)));
  };

  const handleClear = () => {
    onClear();
    setEditingIndex(null);
    setAdding(false);
  };

  return (
    <AdvancedRulesShell
      open={open}
      onToggle={setOpen}
      counts={`${presetRules.length} locked preset ${presetRules.length === 1 ? 'rule' : 'rules'}, ${rules.length} My ${rules.length === 1 ? 'rule' : 'rules'}`}
      description="My rules are evaluated before locked preset rules. Copy from the preset only when the rule is exactly representable by the reviewed PoE 2 My rule contract."
    >
      <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
        Rules use one{' '}
        <code className="font-mono text-zinc-300">Class</code> or{' '}
        <code className="font-mono text-zinc-300">BaseType</code> from the reviewed PoE 2 registry
        condition. Hide is limited to the exact Waystones probe; styling uses
        exact probe arguments. All remain offline candidate behavior.
      </p>
      {notices.map((notice) => (
        <p key={notice} className="mt-2 text-[11px] text-amber-300">
          {notice}
        </p>
      ))}
      {validationNotice && (
        <p role="alert" className="mt-2 text-[11px] text-red-300">{validationNotice}</p>
      )}
      {duplicateWarnings.map((warning) => (
        <p key={warning} className="mt-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          {warning}
        </p>
      ))}
      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 space-y-4">
      <section className="mt-4">
        <h3 className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
          Quick chips
        </h3>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {quickRules.map(({ label, rule }) => (
            <button
              key={label}
              type="button"
              onClick={() => commitRules([...rules, rule])}
              className="rounded-full border border-ink-600 px-2.5 py-1 text-[10px] text-zinc-300 hover:border-gold-400/60 hover:text-white"
            >
              + {label}
            </button>
          ))}
          {quickRules.length === 0 && (
            <span className="text-[10px] text-zinc-600">All quick rules are already added.</span>
          )}
        </div>
      </section>
      {templates.length > 0 && (
        <section className="mt-4">
          <h3 className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
            Templates
          </h3>
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map(({ rule, converted }, index) => {
              if (!converted.ok) return null;
              const label = rule.conditions
                .map(({ condition, value }) => `${condition}: ${value}`)
                .join(' · ') || 'Unconditional';
              return (
                <button
                  key={`${index}:${label}`}
                  type="button"
                  onClick={() => copyPreset(rule)}
                  className="rounded border border-ink-700 bg-ink-900/40 px-2 py-1.5 text-left text-[10px] text-zinc-400 hover:border-ink-500 hover:text-zinc-200"
                >
                  {label}
                </button>
              );
            })}
          </div>
        </section>
      )}
      <h3 className="mt-4 text-[11px] uppercase tracking-[0.16em] text-zinc-500">
        My rules ({rules.length})
      </h3>
      {(adding || editingIndex !== null) ? (
        <RuleEditor
          registry={registry}
          initialRule={editingIndex !== null ? (rules[editingIndex] as Poe2MyRule) : undefined}
          onSave={handleSave}
          onCancel={handleCancel}
        />
      ) : (
        <>
          {rules.length === 0 ? (
            <p className="mt-2 text-xs text-zinc-600">
              No My rules are stored for this selection. Import a v2 PoE 2 code to
              bring its rules with it, or add a rule below.
            </p>
          ) : (
            <ul className="mt-2 max-h-48 space-y-1 overflow-auto pr-1">
              {rules.map((rule, index) => (
                <RuleItem
                  key={`${index}:${poe2RuleSignature(rule)}`}
                  rule={rule}
                  index={index}
                  onEdit={handleEdit}
                >
                  <AdvancedRuleRowActions
                    index={index}
                    count={rules.length}
                    onMove={move}
                    onDuplicate={duplicate}
                    onDelete={handleRemove}
                  />
                </RuleItem>
              ))}
            </ul>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleAdd}
              disabled={adding || editingIndex !== null}
              className="rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-300 transition-colors hover:border-ink-500 disabled:opacity-40"
            >
              Add rule
            </button>
            {rules.length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                className="rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-300 transition-colors hover:border-ink-500"
              >
                Clear all My rules for this selection
              </button>
            )}
          </div>
        </>
      )}
      <section className="mt-5 border-t border-ink-700 pt-4">
        <h3 className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">Test an item</h3>
        <p className="mt-1 text-[10px] text-zinc-600">
          Paste an item copied from the game to test the PoE 2 rules.
        </p>
        <textarea
          aria-label="Paste PoE 2 item text"
          value={testText}
          onChange={(event) => setTestText(event.target.value)}
          placeholder="Paste item text"
          className="mt-2 h-24 w-full rounded border border-ink-600 bg-ink-950 p-2 font-mono text-[10px] text-zinc-300"
        />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!evaluate || !testText.trim()}
            onClick={testPastedItem}
            className="rounded border border-ink-600 px-2 py-1 text-xs text-zinc-200 disabled:opacity-40"
          >
            Test pasted item
          </button>
          <span className="text-[10px] text-zinc-600">Parser supports documented English clipboard blocks.</span>
        </div>
        {testResult && <p role="status" className="mt-2 text-xs text-zinc-300">{testResult}</p>}
      </section>
        </div>
        <div className="min-w-0">
      <section className="mt-5 border-t border-ink-700 pt-4">
        <details open>
          <summary className="cursor-pointer text-[11px] uppercase tracking-[0.16em] text-zinc-500">
            Locked preset ({presetRules.length})
          </summary>
          <p className="mt-2 text-[10px] text-zinc-600">
            Read-only rules from the selected PoE 2 preset. Copy adds only exact, supported rules to My rules.
          </p>
          <input aria-label="Search preset rules" value={presetQuery} onChange={(event) => setPresetQuery(event.target.value)} placeholder="Search preset rules" className="mt-2 w-full rounded border border-ink-600 bg-ink-900 px-2 py-1.5 text-xs text-zinc-200" />
          <ul className="mt-2 max-h-64 space-y-1 overflow-auto">
          {matchingPreset.map(({ rule, index }) => {
            const converted = poe2PresetRuleToMyRule(rule);
            const condition = rule.conditions.map(({ condition, value }) => `${condition}: ${value}`).join(' · ') || 'Unconditional rule';
            const label = `${rule.action} · ${condition}`;
            return (
              <li key={`${index}:${condition}`} className="flex flex-wrap items-center gap-2 rounded bg-ink-900/60 px-2 py-1.5">
                <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-zinc-400" title={label}>{label}</span>
                <button type="button" disabled={!converted.ok} title={converted.ok ? 'Copy exact rule into My rules' : converted.message} onClick={() => copyPreset(rule)} className="rounded border border-ink-600 px-2 py-0.5 text-[10px] text-zinc-300 disabled:cursor-not-allowed disabled:opacity-40">
                  Copy
                </button>
                {!converted.ok && <span className="basis-full text-[10px] text-zinc-600">{converted.message}</span>}
              </li>
            );
          })}
          </ul>
        </details>
      </section>
        </div>
      </div>
    </AdvancedRulesShell>
  );
}
