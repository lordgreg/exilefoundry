export interface RetryPolicy {
  readonly maxAttempts: number;
  readonly maxDelayMs: number;
  readonly baseDelayMs: number;
}

export interface RetryMetadata {
  readonly retryable: boolean;
  readonly retryAfterMs?: number;
  readonly terminalKind?: 'validation' | 'license';
}

export interface RetryDecision {
  readonly retry: boolean;
  readonly delayMs: number;
}

/** Pure bounded retry decision. The caller owns waiting and retryability classification. */
export function decideRetry(
  failedAttempt: number,
  metadata: RetryMetadata,
  policy: RetryPolicy,
): RetryDecision {
  if (!Number.isInteger(policy.maxAttempts) || policy.maxAttempts < 1 ||
      !Number.isFinite(policy.maxDelayMs) || policy.maxDelayMs < 0 ||
      !Number.isFinite(policy.baseDelayMs) || policy.baseDelayMs < 0) {
    throw new Error('Invalid retry policy');
  }
  if (!Number.isInteger(failedAttempt) || failedAttempt < 1) throw new Error('failedAttempt must be positive');
  if (!metadata.retryable || metadata.terminalKind || failedAttempt >= policy.maxAttempts) {
    return { retry: false, delayMs: 0 };
  }
  const exponential = Math.min(policy.maxDelayMs, policy.baseDelayMs * 2 ** (failedAttempt - 1));
  const requested = metadata.retryAfterMs;
  const delayMs = Number.isFinite(requested) && requested! >= 0
    ? Math.min(policy.maxDelayMs, requested!)
    : exponential;
  return { retry: true, delayMs };
}
