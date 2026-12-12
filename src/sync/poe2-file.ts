import type { GameId } from '../core/games/types.ts';
import {
  isOwnedFilterFile,
  parseFilterHeader,
  sameFileName,
  type FilterFileInfo,
} from './file-system.ts';
import { poe2FilterPathHint, type Platform } from './platform.ts';
import { POE2_FILTER_PREFIX } from '../core/site.ts';

/** PoE 2 filters never share the PoE 1 namespace. */
export { POE2_FILTER_PREFIX };

/**
 * Portable, lowercase slug. It cannot contain a separator, wildcard, colon
 * (NTFS ADS), angle bracket, pipe, quote, trailing dot/space or backup suffix.
 * Only the current prefix is accepted for writes; legacy prefixes are handled
 * by the file system layer's ownership checks.
 */
const POE2_FILE_NAME = new RegExp(
  `^${POE2_FILTER_PREFIX}[a-z0-9]+(?:-[a-z0-9]+)*\\.filter$`,
);

const VALIDATED = Symbol('validated PoE 2 artifact');

/**
 * A PoE 2 filter artifact whose *file ownership* metadata is consistent:
 * portable name, leading ExileFoundry header, explicit `# Game: poe2` and
 * matching app/preset/format values.
 *
 * This is deliberately not the compiler's grammar check. `compiled` may only
 * be set after the PoE 2 compiler has completed a successful validation pass;
 * build one with `validatePoe2ArtifactOwnership` only from that output.
 */
export interface ValidatedPoe2Artifact {
  readonly [VALIDATED]: true;
  readonly compiled: true;
  readonly game: 'poe2';
  readonly fileName: string;
  readonly text: string;
  readonly appVersion: string;
  readonly presetVersion: string;
  readonly formatVersion: number;
}

/** What a compiler hands to the PoE 2 save controls before file validation. */
export interface Poe2ArtifactCandidate {
  /** Set only after the PoE 2 compiler passes its own grammar validation. */
  compiled: true;
  game: GameId;
  fileName: string;
  text: string;
  appVersion: string;
  presetVersion: string;
  formatVersion: number;
}

export type Poe2ArtifactRejection =
  | 'malformed'
  | 'not-compiled'
  | 'wrong-game'
  | 'file-name'
  | 'empty-text'
  | 'non-ascii'
  | 'control-char'
  | 'no-rules'
  | 'header-missing'
  | 'header-game'
  | 'header-ambiguous'
  | 'not-owned'
  | 'metadata-mismatch';

export type Poe2ArtifactValidation =
  | { ok: true; artifact: ValidatedPoe2Artifact }
  | { ok: false; reason: Poe2ArtifactRejection };

function isSafePoe2FileName(name: string): boolean {
  return name.length > 0 && name.length <= 120 && POE2_FILE_NAME.test(name);
}

/** Filters are ASCII-only; a stray Unicode glyph would change the bytes. */
function isAscii(text: string): boolean {
  return !/[^\x00-\x7F]/.test(text);
}

/**
 * CRLF is intentionally supported. Every other control character changes the
 * bytes the game reads, so NUL, DEL, tab and a lone CR are rejected.
 */
function hasUnsupportedControlChars(text: string): boolean {
  const withoutCrlf = text.replace(/\r\n/g, '\n');
  return /[\x00-\x09\x0b-\x1f\x7f\r]/.test(withoutCrlf);
}

/** A header-only or comment-only file is not a filter and is never exported. */
function hasRuleContent(text: string): boolean {
  return text.split(/\r?\n/).some((line) => {
    const trimmed = line.trim();
    return trimmed !== '' && !trimmed.startsWith('#');
  });
}

/**
 * Validates the file a compiler produced: ownership, portable name, supported
 * bytes and minimally non-empty rule content. It does not validate PoE 2
 * filter grammar; that belongs to the game's compiler.
 */
