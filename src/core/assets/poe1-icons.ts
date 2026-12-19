/**
 * PoE 1 item artwork sourced from Grinding Gear Games' public CDN.
 *
 * GGG publishes no item-art export, so the icon index is derived from the
 * pinned RePoE data while the PNG bytes are fetched from `web.poecdn.com` at
 * import time. The manifest pins every file by SHA-256; the browser only ever
 * requests the local `/__poe1-icons/` copies bundled into the deployment.
 *
 * Scope is deliberately narrow: gems, flasks, unique items and gear base types
 * referenced by the authored PoE 1 guides. The manifest format and validation
 * are shared with the pinned PoE 2 artwork pipeline.
 */

export const POE1_ICON_URL_PREFIX = '/__poe1-icons/';

/** Repository-local import cache. Gitignored; the deploy build bundles it. */
export const POE1_ICON_CACHE_DIR = '.cache/poe1-icons';

/** GGG's public CDN root; `Art/...dds` becomes `Art/...png`. */
export const POE1_ICON_CDN_ROOT = 'https://web.poecdn.com/image/';

export const poe1IconKinds = ['gem', 'flask', 'unique', 'base'] as const;
export type Poe1IconKind = (typeof poe1IconKinds)[number];

export type Poe1IconArtVia = 'base-item' | 'base-gem' | 'unique' | 'skill-icon';

export interface Poe1IconEntry {
  readonly kind: Poe1IconKind;
  readonly name: string;
  /** File name inside the import cache and under the URL prefix. */
  readonly file: string;
  /** RePoE `visual_identity.dds_file`, e.g. `Art/2DItems/Gems/Arc.dds`. */
  readonly artPath: string;
  /** SHA-256 over the decoded RGBA pixels; stable across CDN re-encodes. */
  readonly pixelSha256: string;
  readonly bytes: number;
  /**
   * How the art was resolved. `base-gem` means a transfigured gem without its
   * own base item in the RePoE export and reuses the parent gem's art;
   * `skill-icon` means the pinned `skill_gems.json` icon path filled in when
   * the base-item art sheet was blank or unavailable.
   */
  readonly artVia: Poe1IconArtVia;
}

export interface Poe1IconManifest {
  readonly schemaVersion: 1;
  readonly source: string;
  readonly retrievedAt: string;
  readonly icons: Readonly<Record<string, Poe1IconEntry>>;
}

const ICON_KEY = /^(gem|flask|unique|base):.+$/;
const ICON_FILE = /^[a-z0-9][a-z0-9._-]*\.png$/;
const ART_PATH = /^Art\/[A-Za-z0-9_./ -]+\.dds$/;
const SHA256 = /^[a-f0-9]{64}$/;
const ART_VIA = new Set<Poe1IconArtVia>(['base-item', 'base-gem', 'unique', 'skill-icon']);

export function poe1IconKey(kind: Poe1IconKind, name: string): string {
  return `${kind}:${name}`;
}

export function isPoe1IconKind(value: unknown): value is Poe1IconKind {
  return typeof value === 'string' && (poe1IconKinds as readonly string[]).includes(value);
}

/** A file name that can only ever point at one directory entry. */
export function isSafePoe1IconFile(value: unknown): value is string {
  return typeof value === 'string' && ICON_FILE.test(value);
}

/**
 * Parse and validate a manifest. Throws on the first structural problem so a
 * corrupt or hand-edited manifest cannot silently reach the bundle.
 */
export function parsePoe1IconManifest(value: unknown): Poe1IconManifest {
  if (!isRecord(value)) throw new Error('PoE 1 icon manifest must be an object');
  if (value.schemaVersion !== 1) throw new Error('PoE 1 icon manifest schemaVersion must be 1');
  if (typeof value.source !== 'string' || !value.source.startsWith('https://')
    || !value.source.endsWith('/')) {
    throw new Error('PoE 1 icon manifest source must be an https URL ending with "/"');
  }
  if (typeof value.retrievedAt !== 'string' || Number.isNaN(Date.parse(value.retrievedAt))) {
    throw new Error('PoE 1 icon manifest retrievedAt must be an ISO timestamp');
  }
  if (!isRecord(value.icons)) throw new Error('PoE 1 icon manifest icons must be an object');

  const icons: Record<string, Poe1IconEntry> = {};
  for (const [key, raw] of Object.entries(value.icons)) {
    if (!ICON_KEY.test(key)) throw new Error(`Invalid PoE 1 icon key "${key}"`);
    if (!isRecord(raw)) throw new Error(`PoE 1 icon "${key}" must be an object`);
    const { kind, name, file, artPath, pixelSha256, bytes, artVia } = raw;
    if (!isPoe1IconKind(kind) || typeof name !== 'string' || name.length === 0) {
      throw new Error(`PoE 1 icon "${key}" has an invalid kind or name`);
    }
    if (key !== poe1IconKey(kind, name)) {
      throw new Error(`PoE 1 icon key "${key}" does not match its kind and name`);
    }
    if (!isSafePoe1IconFile(file)) throw new Error(`PoE 1 icon "${key}" has an unsafe file name`);
    if (typeof artPath !== 'string' || !ART_PATH.test(artPath) || artPath.includes('..')) {
      throw new Error(`PoE 1 icon "${key}" has an invalid art path`);
    }
    if (typeof pixelSha256 !== 'string' || !SHA256.test(pixelSha256)) {
      throw new Error(`PoE 1 icon "${key}" has an invalid pixel hash`);
    }
    if (typeof bytes !== 'number' || !Number.isInteger(bytes) || bytes <= 0) {
      throw new Error(`PoE 1 icon "${key}" has an invalid byte count`);
    }
    if (typeof artVia !== 'string' || !ART_VIA.has(artVia as Poe1IconArtVia)) {
      throw new Error(`PoE 1 icon "${key}" has an invalid artVia`);
    }
    icons[key] = Object.freeze({ kind, name, file, artPath, pixelSha256, bytes, artVia: artVia as Poe1IconArtVia });
  }

  return Object.freeze({
    schemaVersion: 1,
    source: value.source,
    retrievedAt: value.retrievedAt,
    icons: Object.freeze(icons),
  });
}

/** Resolve a manifest-listed request path; anything else returns null. */
export function parsePoe1IconRequestPath(pathname: string): string | null {
  return parseItemIconRequestPath(pathname, POE1_ICON_URL_PREFIX);
}

export function parseItemIconRequestPath(pathname: string, prefix: string): string | null {
  if (typeof pathname !== 'string' || !pathname.startsWith(prefix)) return null;
  const encoded = pathname.slice(prefix.length);
  let decoded: string;
  try {
    decoded = decodeURIComponent(encoded);
  } catch {
    return null;
  }
  return isSafePoe1IconFile(decoded) ? decoded : null;
}

export function poe1IconUrl(artPath: string): string {
  return itemIconSourceUrl(artPath, POE1_ICON_CDN_ROOT);
}

export function itemIconSourceUrl(artPath: string, source: string): string {
  if (!ART_PATH.test(artPath) || artPath.includes('..')) {
    throw new Error(`Invalid PoE 1 item art path "${artPath}"`);
  }
  return `${source}${artPath.slice(0, -'.dds'.length)}.png`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
