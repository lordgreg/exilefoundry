import poe1 from '../generated/poe1/feedback.json';
import poe2 from '../generated/poe2/feedback.json';
import type { BuildFeedback, FeedbackData } from '../core/feedback.ts';

/**
 * The baked visitor feedback, one report per game. Reactions in the community
 * Discord are fetched by the daily `feedback` Action and committed, so each page
 * reads counts from the same offline bundle as the rest of its build data.
 */
export type FeedbackGame = 'poe1' | 'poe2';

const reports: Record<FeedbackGame, FeedbackData> = {
  poe1: poe1 as unknown as FeedbackData,
  poe2: poe2 as unknown as FeedbackData,
};

/** When the counts last changed; a quiet day does not move it. */
export function feedbackFetchedAt(game: FeedbackGame): string {
  return reports[game].fetchedAt;
}

export function getFeedback(
  game: FeedbackGame,
  buildId: string,
): BuildFeedback | undefined {
  return reports[game].builds[buildId];
}
