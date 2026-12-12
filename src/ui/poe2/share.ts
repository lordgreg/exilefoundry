import { decodeShare } from '../../core/share/codec.ts';
import {
  validatePoe2SharePayload,
  type Poe2CatalogueIds,
  type ValidatedPoe2SharePayload,
} from './candidate-state.ts';
import { validatePoe2MyRules } from './poe2-registry.ts';

export type Poe2ShareFailureReason =
  | 'legacy'
  | 'other-game'
  | 'invalid'
  | 'unreadable';

export type Poe2ShareDecodeResult =
  | { ok: true; payload: ValidatedPoe2SharePayload }
  | { ok: false; reason: Poe2ShareFailureReason; message: string };

function failure(
  reason: Poe2ShareFailureReason,
  message: string,
): Poe2ShareDecodeResult {
  return { ok: false, reason, message };
}

/**
 * Decodes a code only for the PoE 2 candidate. Legacy v1 codes and PoE 1 v2
 * codes are named explicitly and never applied here.
 * Validates all My Rules (customRules, rules, baseRules, editedRules) against
 * the reviewed registry. A code with any invalid rule is rejected as a whole.
 */
export async function decodePoe2Share(
  code: string,
  catalogue: Poe2CatalogueIds,
): Promise<Poe2ShareDecodeResult> {
  let decoded: Awaited<ReturnType<typeof decodeShare>>;
  try {
    decoded = await decodeShare(code);
  } catch (error) {
    return failure(
      'unreadable',
      error instanceof Error ? error.message : 'Could not read that share code.',
    );
  }

  if (decoded.v === 1) {
    return failure(
      'legacy',
      'This is a legacy Path of Exile 1 rules code. Open it in the PoE 1 builder instead.',
    );
  }
  if (decoded.game !== 'poe2') {
    return failure(
      'other-game',
      'This code belongs to Path of Exile 1, not Path of Exile 2.',
    );
  }

  const payload = validatePoe2SharePayload(decoded, catalogue);
  if (!payload) {
    return failure(
      'invalid',
      'This Path of Exile 2 code has an unsupported selection or malformed My rules.',
    );
  }

  // Validate all rule arrays against the registry
  for (const key of ['rules', 'customRules', 'baseRules', 'editedRules'] as const) {
    const ruleList = payload[key];
    if (ruleList !== undefined) {
      const validation = validatePoe2MyRules(ruleList);
      if (!validation.ok) {
        return failure(
          'invalid',
          `This Path of Exile 2 code has invalid My rules: ${validation.errors.join('; ')}`,
        );
      }
    }
  }

  return { ok: true, payload };
}
