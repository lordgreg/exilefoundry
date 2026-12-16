import type { StepRoute } from './tree-route.ts';

export interface NotableRef {
  id: number;
  name: string;
}

export interface NotableProgressStep {
  /** Notables allocated at this step, in tree order (used when no route ranks them). */
  notables: readonly NotableRef[];
  /** Route that orders the notables first picked at this step. */
  route?: StepRoute;
}

export interface NotableProgressEntry extends NotableRef {
  /** True when this notable is first picked at the last step in the input. */
  addedNow: boolean;
}

/**
 * Every notable picked from the first step through the displayed step, in the
 * order it was taken. The first allocation, which has no route from a previous
 * tree, falls back to the step's own notable order.
 */
export function notableProgression(
  steps: readonly NotableProgressStep[],
): NotableProgressEntry[] {
  const entries: NotableProgressEntry[] = [];
  const seen = new Set<number>();
  const add = (notable: NotableRef, addedNow: boolean) => {
    if (seen.has(notable.id)) return;
    seen.add(notable.id);
    entries.push({ id: notable.id, name: notable.name, addedNow });
  };

  steps.forEach((step, index) => {
    const addedNow = index === steps.length - 1;
    const ranked = [...(step.route?.limbs ?? [])]
      .filter((limb) => limb.payoff !== null)
      .sort((a, b) =>
        (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER));
    for (const limb of ranked) {
      add(limb.payoff!, addedNow);
    }
    for (const notable of step.notables) {
      add(notable, addedNow);
    }
  });

  return entries;
}
