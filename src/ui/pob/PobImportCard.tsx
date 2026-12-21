import { useId } from 'react';

export default function PobImportCard({
  code,
  onCodeChange,
  onImport,
  onSample,
  busy,
  error,
}: {
  code: string;
  onCodeChange: (value: string) => void;
  onImport: () => void;
  onSample: () => void;
  busy: boolean;
  error: string | null;
}) {
  const inputId = useId();
  const errorId = useId();
  return (
    <section
      aria-label="Import a Path of Building build"
      className="rounded-2xl border border-ink-700 bg-ink-900/75 p-5 shadow-[0_24px_70px_-36px_rgba(0,0,0,0.9)] sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-300">Path of Building import</p>
          <h2 className="mt-1 text-base font-semibold tracking-tight text-white">Paste a build code</h2>
        </div>
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-lg border border-gold-400/25 bg-gold-400/10 text-gold-300">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-4">
            <path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5M13.5 4.5l-3 15" />
          </svg>
        </span>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          onImport();
        }}
      >
        <label htmlFor={inputId} className="mt-4 block text-[11px] font-medium text-zinc-300">
          Path of Building code
        </label>
        <textarea
          id={inputId}
          value={code}
          onChange={(event) => onCodeChange(event.target.value)}
          rows={6}
          spellCheck={false}
          disabled={busy}
          aria-describedby={error ? errorId : undefined}
          aria-invalid={error ? true : undefined}
          placeholder="eJxVkMFOwzAMhl+l2A0JbUuH...
Paste the full export code here"
          className="mt-1.5 w-full resize-y rounded-lg border border-ink-600 bg-ink-950 p-3 font-mono text-[11px] leading-relaxed text-zinc-300 outline-none placeholder:text-zinc-600 focus:border-gold-400 focus:ring-1 focus:ring-gold-400/40 disabled:opacity-60"
        />
        {error && (
          <p id={errorId} role="alert" className="mt-2 rounded-lg border border-rose-500/30 bg-rose-500/5 px-2.5 py-2 text-[11px] leading-relaxed text-rose-200">
            {error}
          </p>
        )}
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-gold-400 px-4 py-2 text-xs font-semibold text-ink-950 transition-colors hover:bg-gold-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900 disabled:cursor-wait disabled:opacity-60"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4">
              <path d="M12 15V4M8 8l4-4 4 4" /><path d="M5 14v4.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V14" />
            </svg>
            {busy ? 'Importing…' : 'Import build'}
          </button>
          <button
            type="button"
            onClick={onSample}
            disabled={busy}
            className="inline-flex min-h-10 items-center justify-center rounded-lg border border-ink-600 bg-ink-900/60 px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-gold-400/40 hover:text-gold-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 disabled:opacity-60"
          >
            Try sample build (PoE 1)
          </button>
        </div>
      </form>

      <p className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-zinc-400">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-gold-400/80">
          <rect x="5" y="10.5" width="14" height="9.5" rx="1.8" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
        </svg>
        <span>
          In Path of Building, open <span className="text-zinc-300">Import/Export → Generate</span> and copy the code.
          Decoding happens in your browser; nothing is uploaded.
        </span>
      </p>
      <p className="mt-2 flex items-start gap-2 text-[11px] leading-relaxed text-zinc-500">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-gold-400/70">
          <path d="M4 18h5v-5h5V8h6" /><path d="M4 18v-3h3M15 8V5h3" />
        </svg>
        <span>Codes with several PoB loadouts become switchable steps.</span>
      </p>
    </section>
  );
}
