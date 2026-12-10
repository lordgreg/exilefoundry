import { useEffect, useRef, useState } from 'react';

/** One automatic sync result, shown as a dismissible toast. */
export interface SyncNotice {
  kind: 'success' | 'error';
  title: string;
  detail?: string;
}

/** Must match the transition in `index.css`. */
const EXIT_MS = 180;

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

  // Keep the last notice mounted while it fades out; `visible` drives the
  // enter and exit transitions without unmounting the live region first.
  const [rendered, setRendered] = useState<SyncNotice | null>(notice);
  const [visible, setVisible] = useState(notice !== null);

  useEffect(() => {
    if (!notice || notice.kind !== 'success') return;
    const timer = window.setTimeout(() => dismiss.current(), 8000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (notice) {
      setRendered(notice);
      setVisible(true);
      return;
    }
    if (!rendered) return;
    setVisible(false);
    const timer = window.setTimeout(() => setRendered(null), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [notice, rendered]);

  if (!rendered) return null;
  const success = rendered.kind === 'success';

  return (
    <div
      role={success ? 'status' : 'alert'}
      aria-live={success ? 'polite' : 'assertive'}
      data-sync-notice={rendered.kind}
      data-visible={visible}
      className={`sync-toast fixed bottom-24 right-4 z-50 w-[min(22rem,calc(100vw-2rem))] rounded-lg border p-3 shadow-xl lg:bottom-6 ${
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
          <p className="text-xs font-semibold">{rendered.title}</p>
          {rendered.detail && (
            <p className="mt-1 break-words text-[11px] leading-relaxed opacity-80">
              {rendered.detail}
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
