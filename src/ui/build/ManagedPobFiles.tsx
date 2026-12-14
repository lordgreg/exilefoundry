import { useState } from 'react';
import type { Build } from '../../core/builds/types.ts';
import type { GameId } from '../../core/games/types.ts';
import type { Poe2Guide } from '../../compiled-data/poe2-guides.ts';
import { copyText } from '../download.ts';

interface Props {
  buildId: string;
  game: GameId;
  poe1Build?: Build;
  poe2Guide?: Poe2Guide;
}

/** PoB uses an import code; unlike native .build and .filter files it has no managed folder. */
export default function ManagedPobFiles(props: Props) {
  // A different guide must never inherit clipboard feedback or fallback code.
  return <PobClipboardRow key={`${props.game}:${props.buildId}`} {...props} />;
}

function PobClipboardRow({ game, poe1Build, poe2Guide }: Props) {
  const available = game === 'poe2' ? Boolean(poe2Guide) : Boolean(poe1Build?.measurements);
  const label = game === 'poe2' ? 'PoB2' : 'PoB';
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [error, setError] = useState('');

  async function copy() {
    setBusy(true);
    setCopied(false);
    setManualCode('');
    setError('');
    try {
      // Generate from the current authored guide on demand. No stale code is
      // stored in the browser or written to disk.
      let code: string;
      if (game === 'poe2' && poe2Guide) {
        const { generatePob2 } = await import('../../core/poe2/pob2-export.mjs');
        ({ code } = await generatePob2(poe2Guide));
      } else if (game === 'poe1' && poe1Build?.measurements) {
        const { generatePob1 } = await import('../../core/builds/pob1-export.mjs');
        ({ code } = await generatePob1(poe1Build));
      } else {
        return;
      }
      let ok = false;
      try { ok = await copyText(code); } catch { /* The full code remains available for manual copying. */ }
      setCopied(ok);
      if (!ok) setManualCode(code);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="pob" aria-labelledby="pob-title" className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="size-5 shrink-0 text-gold-300">
            <path d="M7 6 2 12l5 6m10-12 5 6-5 6M14 4l-4 16" />
          </svg>
          <div className="min-w-0">
            <h3 id="pob-title" className="text-sm font-semibold text-zinc-100">Path of Building</h3>
            <p className="mt-0.5 text-[11px] text-zinc-400">{available ? 'Import the complete guide using its code.' : `No ${label} export is available for this guide yet.`}</p>
          </div>
        </div>
        {available && (
          <button type="button" onClick={() => void copy()} disabled={busy}
            className="inline-flex items-center gap-1.5 rounded border border-ink-600 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-gold-400 hover:text-gold-200 disabled:opacity-40">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="size-3.5">
              <rect x="8" y="8" width="12" height="13" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3" />
            </svg>
            {busy ? 'Generating…' : copied ? 'Copied' : `Copy full ${label} code`}
          </button>
        )}
      </div>
      {copied && <span className="sr-only" role="status">Code copied to clipboard.</span>}
      {error && <p role="alert" className="mt-2 text-[11px] text-red-300">Could not generate the code: {error}</p>}
      {manualCode && (
        <div className="mt-2">
          <p role="alert" className="text-[11px] text-amber-300">Clipboard access failed. Select and copy the code below.</p>
          <textarea aria-label="Path of Building code" value={manualCode} readOnly rows={3}
            onFocus={(event) => event.currentTarget.select()} className="mt-1 w-full resize-y rounded border border-ink-700 bg-ink-950/60 p-2 font-mono text-[10px] text-zinc-300" />
        </div>
      )}
    </section>
  );
}
