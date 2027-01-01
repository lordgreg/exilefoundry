function cx(...parts: (string | false | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

/**
 * Persistent context for the active filter: saved state, selection summary
 * and the three actions that matter while editing.
 */
export default function StickyFilterFooter({
  title,
  fileName,
  dirty,
  savedTarget,
  missingFolderFile,
  phaseLabel,
  strictnessLabel,
  customRuleCount,
  busy,
  onReset,
  onSave,
  onDownload,
}: {
  title: string;
  fileName: string;
  dirty: boolean;
  /** A named saved filter or current folder file still backs this selection. */
  savedTarget: boolean;
  /** A connected folder is readable, but the current filter file is absent. */
  missingFolderFile: boolean;
  phaseLabel: string;
  strictnessLabel: string;
  customRuleCount: number;
  busy: boolean;
  onReset: () => void;
  onSave: () => void;
  onDownload: () => void;
}) {
  const state = dirty ? 'dirty' : !savedTarget ? 'not-saved'
    : missingFolderFile ? 'missing-file' : 'saved';
  const badge = state === 'dirty' ? 'Unsaved changes'
    : state === 'not-saved' ? 'Not saved'
      : state === 'missing-file' ? 'Not in folder' : 'Saved';
  const detail = state === 'dirty' ? 'not saved yet'
    : state === 'not-saved' ? 'no saved filter or matching folder file'
      : state === 'missing-file' ? 'saved locally · not in folder' : 'saved locally';
  const tone = state === 'saved'
    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
    : 'border-amber-500/35 bg-amber-500/10 text-amber-200';
  const dot = state === 'saved'
    ? 'bg-emerald-300 shadow-[0_0_0_3px_rgba(110,231,183,0.14)]'
    : 'bg-amber-300 shadow-[0_0_0_3px_rgba(252,211,77,0.14)]';
  const saveDisabled = busy || (!dirty && savedTarget);
  const chips = [
    phaseLabel,
    strictnessLabel,
    ...(customRuleCount > 0
      ? [`${customRuleCount} My ${customRuleCount === 1 ? 'rule' : 'rules'}`]
      : []),
  ];
  return (
    <footer
      aria-label="Filter status"
      style={{ margin: 0 }}
      className={cx(
        'fixed inset-x-0 bottom-0 z-30 border-t bg-ink-900/95 backdrop-blur-md',
        'shadow-[0_-12px_34px_rgba(0,0,0,0.35)]',
        state === 'saved' ? 'border-ink-700' : 'border-amber-400/35',
      )}
    >
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-2.5 sm:gap-4 sm:px-8">
        <div className="min-w-0 flex-1 basis-48">
          <div className="flex min-w-0 items-center gap-2">
            <span aria-hidden="true" className={cx('size-2 shrink-0 rounded-full', dot)} />
            <strong className="truncate text-xs font-semibold text-white sm:text-[13px]">
              {title}
            </strong>
            <span
              className={cx(
                'shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide',
                tone,
              )}
            >
              {badge === 'Unsaved changes' ? (
                <>
                  <span className="sm:hidden">Unsaved</span>
                  <span className="hidden sm:inline">Unsaved changes</span>
                </>
              ) : badge}
            </span>
          </div>
          <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[10px] text-zinc-500">
            <code className="truncate font-mono">{fileName}</code>
            <span className="hidden shrink-0 sm:inline">· {detail}</span>
          </div>
        </div>

        <div
          aria-label="Current filter state"
          className="hidden min-w-0 flex-wrap items-center gap-1.5 lg:flex"
        >
          {chips.map((chip, index) => (
            <span
              key={`${chip}-${index}`}
              className={
                index === chips.length - 1 && customRuleCount > 0
                  ? 'whitespace-nowrap rounded-md border border-gold-400/35 bg-ink-800/70 px-2 py-0.5 text-[10px] text-gold-300'
                  : 'whitespace-nowrap rounded-md border border-ink-700 bg-ink-800/70 px-2 py-0.5 text-[10px] text-zinc-300'
              }
            >
              {chip}
            </span>
          ))}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onReset}
            disabled={!dirty || busy}
            title="Discard edits and go back to the last saved state"
            className="inline-flex h-8 items-center rounded-lg border border-ink-600 px-2 text-[11px] font-medium text-zinc-300 transition-colors hover:border-ink-500 disabled:cursor-not-allowed disabled:opacity-40 sm:px-2.5 sm:text-xs"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={saveDisabled}
            title={saveDisabled
              ? 'No unsaved changes'
              : dirty ? 'Save this filter locally' : 'Save this filter'}
            className="inline-flex h-8 items-center rounded-lg bg-gold-400 px-2.5 text-[11px] font-semibold text-ink-950 transition-colors hover:bg-gold-300 disabled:cursor-not-allowed disabled:opacity-40 sm:px-3 sm:text-xs"
          >
            {busy ? 'Saving…' : 'Save'}
          </button>
          <button
            type="button"
            onClick={onDownload}
            disabled={busy}
            aria-label="Download filter"
            title="Download filter file"
            className="inline-flex size-8 items-center justify-center rounded-lg border border-ink-600 text-zinc-300 transition-colors hover:border-ink-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
              <path
                d="M8 2.5v7m0 0L5.25 6.75M8 9.5l2.75-2.75M3 12.5h10"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>
    </footer>
  );
}
