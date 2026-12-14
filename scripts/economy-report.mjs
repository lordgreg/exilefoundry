// Run-local telemetry only: never included in the committed market snapshots.
import { readFile, writeFile } from 'node:fs/promises';

export function createMarketReport(game) {
  return {
    game, league: null, pricesRetrieved: null, changedPrices: null,
    addedPrices: null, removedPrices: null, changedTiers: null,
    freshness: 'unknown', snapshotDisposition: 'unavailable',
    snapshotFetchedAt: null, requests: [], error: null,
  };
}

// The unique groups may contain several uniques with the same base. Compare
// their maximum price per base, matching the metric used by the tier generator.
function priceMap(endpoint, body) {
  if (!body?.lines || endpoint === '/leagues') return null;
  if (endpoint.includes('/stash/current/currency/')) {
    return { unit: 'chaos', values: new Map(body.lines.map(line => [line.currencyTypeName, line.chaosEquivalent])) };
  }
  if (endpoint.includes('/stash/current/item/')) {
    const values = new Map();
    for (const line of body.lines) values.set(line.baseType, Math.max(values.get(line.baseType) ?? 0, line.chaosValue));
    return { unit: 'chaos', values };
  }
  // Exchange data uses units of core.primary; comparing different (or unknown)
  // primary currencies would confuse a change in units with a change in price.
  return { unit: body.core?.primary ?? null, values: new Map(body.lines.map(line => [line.id, line.primaryValue])) };
}

function comparePrices(endpoint, body, baseline, status) {
  const current = priceMap(endpoint, body);
  const previous = priceMap(endpoint, baseline);
  if (!current || !previous || (!current.unit && status !== 'revalidated') || current.unit !== previous.unit) return null;
  let changed = 0, added = 0, removed = 0;
  for (const [key, price] of current.values) {
    if (!previous.values.has(key)) added++;
    else if (price !== previous.values.get(key)) changed++;
  }
  for (const key of previous.values.keys()) if (!current.values.has(key)) removed++;
  return { changed, added, removed };
}

export function recordMarketRequest(report, endpoint, status, { body, baseline, cacheStoredAt = null, baselineStoredAt = null, error = null } = {}) {
  if (!report) return;
  const diff = comparePrices(endpoint, body, baseline, status);
  report.requests.push({
    endpoint, status, checkedAt: new Date().toISOString(), cacheStoredAt, baselineStoredAt,
    pricesRetrieved: endpoint !== '/leagues' && Array.isArray(body?.lines) ? body.lines.length : null,
    changedPrices: diff?.changed ?? null, addedPrices: diff?.added ?? null, removedPrices: diff?.removed ?? null,
    error,
  });
}

// Injected fetchers (fixtures/other callers) must not be reported as fresh API
// fetches or as cache hits. Only a cache-aware fetcher knows that information.
export async function fetchMarketRequest(report, fetchJson, endpoint, validate) {
  const count = report.requests.length;
  try {
    const body = await fetchJson(endpoint);
    validate(endpoint, body);
    if (report.requests.length === count) recordMarketRequest(report, endpoint, 'unknown', { body });
    return body;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (report.requests.length === count) recordMarketRequest(report, endpoint, 'failed', { error: message });
    throw error;
  }
}

export function finishMarketRequests(report, success) {
  const prices = report.requests.filter(request => request.endpoint !== '/leagues');
  const expected = report.game === 'poe1' ? 8 : 1;
  const sum = key => prices.length === expected && prices.every(request => typeof request[key] === 'number')
    ? prices.reduce((total, request) => total + request[key], 0) : null;
  for (const key of ['pricesRetrieved', 'changedPrices', 'addedPrices', 'removedPrices']) report[key] = sum(key);
  const statuses = new Set(report.requests.map(request => request.status));
  report.freshness = !success || statuses.has('failed') ? 'failed' : statuses.has('unknown') ? 'unknown'
    : statuses.size === 1 ? [...statuses][0] : 'mixed';
}

export function recordSnapshot(report, previous, current, changed) {
  report.snapshotDisposition = changed ? 'updated' : 'retained';
  report.snapshotFetchedAt = current.fetchedAt ?? null;
  // Treat another league or missing/corrupt previous tiers as incomparable.
  if (previous?.league?.id !== current.league.id || !previous.tiers ||
      Object.values(current.tiers).some(value => !value || typeof value !== 'object') ||
      Object.keys(current.tiers).some(category => !previous.tiers[category] ||
        typeof previous.tiers[category] !== 'object' || Array.isArray(previous.tiers[category]) ||
        Object.values(previous.tiers[category]).some(value => ![1, 2, 3].includes(value)))) return;
  report.changedTiers = Object.entries(current.tiers).reduce((total, [category, currentTiers]) => {
    const old = previous.tiers[category];
    return total + [...new Set([...Object.keys(old), ...Object.keys(currentTiers)])]
      .filter(name => old[name] !== currentTiers[name]).length;
  }, 0);
}

export async function priorSnapshot(report, outputPath) {
  const previous = await readFile(outputPath, 'utf8').then(JSON.parse).catch(() => null);
  if (previous?.schemaVersion === 1 && typeof previous.fetchedAt === 'string') {
    report.snapshotDisposition = 'retained-on-failure';
    report.snapshotFetchedAt = previous.fetchedAt;
  }
  return previous;
}

export function recordMarketFailure(report, error) {
  report.error = error instanceof Error ? error.message : String(error);
  finishMarketRequests(report, false);
}

export async function writeMarketReport(report, path = process.env.UPSTREAM_MARKET_REPORT) {
  if (path) await writeFile(path, `${JSON.stringify(report, null, 2)}\n`);
}
