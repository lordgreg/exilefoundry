export default function FilterSharePanel({
  copied,
  codeInput,
  onCodeInput,
  onCopy,
  onImport,
  gameName,
}: {
  copied: boolean;
  codeInput: string;
  onCodeInput: (value: string) => void;
  onCopy: () => void;
  onImport: () => void;
  gameName: string;
}) {
  return (
    <div className="mt-4 border-t border-ink-700 pt-3">
      <h3 className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
        Share or restore this filter
      </h3>
      <button
        type="button"
        onClick={onCopy}
        className="mt-2 rounded border border-ink-600 bg-ink-900/70 px-3 py-1.5 text-xs text-zinc-200 transition-colors hover:border-ink-500"
      >
        {copied ? 'Copied' : 'Copy code'}
      </button>
      <div className="mt-2 flex flex-wrap gap-2">
        <input
          aria-label={`Paste a ${gameName} build code`}
          value={codeInput}
          onChange={(event) => onCodeInput(event.target.value)}
          placeholder="Paste a build code"
          className="min-w-0 flex-1 rounded border border-ink-600 bg-ink-800 px-2 py-1.5 text-xs text-zinc-200"
        />
        <button
          type="button"
          onClick={onImport}
          className="rounded border border-ink-600 px-3 py-1.5 text-xs text-zinc-300"
        >
          Import code
        </button>
      </div>
      <p className="mt-2 text-[11px] text-zinc-500">
        One build code carries the selection and My rules. Copy it to save or
        share, then paste it here to restore.
      </p>
    </div>
  );
}
