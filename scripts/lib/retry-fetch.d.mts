export interface RetryFetchOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  sleep?: (ms: number) => Promise<unknown>;
  random?: () => number;
  now?: () => number;
  acceptStatuses?: number[];
}
export function fetchWithRetry(url: string | URL, init: RequestInit | undefined, options: RetryFetchOptions & { read: 'text' }): Promise<{response: Response; data: string}>;
export function fetchWithRetry(url: string | URL, init: RequestInit | undefined, options: RetryFetchOptions & { read: 'json' }): Promise<{response: Response; data: unknown}>;
export function fetchWithRetry(url: string | URL, init: RequestInit | undefined, options: RetryFetchOptions & { read: 'arrayBuffer' }): Promise<{response: Response; data: ArrayBuffer}>;
export function fetchWithRetry(url: string | URL, init?: RequestInit, options?: RetryFetchOptions): Promise<Response>;
