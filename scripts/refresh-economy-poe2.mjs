#!/usr/bin/env node
/**
 * PoE 2-only poe.ninja economy snapshot bootstrap.
 *
 * Covers the observed PoE 2 exchange overview endpoints: Currency, Ritual,
 * Abyss, Breach, Delirium and Expedition. PoE 2 stash overview routes were not
 * available and must not be guessed.
 */
import { mkdir, open, readFile, rename, unlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { createHash } from 'node:crypto';
import { parse } from 'yaml';
import { createMarketReport, fetchMarketRequest, finishMarketRequests, priorSnapshot, recordMarketRequest, recordSnapshot, recordMarketFailure, writeMarketReport } from './economy-report.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'src/generated/poe2/economy.json');
const REGISTRY = resolve(ROOT, 'src/core/data/poe2-registry.json');
const ITEMS = resolve(ROOT, 'src/generated/poe2/items.json');
const LEAGUE_CONFIG = resolve(ROOT, 'src/presets/poe2/league.yaml');
const BASE = 'https://poe.ninja/poe2/api/economy';
const CACHE = resolve(ROOT, '.cache/poe2-economy');
const LEAGUE_ID = process.env.POE2_LEAGUE;
const TIMEOUT_MS = 15_000;
export const POE2_EXCHANGE_TYPES = ['Currency', 'Ritual', 'Abyss', 'Breach', 'Delirium', 'Expedition'];

async function loadKnownNames(path = REGISTRY, itemsPath = ITEMS) {
  const parsed = JSON.parse(await readFile(path, 'utf8'));
  if (!Array.isArray(parsed.bases) || parsed.bases.some((name) => typeof name !== 'string')) {
    throw new Error('PoE 2 filter registry is invalid');
  }
  const items = JSON.parse(await readFile(itemsPath, 'utf8'));
  if (!items || typeof items.bases !== 'object' || items.bases === null) {
    throw new Error('PoE 2 item data is invalid');
  }
  return new Set([...parsed.bases, ...Object.keys(items.bases)]);
}

export function validateExchangeOverview(payload, { requirePrimaryAnchor = false } = {}) {
  if (!payload || !Array.isArray(payload.items) || !Array.isArray(payload.lines) ||
      !payload.core || typeof payload.core !== 'object' ||
      !payload.core.rates || typeof payload.core.rates !== 'object' ||
      !Object.keys(payload.core.rates).length ||
      Object.values(payload.core.rates).some((rate) => !Number.isFinite(rate) || rate <= 0)) {
    throw new Error('Currency overview missing core, items, or lines');
  }
  const primary = payload.core.primary;
  if (typeof primary !== 'string' || !primary.trim()) {
    throw new Error('Currency overview has no primary currency');
  }
  if (requirePrimaryAnchor) {
    const anchor = payload.lines.find((line) => line.id === primary);
    if (!Number.isFinite(anchor?.primaryValue) || anchor.primaryValue !== 1) {
      throw new Error('Currency overview has no finite positive primary-currency anchor');
    }
  }
  if (!payload.items.length || !payload.lines.length) throw new Error('Currency overview is empty');
  const items = new Map();
  for (const item of payload.items) {
    if (!item || typeof item.id !== 'string' || !item.id.trim() ||
        typeof item.name !== 'string' || !item.name.trim() ||
        items.has(item.id)) throw new Error('Invalid or duplicate Currency item descriptor');
    items.set(item.id, item);
  }
  const lineIds = new Set();
  const values = new Map();
  for (const line of payload.lines) {
    if (!line || typeof line.id !== 'string' || !line.id.trim() ||
        lineIds.has(line.id)) throw new Error('Invalid or duplicate Currency valuation line');
    lineIds.add(line.id);
    const item = items.get(line.id);
    if (!item || !Number.isFinite(line.primaryValue) || line.primaryValue < 0) {
      throw new Error(`Invalid Currency valuation for ${line.id ?? '(missing id)'}`);
    }
    if (values.has(item.name)) throw new Error(`Duplicate Currency name: ${item.name}`);
    // primaryValue is expressed in core.primary units. The API identifies
    // that primary item with value exactly 1; retain values in that unit.
    values.set(item.name, line.primaryValue);
  }
  if (lineIds.size !== items.size || [...items.keys()].some((id) => !lineIds.has(id))) {
    throw new Error('Currency overview has unmatched descriptors and valuation lines');
  }
  return { primary, values };
}

export function validateOverview(payload) {
  return validateExchangeOverview(payload, { requirePrimaryAnchor: true });
}

export function validateLeagues(leagues) {
  const ids = new Set();
  if (!Array.isArray(leagues) || !leagues.length || !leagues.every((entry) => {
    if (!entry || typeof entry.id !== 'string' || !entry.id.trim() ||
        typeof entry.name !== 'string' || !entry.name.trim() || ids.has(entry.id)) return false;
    ids.add(entry.id);
    return true;
  })) throw new Error('Invalid PoE 2 league registry');
  return leagues;
}

export function buildSnapshot(league, payload, fetchedAt, knownNames, extras = {}) {
  const { primary, values } = validateOverview(payload);
  // The filter registry and pinned item data are the BaseType safety net: a
  // valuation for a name they do not know can never be emitted.
  const known = knownNames ? new Set(knownNames) : null;
  const toTiers = (entries) => Object.fromEntries([...entries]
    .filter(([name]) => !known || known.has(name))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, value]) => [name, value >= 1 ? 1 : value >= 0.1 ? 2 : 3]));
  const coverage = { currency: 'exchange/current/overview', primaryCurrency: primary };
  const tiers = { currency: toTiers(values) };
  for (const [type, extraPayload] of Object.entries(extras)) {
    if (!extraPayload) continue;
    const overview = validateExchangeOverview(extraPayload, { requirePrimaryAnchor: false });
    const category = type.toLowerCase();
    coverage[category] = `exchange/current/overview?type=${type}`;
    tiers[category] = toTiers(overview.values);
  }
  return {
    schemaVersion: 1,
    league: { id: league.id, name: league.name },
    fetchedAt,
    source: 'https://poe.ninja/poe2/economy',
    coverage,
    tiers,
  };
}

