import type { Rule } from '../core/filter/types.ts';

/** Missing, empty or fully rejected imports cannot clear saved My rules. */
export function chooseImportedRules(
  imported: Rule[],
  existing: Rule[],
  confirmReplacement: () => boolean,
): Rule[] {
  if (existing.length === 0) return imported;
  return imported.length > 0 && confirmReplacement() ? imported : existing;
}
