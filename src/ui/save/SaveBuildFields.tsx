import type { ReactNode } from 'react';

export function SaveBuildFields({
  name,
  placeholder,
  onNameChange,
  onNameCommit,
  onSave,
  busy,
  buttonLabel,
  description,
  fileName,
}: {
  name: string;
  placeholder: string;
  onNameChange: (value: string) => void;
  onNameCommit?: () => void;
  onSave: () => void;
  busy: boolean;
  buttonLabel: string;
  description: ReactNode;
  fileName: string;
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
          disabled={busy}
          className="rounded bg-gold-400 px-3 py-1.5 text-xs font-semibold text-ink-950 disabled:opacity-40"
        >
          {buttonLabel}
        </button>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
        {description}
      </p>
      <p className="mt-1 break-words text-[10px] text-zinc-600">
        Writes <span className="text-zinc-400">{fileName}</span>
      </p>
    </>
  );
}
