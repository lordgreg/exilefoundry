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

export function reloadOnStaleChunk(error: unknown): Promise<never> {
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_KEY) ?? 0);
    if (!last || Date.now() - last > RELOAD_WINDOW_MS) {
      window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
      window.location.reload();
      // The document is being replaced; never settle this promise.
      return new Promise<never>(() => {});
    }
  } catch {
    // Storage or navigation can be unavailable; fall through to the boundary.
  }
  throw error;
}
