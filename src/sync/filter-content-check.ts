import { FILTER_FORMAT_VERSION } from '../core/filter/version.ts';
import { POE2_CANDIDATE_FORMAT_VERSION } from '../core/filter/poe2/starter.ts';
import type { GameId } from '../core/games/types.ts';
import { APP_VERSION } from '../version.ts';
import { filterUpdateKind, type FilterFileInfo } from './file-system.ts';

/** A guide revision can change its rules without changing its preset or app
 * version. Check same-version snapshots as well, but never downgrade a newer
 * release. */
export function filterNeedsContentCheck(
  file: Pick<
    FilterFileInfo,
    'appVersion' | 'presetVersion' | 'formatVersion'
  >,
  game: GameId,
  presetVersion: string,
): boolean {
  const format = game === 'poe2' ? POE2_CANDIDATE_FORMAT_VERSION : FILTER_FORMAT_VERSION;
  if ((file.formatVersion ?? 0) > format) return false;
  return Boolean(filterUpdateKind(file as FilterFileInfo, APP_VERSION, presetVersion)) ||
    (file.appVersion === APP_VERSION && file.presetVersion === presetVersion && file.formatVersion === format);
}