export function validatePoe2ArtifactOwnership(
  input: unknown,
): Poe2ArtifactValidation {
  if (!input || typeof input !== 'object') return { ok: false, reason: 'malformed' };
  const candidate = input as Partial<Poe2ArtifactCandidate>;
  if (candidate.compiled !== true) return { ok: false, reason: 'not-compiled' };
  if (candidate.game !== 'poe2') return { ok: false, reason: 'wrong-game' };
  if (
    typeof candidate.fileName !== 'string' ||
    typeof candidate.text !== 'string' ||
    typeof candidate.appVersion !== 'string' ||
    typeof candidate.presetVersion !== 'string' ||
    typeof candidate.formatVersion !== 'number' ||
    !Number.isSafeInteger(candidate.formatVersion) ||
    candidate.formatVersion < 1
  ) {
    return { ok: false, reason: 'malformed' };
  }
  if (!isSafePoe2FileName(candidate.fileName)) {
    return { ok: false, reason: 'file-name' };
  }
  if (candidate.text.trim() === '') return { ok: false, reason: 'empty-text' };
  if (!isAscii(candidate.text)) return { ok: false, reason: 'non-ascii' };
  if (hasUnsupportedControlChars(candidate.text)) {
    return { ok: false, reason: 'control-char' };
  }
  if (!hasRuleContent(candidate.text)) return { ok: false, reason: 'no-rules' };

  const header = parseFilterHeader(candidate.text);
  if (
    header.appVersion === null ||
    header.formatVersion === null ||
    header.presetVersion === null
  ) {
    return { ok: false, reason: 'header-missing' };
  }
  if (header.ambiguous) return { ok: false, reason: 'header-ambiguous' };
  if (header.game !== 'poe2') return { ok: false, reason: 'header-game' };
  if (!isOwnedFilterFile({ name: candidate.fileName, ...header }, 'poe2')) {
    return { ok: false, reason: 'not-owned' };
  }
  if (
    header.appVersion !== candidate.appVersion ||
    header.presetVersion !== candidate.presetVersion ||
    header.formatVersion !== candidate.formatVersion
  ) {
    return { ok: false, reason: 'metadata-mismatch' };
  }

  return {
    ok: true,
    artifact: {
      [VALIDATED]: true,
      compiled: true,
      game: 'poe2',
      fileName: candidate.fileName,
      text: candidate.text,
      appVersion: candidate.appVersion,
      presetVersion: candidate.presetVersion,
      formatVersion: candidate.formatVersion,
    },
  };
}

/**
 * Builds a safe PoE 2 file name from a display label. A compiler may pass its
 * own validated name instead; this helper only guarantees the prefix and the
 * strict portable slug.
 */
export function poe2FilterFileName(label: string): string {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
  return `${POE2_FILTER_PREFIX}${slug || 'filter'}.filter`;
}

/**
 * Neutral, game-specific write-permission help. It deliberately avoids the
 * PoE 1 chmod/Proton path and points at the documented PoE 2 folder instead.
 */
export function poe2PermissionHint(platform: Platform): string {
  const path = poe2FilterPathHint(platform);
  if (platform === 'windows') {
    return `Windows: give your user Modify permission on the Path of Exile 2 folder. ${path}`;
  }
  if (platform === 'mac') {
    return `macOS: allow your user to read and write the Path of Exile 2 folder. ${path}`;
  }
  if (platform === 'linux') {
    return `Linux/Steam: make the Path of Exile 2 folder writable for your user. ${path}`;
  }
  return `Make the Path of Exile 2 filter folder writable for your user. ${path}`;
}

type FilterIdentity = Pick<
  FilterFileInfo,
  'name' | 'appVersion' | 'game' | 'ambiguous'
>;

/** Filters ExileFoundry wrote for PoE 2, and only those. */
export function poe2OwnedFiles<T extends FilterIdentity>(
  files: readonly T[],
): T[] {
  return files.filter((file) => isOwnedFilterFile(file, 'poe2'));
}

/**
 * A same-name file ExileFoundry did not write for PoE 2. It is never overwritten
 * without the user moving or renaming it first. Lookup ignores case because
 * Windows and macOS file systems do too.
 */
export function foreignPoe2Target<T extends FilterIdentity>(
  files: readonly T[],
  fileName: string,
): T | null {
  return (
    files.find(
      (file) =>
        sameFileName(file.name, fileName) &&
        !isOwnedFilterFile(file, 'poe2'),
    ) ?? null
  );
}

/**
 * PoE 2 files that may be offered for cleanup. PoE 1 files, unowned files and
 * the current file are excluded even when their names look similar.
 */
export function poe2CleanupCandidates<T extends FilterIdentity>(
  files: readonly T[],
  currentFileName?: string,
): T[] {
  return poe2OwnedFiles(files).filter(
    (file) => !currentFileName || !sameFileName(file.name, currentFileName),
  );
}
