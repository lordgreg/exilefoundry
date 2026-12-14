import { createHash, randomUUID } from 'node:crypto';
import { mkdir, open, readFile, rename, unlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMarketReport, fetchMarketRequest, finishMarketRequests, priorSnapshot, recordMarketRequest, recordSnapshot, recordMarketFailure } from './economy-report.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const POE1_ECONOMY_OUTPUT = resolve(ROOT, 'src/generated/poe1/economy.json');
export const POE1_ECONOMY_CACHE = resolve(ROOT, process.env.ECONOMY_CACHE ?? '.cache/economy');
const KNOWN_BASE_TYPES = resolve(ROOT, 'src/core/data/known-base-types.json');
const API_BASE = 'https://poe.ninja/poe1/api/economy';
const TIMEOUT_MS = 15_000;
const ATTEMPTS = 3;
const UNIQUE_TYPES = ['UniqueWeapon', 'UniqueArmour', 'UniqueAccessory', 'UniqueFlask', 'UniqueJewel'];

// Curated floors: T1 always shows and T2 is a minimum, never a cap.
const STATIC_CURRENCY_T1 = [
  'Divine Orb', 'Eldritch Chaos Orb', 'Eldritch Exalted Orb',
  'Eldritch Orb of Annulment', 'Exalted Orb', 'Fracturing Orb',
  "Hinekora's Lock", 'Mirror of Kalandra', 'Sacred Orb',
];
const STATIC_CURRENCY_T2 = [
  'Ancient Orb', 'Blessed Orb', "Cartographer's Chisel", 'Chaos Orb',
  'Chromatic Orb', "Gemcutter's Prism", "Glassblower's Bauble",
  'Instilling Orb', 'Enkindling Orb', "Jeweller's Orb", 'Orb of Alchemy',
  'Orb of Alteration', 'Orb of Annulment', 'Orb of Binding', 'Orb of Chance',
  'Orb of Fusing', 'Orb of Regret', 'Orb of Scouring', 'Orb of Unmaking',
  'Prime Regrading Lens', 'Regal Orb', 'Secondary Regrading Lens',
  'Tailoring Orb', 'Tempering Orb', 'Vaal Orb',
];

export function cachePath(cacheDirectory, endpoint) {
  const hash = createHash('sha256').update(endpoint).digest('hex');
  return resolve(cacheDirectory, `${hash}.json`);
}

function isOverview(payload) {
  return Boolean(payload && Array.isArray(payload.lines));
}

function validateEndpoint(endpoint, body) {
  if (endpoint === '/leagues') {
    if (!Array.isArray(body) || body.length === 0) throw new Error('Invalid PoE 1 league registry');
    const ids = new Set();
    for (const league of body) {
      if (!league || typeof league.id !== 'string' || !league.id.trim() ||
          typeof league.name !== 'string' || !league.name.trim() || ids.has(league.id)) {
        throw new Error('Invalid PoE 1 league registry');
      }
      ids.add(league.id);
    }
    return;
  }
  if (!endpoint.startsWith('/stash/current/') && !endpoint.startsWith('/exchange/current/')) {
    throw new Error(`Unsupported PoE 1 economy endpoint: ${endpoint}`);
  }
  if (!isOverview(body)) throw new Error(`Invalid economy overview: ${endpoint}`);
  if (body.lines.length === 0) throw new Error(`Empty economy overview: ${endpoint}`);

  if (endpoint.includes('DivinationCard')) {
    if (!Array.isArray(body.items) || body.items.length === 0) {
      throw new Error(`Invalid or empty divination-card descriptors: ${endpoint}`);
    }
    const itemIds = new Set();
    for (const item of body.items) {
      if (!item || typeof item.id !== 'string' || !item.id.trim() ||
          typeof item.name !== 'string' || !item.name.trim() || itemIds.has(item.id)) {
        throw new Error(`Invalid or duplicate divination-card descriptor: ${endpoint}`);
      }
      itemIds.add(item.id);
    }
    const lineIds = new Set();
    for (const line of body.lines) {
      if (!line || typeof line.id !== 'string' || !line.id.trim() ||
          !itemIds.has(line.id) || lineIds.has(line.id) ||
          !Number.isFinite(line.primaryValue) || line.primaryValue < 0) {
        throw new Error(`Invalid or incomplete divination-card valuation: ${endpoint}`);
      }
      lineIds.add(line.id);
    }
    return;
  }

  if (endpoint.includes('/stash/current/currency/')) {
    const names = new Set();
    for (const line of body.lines) {
      if (!line || typeof line.currencyTypeName !== 'string' ||
          !line.currencyTypeName.trim() || names.has(line.currencyTypeName) ||
          !Number.isFinite(line.chaosEquivalent) || line.chaosEquivalent < 0) {
        throw new Error(`Invalid or incomplete currency valuation: ${endpoint}`);
      }
      names.add(line.currencyTypeName);
    }
  } else {
    for (const line of body.lines) {
      if (!line || typeof line.baseType !== 'string' || !line.baseType.trim() ||
          !Number.isFinite(line.chaosValue) || line.chaosValue < 0) {
        throw new Error(`Invalid or incomplete unique valuation: ${endpoint}`);
      }
    }
  }

  if (endpoint.includes('type=Currency') &&
      !body.lines.some((line) => line?.currencyTypeName === 'Divine Orb' &&
        Number.isFinite(line.chaosEquivalent) && line.chaosEquivalent > 0)) {
    throw new Error(`Currency overview has no valid Divine Orb anchor: ${endpoint}`);
  }
}