export function cachePath(cacheDirectory, endpoint) {
  const key = createHash('sha256').update(endpoint).digest('hex');
  return resolve(cacheDirectory, `${key}.json`);
}

export function createCachedFetcher({ cacheDirectory = CACHE, fetchImpl = fetch, report } = {}) {
  return async (path) => {
    const cacheFile = cachePath(cacheDirectory, path);
    const cache = await readFile(cacheFile, 'utf8').then(JSON.parse).catch(() => null);
    const validCache = cache?.endpoint === path && typeof cache.etag === 'string' &&
      validateCachedBody(path, cache.body);
    const headers = {
      accept: 'application/json',
      'user-agent': 'ExileFoundry economy refresh (+https://exilefoundry.app)',
    };
    if (validCache) headers['if-none-match'] = cache.etag;
    const response = await fetchImpl(`${BASE}${path}`, {
      headers,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 304) {
      if (!validCache) throw new Error(`${path}: HTTP 304 without a valid matching cache entry`);
      recordMarketRequest(report, path, 'revalidated', { body: cache.body, baseline: cache.body,
        cacheStoredAt: cache.storedAt ?? null, baselineStoredAt: cache.storedAt ?? null });
      return cache.body;
    }
    if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
    const body = await response.json();
    validateResponse(path, body);
    const etag = response.headers.get('etag');
    const storedAt = etag ? new Date().toISOString() : null;
    if (etag) {
      await atomicWrite(cacheFile, JSON.stringify({ endpoint: path, etag, body, storedAt }));
    }
    recordMarketRequest(report, path, 'fresh', { body, baseline: validCache ? cache.body : undefined,
      cacheStoredAt: storedAt, baselineStoredAt: validCache ? cache.storedAt ?? null : null });
    return body;
  };
}

function validateResponse(path, body) {
  if (path === '/leagues') validateLeagues(body);
  else if (path.startsWith('/exchange/current/overview?')) {
    validateExchangeOverview(body, {
      requirePrimaryAnchor: path.includes('type=Currency'),
    });
  } else throw new Error(`Unsupported PoE 2 economy endpoint: ${path}`);
}

function validateCachedBody(path, body) {
  try {
    validateResponse(path, body);
    return true;
  } catch {
    return false;
  }
}

export async function atomicWrite(path, contents) {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.${randomUUID()}.tmp`;
  let handle;
  let ownsTemporary = false;
  try {
    handle = await open(temporary, 'wx');
    ownsTemporary = true;
    await handle.writeFile(contents);
    await handle.close();
    handle = undefined;
    await rename(temporary, path);
  } catch (error) {
    await handle?.close().catch(() => {});
    if (ownsTemporary) await unlink(temporary).catch(() => {});
    throw error;
  }
}

// Match the slug convention used by refresh-league-poe2.mjs. Never use
// poe.ninja registry order: Standard, Hardcore and other leagues may coexist.
const leagueSlug = (value) => value.trim().replace(/\s+league$/i, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

async function resolveLeague(leagues, leagueId, leagueConfigPath) {
  // A nonempty override remains an exact, case-sensitive provider ID.
  if (typeof leagueId === 'string' && leagueId.trim()) {
    const league = leagues.find((entry) => entry.id === leagueId.trim());
    if (!league) throw new Error(`Override PoE 2 league not returned: ${leagueId}`);
    return league;
  }

  const config = parse(await readFile(leagueConfigPath, 'utf8'));
  if (config?.schemaVersion !== 1 || config.game !== 'poe2' ||
      typeof config.league !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(config.league)) {
    throw new Error('Invalid PoE 2 league configuration');
  }
  const matches = leagues.filter(({ id, name }) =>
    leagueSlug(id) === config.league || leagueSlug(name) === config.league);
  if (matches.length !== 1) {
    throw new Error(`Expected one poe.ninja match for configured PoE 2 league "${config.league}", found ${matches.length}`);
  }
  return matches[0];
}

export async function refresh({ leagueId, leagueConfigPath = LEAGUE_CONFIG, outputPath, report = createMarketReport('poe2'), fetchJson = createCachedFetcher({ report }), fetchedAt = new Date().toISOString() }) {
  const previous = await priorSnapshot(report, outputPath);
  try {
    const leagues = await fetchMarketRequest(report, fetchJson, '/leagues', validateResponse);
    const league = await resolveLeague(leagues, leagueId, leagueConfigPath);
    report.league = { id: league.id, name: league.name };
    const query = `?league=${encodeURIComponent(league.id)}`;
    const payloads = {};
    for (const type of POE2_EXCHANGE_TYPES) {
      payloads[type] = await fetchMarketRequest(
        report,
        fetchJson,
        `/exchange/current/overview${query}&type=${type}`,
        validateResponse,
      );
    }
    const extras = Object.fromEntries(
      POE2_EXCHANGE_TYPES.slice(1).map((type) => [type, payloads[type]]),
    );
    const snapshot = buildSnapshot(
      league,
      payloads.Currency,
      fetchedAt,
      await loadKnownNames(),
      extras,
    );

    // Preserve the last successful snapshot when the league and valuations match.
    if (previous?.league?.id === league.id &&
        previous?.league?.name === league.name &&
        JSON.stringify(previous.tiers) === JSON.stringify(snapshot.tiers) &&
        JSON.stringify(previous.coverage) === JSON.stringify(snapshot.coverage)) {
      recordSnapshot(report, previous, previous, false);
      finishMarketRequests(report, true);
      return { changed: false, snapshot: previous, report };
    }
    await atomicWrite(outputPath, `${JSON.stringify(snapshot, null, 2)}\n`);
    recordSnapshot(report, previous, snapshot, true);
    finishMarketRequests(report, true);
    return { changed: true, snapshot, report };
  } catch (error) {
    recordMarketFailure(report, error);
    throw error;
  }
}

async function main() {
  const report = createMarketReport('poe2');
  let result;
  try {
    result = await refresh({ leagueId: LEAGUE_ID, outputPath: OUT, report });
  } finally {
    await writeMarketReport(report);
  }
  if (!result.changed) {
    console.log('No tier changes; PoE 2 snapshot left untouched.');
    return;
  }
  const { snapshot } = result;
  const counts = Object.entries(snapshot.tiers)
    .map(([category, tiers]) => `${Object.keys(tiers).length} ${category}`)
    .join(', ');
  console.log(`Wrote PoE 2 ${snapshot.league.name} economy snapshot (${counts}).`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
