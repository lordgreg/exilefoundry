export function Poe2SharePanel({
  code,
  onCodeChange,
  onCopy,
  onImport,
  busy,
  embedded = false,
}: {
  code: string;
  onCodeChange: (value: string) => void;
  onCopy: () => void;
  onImport: () => void;
  busy: boolean;
  embedded?: boolean;
}) {
  return (
    <section className={embedded ? 'border-t border-ink-700 pt-3' : 'rounded-xl border border-ink-700 bg-ink-800/40 px-4 py-3'}>
      {!embedded && (
        <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
          Share and import
        </h2>
      )}
      <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
        A v2 PoE 2 code carries the selection and My rules. Legacy v1 codes and
        PoE 1 codes are rejected here and stay with the PoE 1 builder.
      </p>
      <button
        type="button"
        onClick={onCopy}
        disabled={busy}
        className="mt-3 rounded-lg border border-ink-600 bg-ink-900/70 px-3 py-2 text-xs text-zinc-200 transition-colors hover:border-ink-500 disabled:opacity-40"
      >
        Copy PoE 2 code
      </button>
      <div className="mt-2 flex flex-wrap gap-2">
        <input
          aria-label="Paste a Path of Exile 2 code"
          value={code}
          onChange={(event) => onCodeChange(event.target.value)}
          placeholder="Paste a v2 PoE 2 code"
          className="min-w-0 flex-1 rounded border border-ink-600 bg-ink-800 px-2 py-1.5 text-xs text-zinc-200"
        />
        <button
          type="button"
          onClick={onImport}
          disabled={busy}
          className="rounded border border-ink-600 px-3 py-1.5 text-xs text-zinc-300 transition-colors hover:border-ink-500 disabled:opacity-40"
        >
          Import code
        </button>
      </div>
    </section>
  );
}
