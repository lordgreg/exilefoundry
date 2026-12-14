import { useState } from 'react';
import { copyText } from '../download.ts';

/** Generate from the current guide only when requested. No stored code or stale paste. */
export default function PobCodeActions({ label, description, generateCode }: {
  label: 'PoB' | 'PoB2';
  description: string;
  generateCode: () => Promise<{ code: string }>;
}) {
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<'idle' | 'generating' | 'ready' | 'copied' | 'failed'>('idle');
  const [error, setError] = useState('');
  async function generate() {
    setStatus('generating');
    setError('');
    try {
      const result = await generateCode();
      setCode(result.code);
      setStatus('ready');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setStatus('failed');
    }
  }
  return (
    <div>
      <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-zinc-400">
        {description}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" disabled={status === 'generating'} onClick={generate}
          className="rounded border border-ink-600 bg-ink-800/60 px-3 py-1.5 text-xs text-zinc-200 hover:border-gold-400 hover:text-gold-200">
          {status === 'generating' ? 'Generating…' : code ? `Regenerate ${label} code` : `Generate ${label} code`}
        </button>
        {code && <button type="button" onClick={async () => {
          const success = await copyText(code);
          setStatus(success ? 'copied' : 'ready');
          setError(success ? '' : 'Copy failed; select and copy the code below.');
        }} className="rounded border border-ink-600 bg-ink-800/60 px-3 py-1.5 text-xs text-zinc-200 hover:border-gold-400 hover:text-gold-200">
          {status === 'copied' ? 'Copied' : `Copy full ${label} code`}
        </button>}
        {code && <span className="text-[10px] text-zinc-400">{(code.length / 1024).toFixed(1)} KB</span>}
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-red-300">{error}</p>}
      {code && <details className="mt-2">
        <summary className="cursor-pointer text-[11px] text-zinc-400 hover:text-zinc-300">show the code</summary>
        <textarea readOnly value={code} rows={4} spellCheck={false} aria-label="Path of Building code"
          className="mt-2 w-full resize-y rounded border border-ink-700 bg-ink-950/60 p-2 font-mono text-[10px] leading-snug text-zinc-400" />
      </details>}
    </div>
  );
}
