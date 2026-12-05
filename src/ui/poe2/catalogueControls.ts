import type { Poe2BuildArtifact } from '../../poe2/builds/catalogue.ts';
import { measuredPoe2Stages } from './stageMetrics.ts';

export const POE2_CATALOGUE_VIEWS = ['cards', 'list'] as const;
export type Poe2CatalogueView = (typeof POE2_CATALOGUE_VIEWS)[number];

/** Only Hit DPS is recorded for every verified PoE 2 guide. */
export const POE2_CATALOGUE_SORTS = ['dps'] as const;
export type Poe2CatalogueSort = (typeof POE2_CATALOGUE_SORTS)[number];

export type Poe2SortDirection = 'asc' | 'desc';

export interface Poe2CatalogueState {
  view: Poe2CatalogueView;
  sort: Poe2CatalogueSort;
  direction: Poe2SortDirection;
  /** Character classes; empty means every class. */
  classes: string[];
  /** Authored playstyle tag labels; empty means every tag. */
  tags: string[];
}

export const DEFAULT_POE2_CATALOGUE_STATE: Poe2CatalogueState = {
  view: 'cards',
  sort: 'dps',
  direction: 'desc',
  classes: [],
  tags: [],
};

/** The classes that actually have a verified guide, in stable order. */
export function poe2CatalogueClasses(builds: readonly Poe2BuildArtifact[]): string[] {
  return [...new Set(builds.map((build) => build.class))]
    .sort((a, b) => a.localeCompare(b));
}

/** Authored tag labels in stable order. Nothing is inferred from the class. */
export function poe2CatalogueTags(builds: readonly Poe2BuildArtifact[]): string[] {
  return [...new Set(builds.flatMap((build) =>
    (build.presentation?.tags ?? []).map((tag) => tag.label)))].sort((a, b) => a.localeCompare(b));
}

/** Within a facet it is multi-select (OR); an empty selection means every value. */
export function filterPoe2Builds(
  builds: readonly Poe2BuildArtifact[],
  state: Pick<Poe2CatalogueState, 'classes'> & Partial<Pick<Poe2CatalogueState, 'tags'>>,
): Poe2BuildArtifact[] {
  const selectedTags = state.tags ?? [];
  return builds.filter((build) => {
    const classesMatch = state.classes.length === 0 || state.classes.includes(build.class);
    const tags = (build.presentation?.tags ?? []).map((tag) => tag.label);
    const tagsMatch = selectedTags.length === 0 || selectedTags.some((tag) => tags.includes(tag));
    return classesMatch && tagsMatch;
  });
}

/**
 * The damage the order control sorts by: the highest measured Hit DPS across
 * the guide's code-matched checkpoints. A guide without a validated Hit DPS
 * measurement sorts as zero instead of borrowing a number.
 */
export function poe2CatalogueDps(build: Poe2BuildArtifact): number {
  return measuredPoe2Stages(build).reduce((best, stage) => Math.max(best, stage.dps), 0);
}

/** Ties fall back to the guide name so the same controls always order the page. */
export function sortPoe2Builds(
  builds: readonly Poe2BuildArtifact[],
  direction: Poe2SortDirection,
): Poe2BuildArtifact[] {
  return [...builds].sort((a, b) => {
    const damage = poe2CatalogueDps(a) - poe2CatalogueDps(b);
    if (damage !== 0) return direction === 'asc' ? damage : -damage;
    return a.name.localeCompare(b.name);
  });
}

export function poe2CatalogueDirectionLabel(direction: Poe2SortDirection): string {
  return direction === 'desc' ? 'Highest DPS first' : 'Lowest DPS first';
}

export function isDefaultPoe2CatalogueState(state: Poe2CatalogueState): boolean {
  return state.view === DEFAULT_POE2_CATALOGUE_STATE.view &&
    state.sort === DEFAULT_POE2_CATALOGUE_STATE.sort &&
    state.direction === DEFAULT_POE2_CATALOGUE_STATE.direction &&
    state.classes.length === 0 &&
    state.tags.length === 0;
}
