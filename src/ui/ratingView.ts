import type { BuildMedal, BuildRatings } from '../core/builds/ratings.ts';

/**
 * The published validation page explains how editorial ratings are presented.
 */
export const RATING_METHODOLOGY_URL = '/docs/validation.html';

export interface RatingSource {
  ratings?: BuildRatings;
}

/**
 * Medal visibility is a presentation choice, not a publication gate. A build
 * without ratings has no medal to show.
 */
export function presentableMedal(
  source: RatingSource,
  medal: BuildMedal | undefined,
): BuildMedal | undefined {
  return source.ratings ? medal : undefined;
}
