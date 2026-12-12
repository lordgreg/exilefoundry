import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BUILDS } from './builds.ts';
import { POE2_GUIDES } from './poe2-guides.ts';
import { feedbackFetchedAt, getFeedback, type FeedbackGame } from './feedback.ts';
import type { FeedbackData } from '../core/feedback.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

function report(game: FeedbackGame): FeedbackData {
  return JSON.parse(
    readFileSync(resolve(root, `src/generated/${game}/feedback.json`), 'utf8'),
  ) as FeedbackData;
}

const cases: Array<{ game: FeedbackGame; ids: Set<string> }> = [
  { game: 'poe1', ids: new Set(BUILDS.map((build) => build.id)) },
  { game: 'poe2', ids: new Set(POE2_GUIDES.map((guide) => guide.id)) },
];

describe('baked feedback', () => {
  for (const { game, ids } of cases) {
    it(`${game} is a versioned report with a real timestamp`, () => {
      const data = report(game);
      expect(data.schemaVersion).toBe(1);
      expect(Number.isNaN(Date.parse(data.fetchedAt))).toBe(false);
      expect(feedbackFetchedAt(game)).toBe(data.fetchedAt);
    });

    it(`${game} maps every entry to a real build and a Discord post`, () => {
      for (const [id, entry] of Object.entries(report(game).builds)) {
        expect(ids.has(id), `${id} is not a compiled ${game} build`).toBe(true);
        expect(/^\d+$/.test(entry.thread), id).toBe(true);
        expect(/^\d+$/.test(entry.message), id).toBe(true);
        expect(entry.url, id).toMatch(
          new RegExp(`^https://discord\\.com/channels/\\d+/${entry.thread}$`),
        );
        expect(Number.isInteger(entry.up) && entry.up >= 0, id).toBe(true);
        expect(Number.isInteger(entry.down) && entry.down >= 0, id).toBe(true);
      }
    });

    it(`${game} returns nothing for a build without a thread`, () => {
      expect(getFeedback(game, 'not-a-build')).toBeUndefined();
      const first = Object.keys(report(game).builds)[0];
      if (first) expect(getFeedback(game, first)).toEqual(report(game).builds[first]);
    });
  }

  it('never leaks a PoE 1 entry into the PoE 2 report', () => {
    for (const id of Object.keys(report('poe1').builds)) {
      expect(getFeedback('poe2', id)).toBeUndefined();
    }
  });
});
