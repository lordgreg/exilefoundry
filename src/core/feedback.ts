/**
 * Visitor feedback on a build guide, collected in the community Discord.
 *
 * The site is static and makes no runtime network calls, so votes live on a
 * per-build post in the `#build-feedback` forum channel and a scheduled Action
 * bakes the counts into `src/generated/<game>/feedback.json`. This module owns the
 * baked-data contract; `src/core/discord.ts` owns the post text and reaction
 * counting.
 */

export interface FeedbackCounts {
  up: number;
  down: number;
}

export interface BuildFeedback extends FeedbackCounts {
  /** The forum post the votes live on. */
  thread: string;
  /** The starter message the reactions are attached to. */
  message: string;
  /** Public thread URL, so the page never has to construct it. */
  url: string;
}

export interface FeedbackData {
  schemaVersion: 1;
  /** When the counts last changed, not when the Action last ran. */
  fetchedAt: string;
  builds: Record<string, BuildFeedback>;
}