export function createCachedFetcher({
  cacheDirectory = POE1_ECONOMY_CACHE,
  fetchImpl = fetch,
  userAgent = 'ExileFoundry economy refresh (+https://exilefoundry.app)',
  report,
} = {}) {
  return async (endpoint) => {
    const path = cachePath(cacheDirectory, endpoint);
    const cache = await readFile(path, 'utf8').then(JSON.parse).catch(() => null);
    let cachedValid = false;
    if (cache?.endpoint === endpoint && typeof cache.etag === 'string') {
      try {
        validateEndpoint(endpoint, cache.body);
        cachedValid = true;
      } catch {
        cachedValid = false;
      }
    }
    const headers = { accept: 'application/json', 'user-agent': userAgent };
    if (cachedValid) headers['if-none-match'] = cache.etag;
    let response;
    for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
      try {
        response = await fetchImpl(`${API_BASE}${endpoint}`, {
          headers,
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        break;
      } catch (error) {
        if (attempt === ATTEMPTS) throw new Error(`${endpoint}: ${error.message}`);
        await new Promise((resolveDelay) => setTimeout(resolveDelay, 500 * 2 ** (attempt - 1)));
      }
    }
    if (response.status === 304) {
      if (!cachedValid) throw new Error(`${endpoint}: HTTP 304 without a valid matching cache entry`);
      recordMarketRequest(report, endpoint, 'revalidated', { body: cache.body, baseline: cache.body,
        cacheStoredAt: cache.storedAt ?? null, baselineStoredAt: cache.storedAt ?? null });
      return cache.body;
    }
    if (!response.ok) throw new Error(`${endpoint}: HTTP ${response.status} ${response.statusText}`);
    const body = await response.json();
    validateEndpoint(endpoint, body);
    const etag = response.headers.get('etag');
    const storedAt = etag ? new Date().toISOString() : null;
    if (etag) {
      await atomicWrite(path, JSON.stringify({ endpoint, etag, body, storedAt }));
    }
    recordMarketRequest(report, endpoint, 'fresh', { body, baseline: cachedValid ? cache.body : undefined,
      cacheStoredAt: storedAt, baselineStoredAt: cachedValid ? cache.storedAt ?? null : null });
    return body;
  };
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

export function currencyTier(value, divineChaos) {
  if (!Number.isFinite(value) || value < 0 ||
      !Number.isFinite(divineChaos) || divineChaos <= 0) {
    throw new Error('Invalid economy value or Divine Orb anchor');
  }
  if (value >= divineChaos) return 1;
  if (value >= 10) return 2;
  return 3;
}

export function uniqueBaseTier(value, divineChaos) {
  if (!Number.isFinite(value) || value < 0 ||
      !Number.isFinite(divineChaos) || divineChaos <= 0) {
    throw new Error('Invalid unique value or Divine Orb anchor');
  }
  if (value >= divineChaos * 10) return 1;
  if (value >= divineChaos * 2) return 2;
  return 3;
}

function sorted(entries) {
  return Object.fromEntries(Object.entries(entries).sort(([a], [b]) => a.localeCompare(b)));
}

function expectLines(payload, label) {
  if (!isOverview(payload)) throw new Error(`${label}: expected an overview with lines`);
  return payload.lines;
}

export function calculatePoe1Tiers({
  currency,
  fragments,
  divination,
  uniqueGroups,
  knownNames,
}) {
  const known = knownNames instanceof Set ? knownNames : new Set(knownNames);
  const currencyLines = expectLines(currency, 'currency');
  const fragmentLines = expectLines(fragments, 'fragments');
  const divinationLines = expectLines(divination, 'divination');
  if (!Array.isArray(divination.items)) throw new Error('divination: expected item descriptors');
  if (!Array.isArray(uniqueGroups) || uniqueGroups.length !== UNIQUE_TYPES.length) {
    throw new Error('unique: expected one overview for each supported unique item type');
  }
  const divineChaos = currencyLines.find((line) => line?.currencyTypeName === 'Divine Orb')?.chaosEquivalent;
  if (!Number.isFinite(divineChaos) || divineChaos <= 0) {
    throw new Error(`Divine Orb price looks wrong: ${divineChaos}`);
  }

  const currencyTiers = {};
  for (const line of currencyLines) {
    if (line?.currencyTypeName && known.has(line.currencyTypeName) &&
        Number.isFinite(line.chaosEquivalent) && line.chaosEquivalent >= 0) {
      currencyTiers[line.currencyTypeName] = currencyTier(line.chaosEquivalent, divineChaos);
    }
  }
  for (const name of STATIC_CURRENCY_T1) currencyTiers[name] = 1;
  for (const name of STATIC_CURRENCY_T2) {
    if (currencyTiers[name] === undefined || currencyTiers[name] > 2) currencyTiers[name] = 2;
  }

  const fragmentTiers = {};
  for (const line of fragmentLines) {
    if (line?.currencyTypeName && known.has(line.currencyTypeName) &&
        Number.isFinite(line.chaosEquivalent) && line.chaosEquivalent >= 0) {
      fragmentTiers[line.currencyTypeName] = currencyTier(line.chaosEquivalent, divineChaos);
    }
  }

  const divinationNames = new Map(divination.items.map((item) => [item?.id, item?.name]));
  const divinationTiers = {};
  for (const line of divinationLines) {
    const name = divinationNames.get(line?.id);
    if (name && known.has(name) && Number.isFinite(line.primaryValue) && line.primaryValue >= 0) {
      divinationTiers[name] = currencyTier(line.primaryValue, divineChaos);
    }
  }

  const uniqueBaseValues = new Map();
  for (const group of uniqueGroups) {
    for (const line of expectLines(group, 'unique')) {
      if (line?.baseType && known.has(line.baseType) &&
          Number.isFinite(line.chaosValue) && line.chaosValue >= 0) {
        uniqueBaseValues.set(line.baseType, Math.max(
          uniqueBaseValues.get(line.baseType) ?? 0,
          line.chaosValue,
        ));
      }
    }
  }
  const uniqueBaseTiers = {};
  for (const [baseType, value] of uniqueBaseValues) {
    uniqueBaseTiers[baseType] = uniqueBaseTier(value, divineChaos);
  }

  return {
    divineChaos,
    tiers: {
      currency: sorted(currencyTiers),
      fragment: sorted(fragmentTiers),
      divination: sorted(divinationTiers),
      uniqueBase: sorted(uniqueBaseTiers),
    },
  };
}

async function loadKnownNames(path = KNOWN_BASE_TYPES) {
  const parsed = JSON.parse(await readFile(path, 'utf8'));
  if (!Array.isArray(parsed.names) || parsed.names.some((name) => typeof name !== 'string')) {
    throw new Error('Known base type registry is invalid');
  }
  return new Set(parsed.names);
}

export async function refreshPoe1Economy({
  outputPath = POE1_ECONOMY_OUTPUT,
  knownNames,
  knownNamesPath = KNOWN_BASE_TYPES,
  report = createMarketReport('poe1'),
  fetchJson = createCachedFetcher({ report }),
  fetchedAt = new Date().toISOString(),
} = {}) {
  const previous = await priorSnapshot(report, outputPath);
  try {
    const leagues = await fetchMarketRequest(report, fetchJson, '/leagues', validateEndpoint);
    const league = leagues[0];
    if (!league) throw new Error('No economy leagues returned');
    report.league = { id: league.id, name: league.name };
    const query = `?league=${encodeURIComponent(league.id)}`;
    const endpoints = [
      `/stash/current/currency/overview${query}&type=Currency`,
      `/stash/current/currency/overview${query}&type=Fragment`,
      `/exchange/current/overview${query}&type=DivinationCard`,
      ...UNIQUE_TYPES.map((type) => `/stash/current/item/overview${query}&type=${type}`),
    ];

    // Keep requests sequential: the daily refresh needs few calls and this avoids
    // bursts against the documented API. Conditional ETags suppress unchanged bodies.
    const payloads = [];
    for (const endpoint of endpoints) {
      const payload = await fetchMarketRequest(report, fetchJson, endpoint, validateEndpoint);
      payloads.push(payload);
    }
    const [currencyPayload, fragmentPayload, divinationPayload, ...uniquePayloads] = payloads;
    const calculated = calculatePoe1Tiers({
      currency: currencyPayload,
      fragments: fragmentPayload,
      divination: divinationPayload,
      uniqueGroups: uniquePayloads,
      knownNames: knownNames ?? await loadKnownNames(knownNamesPath),
    });
    const snapshot = {
      schemaVersion: 1,
      league: { id: league.id, name: league.name },
      fetchedAt,
      source: 'https://poe.ninja/poe1/economy',
      divineChaos: calculated.divineChaos,
      tiers: calculated.tiers,
    };

    if (previous?.schemaVersion === snapshot.schemaVersion &&
        previous?.source === snapshot.source &&
        previous?.league?.id === league.id &&
        previous?.league?.name === league.name &&
        previous?.divineChaos === snapshot.divineChaos &&
        JSON.stringify(previous.tiers) === JSON.stringify(snapshot.tiers)) {
      // fetchedAt records when this committed snapshot last changed. Ignoring a
      // timestamp-only refresh avoids daily data PRs; meaningful source metadata
      // changes (league name or Divine anchor) still produce a fresh snapshot.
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

export const POE1_UNIQUE_TYPES = UNIQUE_TYPES;
