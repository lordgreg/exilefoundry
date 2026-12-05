import { useState, type ReactNode } from 'react';
import { getPoe2Registry, validatePoe2MyRule, validatePoe2MyRules } from './poe2Registry.ts';
import type { Poe2Rule } from '../../core/filter/poe2/types.ts';
import AdvancedRulesShell from '../rules/AdvancedRulesShell.tsx';
import AdvancedRuleRowActions from '../rules/AdvancedRuleRowActions.tsx';
import {
  poe2PresetRuleToMyRule,
  poe2RuleSignature,
  type Poe2MyRule,
} from './poe2RulesModel.ts';
import type { Poe2Evaluator } from '../demo/poe2/Poe2ClipboardView.tsx';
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
  const [value, setValue] = useState(initialRule?.Class ?? initialRule?.BaseType ?? '');
  const [appearance, setAppearance] = useState(initialRule?.appearance ?? '');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const rule: Poe2MyRule = {
      action: 'Show',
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
    <form onSubmit={handleSubmit} className="mt-3 space-y-2 p-3 rounded border border-ink-600 bg-ink-900/40">
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-[11px] text-zinc-400">Condition</label>
        <select
          value={conditionType}
          onChange={(e) => setConditionType(e.target.value as 'Class' | 'BaseType')}
          className="flex-1 min-w-[140px] rounded border border-ink-600 bg-ink-800 px-2 py-1 text-xs text-zinc-200"
        >
          <option value="Class">Class</option>
          <option value="BaseType">BaseType</option>
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="poe2-rule-appearance" className="text-[11px] text-zinc-400">
          Candidate style
        </label>
        <select
          id="poe2-rule-appearance"
          value={appearance}
          onChange={(event) => setAppearance(event.target.value)}
          className="flex-1 min-w-[180px] rounded border border-ink-600 bg-ink-800 px-2 py-1 text-xs text-zinc-200"
        >
          <option value="">Default priority style</option>
          {POE2_CANDIDATE_APPEARANCES.map(({ id, label }) => (
            <option key={id} value={id}>{label}</option>
          ))}
        </select>
      </div>
      <p className="text-[10px] leading-relaxed text-amber-300/80">
        Style arguments occur in probe fixtures. Their use on this item rule,
        visual result, sound and minimap behavior are not client-verified.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-[11px] text-zinc-400">Value</label>
        <select
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="flex-1 min-w-[140px] rounded border border-ink-600 bg-ink-800 px-2 py-1 text-xs text-zinc-200"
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
      </div>
      <p className="text-[10px] leading-relaxed text-zinc-500">
        Only names marked "target matched" have a positive match on the target
        client. Unmarked names loaded without a rejected filter but were not
        match-tested.
      </p>
      {error && <p className="text-[10px] text-red-400">{error}</p>}
      <div className="flex gap-2 pt-1">
        <button
          type="submit"
          className="flex-1 rounded bg-gold-400 px-2 py-1 text-[11px] font-semibold text-ink-950 hover:bg-gold-300"
        >
          {initialRule ? 'Save changes' : 'Add rule'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded border border-ink-600 px-2 py-1 text-[11px] text-zinc-300 hover:border-ink-500"
        >
          Cancel
        </button>
      </div>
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
}: Poe2MyRulesPanelProps) {
  const registry = getPoe2Registry();
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState(true);
  const [presetQuery, setPresetQuery] = useState('');
  const [testClass, setTestClass] = useState(registry.classes[0] ?? '');
  const [testBase, setTestBase] = useState('');
  const [testResult, setTestResult] = useState<string | null>(null);
  const [validationNotice, setValidationNotice] = useState<string | null>(null);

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
        Only <code className="font-mono text-zinc-300">Show</code> rules with a single{' '}
        <code className="font-mono text-zinc-300">Class</code> or{' '}
        <code className="font-mono text-zinc-300">BaseType</code> from the reviewed PoE 2 registry
        are available. Styling uses only exact probe arguments and remains an
        unverified candidate when applied to a new condition.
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
        <h3 className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
          Test a reviewed item
        </h3>
        <p className="mt-1 text-[10px] text-zinc-600">
          Uses the offline candidate matcher, not clipboard text or game-client behavior.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <select aria-label="Test item class" value={testClass} onChange={(event) => setTestClass(event.target.value)} className="min-w-36 rounded border border-ink-600 bg-ink-800 px-2 py-1 text-xs text-zinc-200">
            {registry.classes.map((name) => <option key={name}>{name}</option>)}
          </select>
          <select aria-label="Test item base type" value={testBase} onChange={(event) => setTestBase(event.target.value)} className="min-w-36 rounded border border-ink-600 bg-ink-800 px-2 py-1 text-xs text-zinc-200">
            <option value="">Class only</option>
            {registry.bases.map((name) => <option key={name}>{name}</option>)}
          </select>
          <button type="button" disabled={!evaluate} onClick={() => {
            if (!evaluate) return;
            const result = evaluate({ className: testClass, ...(testBase ? { baseType: testBase } : {}) });
            setTestResult(result.status === 'matched'
              ? `${result.action} by candidate rule #${result.index + 1}`
              : result.status === 'incomplete'
                ? `Incomplete: ${result.missing.join(', ')}`
                : `No candidate rule matched: ${result.reason}`);
          }} className="rounded border border-ink-600 px-2 py-1 text-xs text-zinc-200 disabled:opacity-40">
            Test item
          </button>
        </div>
        {testResult && <p role="status" className="mt-2 text-xs text-zinc-300">{testResult}</p>}
      </section>
      <section className="mt-5 border-t border-ink-700 pt-4">
        <h3 className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
          Locked preset ({presetRules.length})
        </h3>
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
      </section>
    </AdvancedRulesShell>
  );
}
