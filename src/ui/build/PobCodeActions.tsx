import { useState } from 'react';
import type { Build } from '../../core/builds/types.ts';
import { getPobLink } from '../../compiled-data/pob-links.ts';
import { copyText } from '../download.ts';

/**
 * One published code per guide. PoE 1 carries every measured step; PoE 2
 * carries one authored checkpoint because its gear is target data, not a
 * measured item snapshot.
 */
export default function PobCodeActions({
  buildId,
  pob,
  game = 'poe1',
}: {
  buildId: string;
  pob: NonNullable<Build['pob']>;
  game?: 'poe1' | 'poe2';
}) {
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');
  const code = pob.code;
  const link = getPobLink(buildId, pob.codeHash);
  const isPoe2 = game === 'poe2';
  return (
    <div className="mt-4 border-t border-ink-700 pt-4">
      <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
        Path of Building
      </h3>
      <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-zinc-400">
        {isPoe2
          ? `One code, every step: each authored step is its own passive tree, skill set and item set. PoB opens on the ${pob.checkpoint} step; switch the tree, skill set or item set to read another step. PoB has one global character level, so each set title carries its step level. Items are omitted; use the Gear section for the authored targets.`
          : 'One code, every step: each measured step is its own passive tree, item set and skill set, and the notes carry the introduction and what changes at each step. PoB opens on the red-map step; switch tree, item set or skill set to read another step. Measurements above are bound to each exact step setup.'}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={async () => setCopied((await copyText(code)) ? 'ok' : 'fail')}
          className="rounded border border-ink-600 bg-ink-800/60 px-3 py-1.5 text-xs text-zinc-200 hover:border-gold-400 hover:text-gold-200"
        >
          {copied === 'ok'
            ? 'Copied'
            : copied === 'fail'
              ? 'Copy failed'
              : isPoe2
                ? 'Copy full PoB2 code'
                : 'Copy full PoB code'}
        </button>
        {link ? (
          <a
            href={link.url}
            target="_blank"
            rel="noreferrer noopener"
            className="rounded border border-ink-700 px-3 py-1.5 text-xs text-zinc-400 underline-offset-2 hover:border-ink-500 hover:underline"
          >
            Open build on pobb.in
          </a>
        ) : (
          <span className="text-[10px] text-zinc-400">
            No current public paste; copy this locally importable code instead.
          </span>
        )}
        <span className="text-[10px] text-zinc-400">{(code.length / 1024).toFixed(1)} KB</span>
      </div>
      <details className="mt-2">
        <summary className="cursor-pointer text-[11px] text-zinc-400 hover:text-zinc-300">
          show the code
        </summary>
        <textarea
          readOnly
          value={code}
          rows={4}
          spellCheck={false}
          className="mt-2 w-full resize-y rounded border border-ink-700 bg-ink-950/60 p-2 font-mono text-[10px] leading-snug text-zinc-400"
          aria-label="Path of Building code"
        />
      </details>
    </div>
  );
}
