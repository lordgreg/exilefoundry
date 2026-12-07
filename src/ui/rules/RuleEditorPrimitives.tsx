import type { ReactNode, Ref } from 'react';

const fieldClass =
  'text-[10px] uppercase tracking-wide text-zinc-400';
const selectClass =
  'mt-1 block w-full rounded border border-ink-600 bg-ink-800 px-2 py-1 text-xs normal-case text-zinc-200';

/** Common authoring surface used by the game adapters' capability-specific fields. */
export function RuleEditorCard({
  children,
  className = '',
  ref,
}: {
  children: ReactNode;
  className?: string;
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div
      ref={ref}
      className={`rounded-lg border border-ink-700 bg-ink-900/40 p-3 ${className}`}
    >
      {children}
    </div>
  );
}

/** Keeps labels, spacing, and casing consistent across game-specific editors. */
export function RuleEditorField({
  label,
  children,
  className = '',
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`${fieldClass} ${className}`}>
      {label}
      {children}
    </label>
  );
}

/** Shared Show/Hide control; adapters still decide which actions are legal. */
export function RuleActionSelect({
  action,
  onChange,
  className = selectClass,
  ariaLabel = 'Action',
}: {
  action: 'Show' | 'Hide';
  onChange: (action: 'Show' | 'Hide') => void;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <select
      aria-label={ariaLabel}
      value={action}
      onChange={(event) => onChange(event.target.value as 'Show' | 'Hide')}
      className={className}
    >
      <option value="Show">Show</option>
      <option value="Hide">Hide</option>
    </select>
  );
}

export function RuleEditorActions({
  saveLabel,
  onSave,
  saveType = 'submit',
  onCancel,
  cancelLabel = 'Cancel',
}: {
  saveLabel: string;
  onSave?: () => void;
  saveType?: 'submit' | 'button';
  onCancel?: () => void;
  cancelLabel?: string;
}) {
  return (
    <div className="flex flex-wrap gap-2 pt-1">
      <button
        type={saveType}
        onClick={onSave}
        className="rounded bg-gold-400 px-3 py-1.5 text-xs font-semibold text-ink-950 hover:bg-gold-300"
      >
        {saveLabel}
      </button>
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="rounded border border-ink-600 px-3 py-1.5 text-xs text-zinc-300 hover:border-ink-500"
        >
          {cancelLabel}
        </button>
      )}
    </div>
  );
}
