import type { BuildChangelogEntry } from './types.ts';

/**
 * The guide header's update summary.
 *
 * Two dates, kept apart on purpose: `verified` is when Path of Building last
 * re-proved the numbers, `updated` is when the authored guide text last moved.
 * Collapsing them would claim a re-measurement that did not happen.
 */
export interface GuideUpdate {
  updated?: {
    /** ISO date of the newest changelog entry, e.g. 2026-11-27. */
    date: string;
    /** Display form, e.g. 27 Nov 2026. */
    label: string;
    /** Number of changelog entries, for "2 updates". */
    count: number;
  };
  verified?: {
    /** ISO date of the last verification, e.g. 2026-12-05. */
    date: string;
    /** Display form, e.g. 5 Dec 2026. */
    label: string;
  };
}

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/**
 * Formats an ISO date as `27 Nov 2026`.
 *
 * Parsed as text rather than through `Date`, so the build machine's timezone
 * cannot move a date by a day and the label is identical on every client.
 * Returns null for anything that is not a leading `YYYY-MM-DD`.
 */
export function formatGuideDate(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) return null;
  const [, year, month, day] = match;
  const name = MONTHS[Number(month) - 1];
  if (!name) return null;
  const dayOfMonth = Number(day);
  if (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31) return null;
  return `${dayOfMonth} ${name} ${year}`;
}

/**
 * What the guide header shows about freshness.
 *
 * "Updated" comes from the newest authored changelog entry, so it never claims
 * an edit that the changelog does not record. "Verified" comes from the
 * catalogue entry. Returns null when the guide has neither.
 */
export function guideUpdate({
  changelog,
  verifiedAt,
}: {
  changelog?: readonly BuildChangelogEntry[];
  verifiedAt?: string;
}): GuideUpdate | null {
  const summary: GuideUpdate = {};

  const entries = changelog ?? [];
  const newest = entries.at(-1);
  if (newest) {
    const label = formatGuideDate(newest.date);
    if (label) {
      summary.updated = { date: newest.date, label, count: entries.length };
    }
  }

  if (verifiedAt) {
    const label = formatGuideDate(verifiedAt);
    if (label) summary.verified = { date: verifiedAt, label };
  }

  return summary.updated || summary.verified ? summary : null;
}
