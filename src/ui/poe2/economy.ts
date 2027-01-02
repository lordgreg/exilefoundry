import compiledEconomy from '../../generated/poe2/economy.json';

export interface Poe2EconomyCoverage {
  currency?: string;
  ritual?: string;
  primaryCurrency?: string;
}

export interface Poe2EconomySnapshot {
  schemaVersion: 1;
  league: { id: string; name: string };
  fetchedAt: string;
  source: string;
  coverage?: Poe2EconomyCoverage;
  tiers: {
    currency: Record<string, number>;
    ritual?: Record<string, number>;
  };
}

export interface Poe2EconomyFreshness {
  ageMs: number;
  ageLabel: string;
  stale: boolean;
  league: string;
  notice: string;
}

/** A daily refresh is expected; two missed days makes the snapshot visibly old. */
export const POE2_ECONOMY_STALE_MS = 48 * 60 * 60 * 1000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function validHttpSource(value: unknown): value is string {
  if (!isNonEmptyString(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * The PoE 2 economy artifact covers currency and Ritual Omen valuations.
 * Missing or malformed values are rejected instead of being interpreted as
 * free or zero-valued items.
 */
export function parsePoe2Economy(value: unknown): Poe2EconomySnapshot | null {
  if (!isRecord(value) || value.schemaVersion !== 1) return null;
  if (
    !isRecord(value.league) ||
    !isNonEmptyString(value.league.id) ||
    !isNonEmptyString(value.league.name) ||
    !isNonEmptyString(value.fetchedAt) ||
    !Number.isFinite(Date.parse(value.fetchedAt)) ||
    !validHttpSource(value.source) ||
    !isRecord(value.tiers) ||
    !isRecord(value.tiers.currency) ||
    (value.tiers.ritual !== undefined && !isRecord(value.tiers.ritual))
  ) {
    return null;
  }

  let coverage: Poe2EconomyCoverage | undefined;
  if (value.coverage !== undefined) {
    if (
      !isRecord(value.coverage) ||
      (value.coverage.currency !== undefined &&
        !isNonEmptyString(value.coverage.currency)) ||
      (value.coverage.ritual !== undefined &&
        !isNonEmptyString(value.coverage.ritual)) ||
      (value.coverage.primaryCurrency !== undefined &&
        !isNonEmptyString(value.coverage.primaryCurrency))
    ) {
      return null;
    }
    coverage = {
      ...(value.coverage.currency !== undefined
        ? { currency: value.coverage.currency }
        : {}),
      ...(value.coverage.ritual !== undefined
        ? { ritual: value.coverage.ritual }
        : {}),
      ...(value.coverage.primaryCurrency !== undefined
        ? { primaryCurrency: value.coverage.primaryCurrency }
        : {}),
    };
  }

  const parseTiers = (source: Record<string, unknown>) => {
    const tiers: Record<string, number> = {};
    for (const [name, tier] of Object.entries(source)) {
      if (
        !isNonEmptyString(name) ||
        typeof tier !== 'number' ||
        !Number.isFinite(tier) ||
        tier < 0
      ) {
        return null;
      }
      tiers[name] = tier;
    }
    return tiers;
  };
  const currency = parseTiers(value.tiers.currency);
  if (!currency || Object.keys(currency).length === 0) return null;
  const ritual = value.tiers.ritual !== undefined ? parseTiers(value.tiers.ritual) : undefined;
  if (ritual === null) return null;

  return {
    schemaVersion: 1,
    league: { id: value.league.id, name: value.league.name },
    fetchedAt: value.fetchedAt,
    source: value.source,
    ...(coverage ? { coverage } : {}),
    tiers: {
      currency,
      ...(ritual !== undefined ? { ritual } : {}),
    },
  };
}

function ageLabel(ageMs: number): string {
  const minutes = Math.floor(ageMs / 60_000);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

export function poe2EconomyFreshness(
  snapshot: Poe2EconomySnapshot,
  now = Date.now(),
): Poe2EconomyFreshness {
  const fetched = Date.parse(snapshot.fetchedAt);
  const ageMs = Math.max(0, now - fetched);
  const stale = ageMs > POE2_ECONOMY_STALE_MS;
  const relative = ageLabel(ageMs);
  const date = new Date(fetched).toISOString().slice(0, 10);
  const coverage = snapshot.coverage?.currency
    ? ` Coverage: ${snapshot.coverage.currency}.`
    : '';
  return {
    ageMs,
    ageLabel: relative,
    stale,
    league: snapshot.league.name,
    notice: `${stale ? 'Stale snapshot. ' : ''}Currency and Ritual Omen tiers from poe.ninja for ${snapshot.league.name} (snapshot captured ${date}, ${relative}).${coverage} Currency and Omens only; fragments, divination cards and uniques are not covered.`,
  };
}

/**
 * The committed PoE 2 economy snapshot; it is never used for PoE 1.
 * A malformed artifact degrades the panel instead of crashing the builder.
 */
export const POE2_ECONOMY: Poe2EconomySnapshot | null = parsePoe2Economy(compiledEconomy);
