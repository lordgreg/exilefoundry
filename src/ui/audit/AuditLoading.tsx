import SiteHeader from '../SiteHeader.tsx';
import SiteFooter from '../SiteFooter.tsx';

export function AuditLoadingPanel({
  label = 'Building the behaviour audit…',
}: {
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mt-8 flex items-center gap-3 rounded-xl border border-ink-700 bg-ink-800/40 px-4 py-6 text-sm text-zinc-400"
    >
      <span
        aria-hidden="true"
        className="size-4 shrink-0 animate-spin rounded-full border-2 border-ink-600 border-t-gold-300"
      />
      <span>{label}</span>
    </div>
  );
}

/** The lazy PoE 2 page and the deferred report both need a visible shell. */
export function AuditLoadingPage({
  game,
  label,
}: {
  game?: 'poe1' | 'poe2';
  label?: string;
}) {
  return (
    <div className="min-h-dvh">
      <SiteHeader active="tests" game={game} />
      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-12">
        <AuditLoadingPanel label={label} />
      </main>
      <SiteFooter />
    </div>
  );
}
