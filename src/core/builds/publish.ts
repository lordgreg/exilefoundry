/**
 * Whether a build may be published: the guide must carry a publishable
 * signature state. This is not a rating and not a gate; measured performance,
 * progression and checkpoint results are evidence for the guide, not a
 * publication prerequisite.
 */
export interface PublishInput {
  /** The guide summary status: signed or auto-breadth may publish. */
  guideStatus?: string;
}

export function buildPublishStatus({ guideStatus }: PublishInput): 'verified' | 'draft' {
  return guideStatus !== undefined && ['signed', 'auto-breadth'].includes(guideStatus)
    ? 'verified'
    : 'draft';
}
