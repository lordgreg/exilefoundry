import type { Poe2Filter, Poe2Policy, Poe2Result, Poe2Rule } from './types.ts';
import {
  authorizePoe2Filter,
  contractPoe2Policy,
  validatePoe2Structure,
} from './validation.ts';

function emitRule(rule: Poe2Rule): string[] {
  const lines: string[] = [rule.action];
  for (const condition of rule.conditions) {
    if (condition.condition === 'Rarity') {
      lines.push(`    Rarity ${condition.value}`);
      continue;
    }
    const value = typeof condition.value === 'string'
      ? `"${condition.value}"`
      : String(condition.value);
    lines.push(`    ${condition.condition} ${condition.operator} ${value}`);
  }
  for (const style of rule.styles) {
    lines.push(`    ${style.action} ${style.values.join(' ')}`);
  }
  if (rule.continue) lines.push('    Continue');
  return lines;
}

export function compilePoe2WithPolicy(
  input: unknown,
  policy: Poe2Policy,
): Poe2Result<string> {
  const structured = validatePoe2Structure(input);
  if (!structured.ok || !structured.value) {
    return { ok: false, diagnostics: structured.diagnostics, notices: [] };
  }
  const authorized = authorizePoe2Filter(structured.value, policy);
  if (!authorized.ok) {
    return { ok: false, diagnostics: authorized.diagnostics, notices: [] };
  }
  const lines: string[] = [...(structured.value.header ?? [])];
  for (const rule of structured.value.rules) {
    if (lines.length > 0) lines.push('');
    lines.push(...emitRule(rule));
  }
  lines.push('');
  const text = lines.join('\n');
  if (!/^[\x20-\x7E\n]*$/.test(text)) {
    return { ok: false, diagnostics: [{ line: 0, message: 'Compiled filter must be ASCII' }], notices: [] };
  }
  return { ok: true, value: text, diagnostics: [], notices: policy.notices(structured.value) };
}

export function compilePoe2Filter(
  filter: unknown,
  channel: unknown,
): Poe2Result<string> {
  if (channel !== 'beta' && channel !== 'production') {
    return { ok: false, diagnostics: [{ line: 0, message: 'Unknown PoE 2 capability channel' }], notices: [] };
  }
  return compilePoe2WithPolicy(filter, contractPoe2Policy(channel));
}

export function poe2FilterFromUnknown(input: unknown): Poe2Result<Poe2Filter> {
  return validatePoe2Structure(input);
}
