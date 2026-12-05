/**
 * Whether a build may be published, from the two systems that decide it:
 * a publishable guide and signed REVIEWED/VERIFIED editorial ratings. This is
 * not a rating and not a gate; it only says whether the catalogue may list the
 * build as verified. Measured performance, progression and checkpoint results
 * are evidence for the guide, not a publication prerequisite.
 */
import { ratingPublishBlockers, type BuildRatingEvidence } from './ratings.ts';

export interface PublishInput {
  /** The guide summary status: signed or auto-breadth may publish. */
  guideStatus?: string;
  records?: BuildRatingEvidence;
}

export function buildPublishStatus({
  guideStatus,
  records,
}: PublishInput): 'verified' | 'draft' {
  const guidePublishable =
    guideStatus !== undefined && ['signed', 'auto-breadth'].includes(guideStatus);
  const claimsSigned = records ? ratingPublishBlockers(records).length === 0 : true;
  return guidePublishable && claimsSigned ? 'verified' : 'draft';
}
