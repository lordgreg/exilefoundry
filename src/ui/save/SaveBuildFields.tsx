import type { ReactNode } from 'react';

export function SaveBuildFields({
  name,
  placeholder,
  onNameChange,
  onNameCommit,
  onSave,
  busy,
  saveDisabled = false,
  buttonLabel,
  description,
}: {
  name: string;
  placeholder: string;
  onNameChange: (value: string) => void;
  onNameCommit?: () => void;
  onSave: () => void;
  busy: boolean;
  saveDisabled?: boolean;
  buttonLabel: string;
  description: ReactNode;
}) {
  return (
    <>
      <div className="mt-3 flex flex-wrap gap-2">
        <input
          type="text"
          aria-label="Build name"
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          onBlur={onNameCommit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              onNameCommit?.();
              event.currentTarget.blur();
            }
          }}
          placeholder={placeholder}
          className="min-w-0 flex-1 rounded border border-ink-600 bg-ink-800 px-2 py-1.5 text-xs text-zinc-200"
        />
        <button
          type="button"
          onClick={onSave}
          disabled={busy || saveDisabled}
          className="rounded bg-gold-400 px-3 py-1.5 text-xs font-semibold text-ink-950 disabled:opacity-40"
        >
          {buttonLabel}
        </button>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-zinc-400">
        {description}
      </p>
    </>
  );
}
