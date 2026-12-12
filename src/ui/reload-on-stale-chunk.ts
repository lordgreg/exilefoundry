/**
 * Deployment recovery for a stale tab.
 *
 * Hashed chunks are replaced on every deploy. A tab that loaded the previous
 * HTML keeps resolving the old chunk names; the host answers the missing file
 * with its SPA fallback, and the lazy import fails with a MIME error instead
 * of JavaScript (seen on https://preview.exilefoundry.app after a rebuild).
 *
 * Reloading fetches the current HTML and therefore the current hashes. The
 * timestamp guard allows one attempt: if the chunk is still unavailable, the
 * real error reaches the page's ErrorBoundary instead of looping.
 */
const RELOAD_KEY = 'exilefoundry:stale-chunk-reload-at';
const RELOAD_WINDOW_MS = 15_000;

/** One reload per window; false once this tab has already tried. */
function reloadOnce(): boolean {
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_KEY) ?? 0);
    if (last && Date.now() - last <= RELOAD_WINDOW_MS) return false;
    window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    window.location.reload();
    return true;
  } catch {
    // Storage or navigation can be unavailable; let the caller's error surface.
    return false;
  }
}

export function reloadOnStaleChunk(error: unknown): Promise<never> {
  // The document is being replaced; never settle this promise.
  if (reloadOnce()) return new Promise<never>(() => {});
  throw error;
}

let installed = false;

/**
 * Covers every Vite dynamic import, not only the ones with an explicit
 * `.catch`. Nested lazy routes such as the PoE 2 guide body dispatch this
 * event when their old chunk is gone.
 */
export function installStaleChunkRecovery(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('vite:preloadError', () => {
    reloadOnce();
  });
}
