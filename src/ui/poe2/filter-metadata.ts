import { validatePoe2MyRules } from './poe2-registry.ts';
import {
  validatePoe2CandidateState,
  type Poe2CandidateState,
  type Poe2CatalogueIds,
} from './candidate-state.ts';

const PREFIX = '# EF Candidate: ';
const MAX_RULES = 128;
const MAX_ENCODED_LENGTH = 16_000;

export interface Poe2FilterMetadata {
  state: Poe2CandidateState;
  rules: readonly Record<string, unknown>[];
}

function toBase64Url(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): string {
  const base64 = value.replaceAll('-', '+').replaceAll('_', '/');
  const binary = atob(base64 + '='.repeat((4 - base64.length % 4) % 4));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

/** Encodes same-browser restore metadata in comments; it has no game semantics. */
export function encodePoe2FilterMetadata(
  state: Poe2CandidateState,
  rules: readonly Record<string, unknown>[],
): string | null {
  if (rules.length > MAX_RULES || !validatePoe2MyRules(rules).ok) return null;
  const encoded = toBase64Url(JSON.stringify({ version: 1, state, rules }));
  return encoded.length <= MAX_ENCODED_LENGTH ? `${PREFIX}${encoded}` : null;
}

/** Reads only a unique, valid metadata comment from an ExileFoundry filter. */
export function parsePoe2FilterMetadata(
  text: string,
  catalogue: Poe2CatalogueIds,
): Poe2FilterMetadata | null {
  const matches = text
    .split(/\r?\n/)
    .filter((line) => line.startsWith(PREFIX));
  if (matches.length !== 1) return null;
  const encoded = matches[0]!.slice(PREFIX.length);
  if (!/^[A-Za-z0-9_-]+$/.test(encoded) || encoded.length > MAX_ENCODED_LENGTH) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(fromBase64Url(encoded));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const value = parsed as Record<string, unknown>;
    if (
      Object.keys(value).some((key) => !['version', 'state', 'rules'].includes(key)) ||
      value.version !== 1 ||
      !Array.isArray(value.rules) ||
      value.rules.length > MAX_RULES
    ) return null;
    const state = validatePoe2CandidateState(value.state, catalogue);
    const validation = validatePoe2MyRules(value.rules as Record<string, unknown>[]);
    if (!state || !validation.ok) return null;
    return { state, rules: validation.validRules };
  } catch {
    return null;
  }
}
