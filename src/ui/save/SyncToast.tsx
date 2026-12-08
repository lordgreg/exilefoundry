import { useEffect, useRef } from 'react';

/** One automatic sync result, shown as a dismissible toast. */
export interface SyncNotice {
  kind: 'success' | 'error';
  title: string;
  detail?: string;
}

/**
 * Shared sync result toast. Success dismisses itself; a failure stays until the
 * user closes it so the reason is not missed.
 */
export default function SyncToast({
  notice,
  onDismiss,
}: {
  notice: SyncNotice | null;
  onDismiss: () => void;
}) {
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;

  useEffect(() => {
    if (!notice || notice.kind !== 'success') return;
    const timer = window.setTimeout(() => dismiss.current(), 8000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  if (!notice) return null;
  const success = notice.kind === 'success';

  return (
    <div
      role={success ? 'status' : 'alert'}
      aria-live={success ? 'polite' : 'assertive'}
      data-sync-notice={notice.kind}
      className={`fixed bottom-24 right-4 z-50 w-[min(22rem,calc(100vw-2rem))] rounded-lg border p-3 shadow-xl lg:bottom-6 ${
        success
          ? 'border-emerald-500/40 bg-emerald-950/95 text-emerald-100'
          : 'border-red-500/40 bg-red-950/95 text-red-100'
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
            success ? 'bg-emerald-400' : 'bg-red-400'
          }`}
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold">{notice.title}</p>
          {notice.detail && (
            <p className="mt-1 break-words text-[11px] leading-relaxed opacity-80">
              {notice.detail}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss sync notice"
          className="-mr-1 -mt-1 rounded px-1.5 py-0.5 text-sm leading-none opacity-60 hover:opacity-100"
        >
          ×
        </button>
      </div>
    </div>
  );
}
