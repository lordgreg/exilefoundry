import type { Poe2StyleAction } from './types.ts';
import { allThemeStyleColors } from '../themes.ts';

/**
 * Exact style arguments recorded in standalone PoE 2 probe fixtures.
 * Applying a probed argument to another rule remains an offline assumption.
 */
export const POE2_CANDIDATE_APPEARANCES = [
  {
    id: 'teal-border',
    label: 'Teal border',
    styles: [{ action: 'SetBorderColor', values: [0, 240, 190, 255] }],
  },
  {
    id: 'green-border',
    label: 'Green border',
    styles: [{ action: 'SetBorderColor', values: [0, 255, 0, 255] }],
  },
  {
    id: 'blue-border',
    label: 'Blue border',
    styles: [{ action: 'SetBorderColor', values: [0, 0, 255, 255] }],
  },
  {
    id: 'teal-text',
    label: 'Teal text',
    styles: [{ action: 'SetTextColor', values: [0, 240, 190, 255] }],
  },
  {
    id: 'green-background',
    label: 'Green background',
    styles: [{ action: 'SetBackgroundColor', values: [0, 75, 30, 255] }],
  },
  {
    id: 'blue-background',
    label: 'Blue background',
    styles: [{ action: 'SetBackgroundColor', values: [0, 0, 255, 255] }],
  },
  {
    id: 'large-label',
    label: 'Large label (42)',
    styles: [{ action: 'SetFontSize', values: [42] }],
  },
  {
    id: 'alert-sound-3',
    label: 'Alert sound 3',
    styles: [{ action: 'PlayAlertSound', values: [3, 300] }],
  },
  {
    id: 'blue-effect',
    label: 'Blue effect',
    styles: [{ action: 'PlayEffect', values: ['Blue'] }],
  },
  {
    id: 'blue-diamond-minimap',
    label: 'Blue diamond minimap icon',
    styles: [{ action: 'MinimapIcon', values: [0, 'Blue', 'Diamond'] }],
  },
] as const satisfies readonly {
  id: string;
  label: string;
  styles: readonly Poe2StyleAction[];
}[];

export type Poe2CandidateAppearanceId =
  (typeof POE2_CANDIDATE_APPEARANCES)[number]['id'];

export const POE2_PROBED_STYLE_VARIANTS = new Set(
  POE2_CANDIDATE_APPEARANCES.flatMap(({ styles }) =>
    styles.map(({ action, values }) => `${action}:${values.join(',')}`),
  ),
);

/** PoE 1 palette directives for local-only PoE 2 theme rendering. */
export const POE2_THEME_STYLE_VARIANTS = new Set(
  allThemeStyleColors().flatMap((color) => {
    const rgba = [...color] as [number, number, number, number];
    return (['SetTextColor', 'SetBorderColor', 'SetBackgroundColor'] as const)
      .map((action) => `${action}:${rgba.join(',')}`);
  }),
);

export const POE2_CANDIDATE_STYLE_VARIANTS = new Set([
  ...POE2_PROBED_STYLE_VARIANTS,
  ...POE2_THEME_STYLE_VARIANTS,
]);

export function isPoe2CandidateAppearance(
  value: unknown,
): value is Poe2CandidateAppearanceId {
  return typeof value === 'string' &&
    POE2_CANDIDATE_APPEARANCES.some(({ id }) => id === value);
}

export function getPoe2CandidateAppearance(
  value: unknown,
): readonly Poe2StyleAction[] | undefined {
  return POE2_CANDIDATE_APPEARANCES.find(({ id }) => id === value)?.styles;
}
