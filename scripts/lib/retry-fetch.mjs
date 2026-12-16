/** Read-only upstream HTTP requests. Retry transport failures, not validation
 * errors. Credentials, query strings, response bodies and raw exception
 * messages must never reach the PR or Actions summary. */
import { appendFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

const ATTEMPTS = 4;
const MAX_WAIT_MS = 60_000;
const TRANSIENT = new Set(['EAI_AGAIN', 'ENOTFOUND', 'ECONNRESET', 'ECONNREFUSED', 'EPIPE', 'ETIMEDOUT', 'ENETUNREACH', 'EHOSTUNREACH', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT', 'UND_ERR_SOCKET', 'UND_ERR_RES_CONTENT_LENGTH_MISMATCH']);
const PERMANENT = new Set(['ERR_INVALID_URL', 'ERR_INVALID_ARG_TYPE', 'ERR_TLS_CERT_ALTNAME_INVALID', 'CERT_HAS_EXPIRED', 'DEPTH_ZERO_SELF_SIGNED_CERT', 'SELF_SIGNED_CERT_IN_CHAIN', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY']);

function endpoint(url) {
  const parsed = new URL(url);
  return `${parsed.origin}${parsed.pathname}`;
}
function transport(error) {
  const chain = [];
  for (let e = error; e && chain.length < 5; e = e.cause) chain.push(e);
  // Only print known codes, not arbitrary cause messages (may contain URLs or secrets).
  const code = chain.map(e => e?.code).find(c => TRANSIENT.has(c) || PERMANENT.has(c));
  if (code) return { cause: code, retryable: TRANSIENT.has(code) };
  if (chain.some(e => e?.name === 'TimeoutError')) return { cause: 'TimeoutError', retryable: true };
  if (chain.some(e => e?.name === 'AbortError')) return { cause: 'AbortError', retryable: false };
  if (chain.some(e => e instanceof SyntaxError)) return { cause: 'invalid JSON response', retryable: false };
  if (chain.some(e => e instanceof TypeError && /^(fetch failed|terminated|network error)$/i.test(e.message))) return { cause: 'network/response transport failure (no recognized code)', retryable: true };
  return { cause: 'request failed (unrecognized error)', retryable: false };
}
function retryAfter(headers, now) {
  const raw = headers.get('retry-after');
  const retryMs = raw === null ? 0 : /^\d+$/.test(raw) ? Number(raw) * 1000 : Date.parse(raw) - now;
  const reset = headers.get('x-ratelimit-remaining') === '0' ? headers.get('x-ratelimit-reset') : null;
  const resetMs = reset && /^\d+$/.test(reset) ? Number(reset) * 1000 - now : 0;
  return Math.max(0, Number.isNaN(retryMs) ? 0 : retryMs, resetMs);
}
function diagnostic(message) {
  console.warn(message);
  if (process.env.UPSTREAM_FETCH_DIAGNOSTICS) {
    appendFileSync(process.env.UPSTREAM_FETCH_DIAGNOSTICS, JSON.stringify(message) + '\n');
  }
}
function failure(endpoint, status, cause, attempts) {
  const error = new Error(`Upstream GET ${endpoint}: ${status === null ? 'HTTP unavailable' : `HTTP ${status}`}; ${cause}; attempt ${attempts}/${ATTEMPTS}`);
  error.status = status;
  error.attempts = attempts;
  return error;
}

/** GET only; each attempt has a fresh timeout covering headers and body.
 * `read` consumes the body inside the retry boundary. 304 is opt-in. If the
 * server requests a delay beyond our budget, defer to the next scheduled run
 * rather than retrying sooner than requested. */
export async function fetchWithRetry(url, init = {}, options = {}) {
  const target = endpoint(url);
  if ((init.method ?? 'GET').toUpperCase() !== 'GET' || init.body != null) throw new Error('Upstream retry supports GET requests only');
  const { fetchImpl = globalThis.fetch, timeoutMs = 30_000, sleep = delay, random = Math.random, now = Date.now, read, acceptStatuses = [] } = options;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    let status = null, cause, retryable, requiredWait = 0;
    try {
      const timeout = AbortSignal.timeout(timeoutMs);
      const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
      const response = await fetchImpl(url, { ...init, signal });
      status = response.status;
      if (response.ok || acceptStatuses.includes(status)) {
        const data = read && status !== 304 ? await response[read]() : null;
        if (attempt > 1) diagnostic(`Upstream GET ${target}: HTTP ${status}; recovered on attempt ${attempt}/${ATTEMPTS}`);
        return read ? { response, data } : response;
      }
      let limited = status === 429 || (status === 403 && (response.headers.get('x-ratelimit-remaining') === '0' || response.headers.has('retry-after')));
      // GitHub secondary limits can return a bare 403 with only a message.
      // Inspect it solely for classification; never include it in diagnostics.
      if (!limited && status === 403 && new URL(url).hostname === 'api.github.com') {
        const body = await response.text();
        limited = /secondary rate limit|API rate limit exceeded/i.test(body);
      }
      retryable = limited || status === 408 || [500, 502, 503, 504].includes(status);
      cause = limited ? 'rate limited' : 'HTTP request rejected';
      requiredWait = retryAfter(response.headers, now());
      // GitHub secondary rate limits may provide no Retry-After.
      if (limited && requiredWait === 0) requiredWait = MAX_WAIT_MS;
      try { await response.body?.cancel(); } catch { /* do not mask status */ }
    } catch (error) {
      ({ cause, retryable } = transport(error));
      if (init.signal?.aborted) retryable = false;
    }
    const err = failure(target, status, cause, attempt);
    if (!retryable || attempt === ATTEMPTS || requiredWait > MAX_WAIT_MS || init.signal?.aborted) {
      if (requiredWait > MAX_WAIT_MS && retryable) err.message += '; server retry delay exceeds 60s budget; deferred';
      diagnostic(err.message);
      throw err;
    }
    const backoff = Math.round(1000 * 2 ** (attempt - 1) * (1 + random() * 0.5));
    const wait = Math.max(requiredWait, backoff);
    diagnostic(`${err.message}; retrying in ${wait}ms`);
    await sleep(wait, undefined, { signal: init.signal });
  }
  throw new Error('Unreachable upstream retry state');
}
