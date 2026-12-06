import { compilePoe2Filter, compilePoe2WithPolicy } from './compiler.ts';
import {
  validatePoe2Condition,
  validatePoe2Structure,
  validatePoe2Style,
} from './validation.ts';
import type {
  Poe2Filter,
  Poe2Policy,
  Poe2Result,
  Poe2Rule,
  Poe2StyleAction,
} from './types.ts';

const HEADER_LINE = /^# [A-Za-z0-9][A-Za-z0-9 ._:/=-]{0,100}$/;
const NAME_CONDITION = /^(Class|BaseType) == "([^"\r\n]+)"$/;
const NUMERIC_CONDITION =
  /^(WaystoneTier|AreaLevel|ItemLevel|StackSize|Quality|GemLevel|Sockets|LinkedSockets|BaseArmour|BaseEvasion|BaseEnergyShield) (<=|>=) (0|[1-9][0-9]{0,5})$/;
const RARITY_CONDITION = /^Rarity (Normal|Magic|Rare|Unique)$/;

function lineFailure<T>(line: number, message: string): Poe2Result<T> {
  return { ok: false, diagnostics: [{ line, message }], notices: [] };
}

/** Parse a canonical non-negative integer literal; reject signs and leading zeros. */
function canonicalInteger(token: string): number | null {
  // The supported numeric directives are bounded to six decimal digits.
  return /^(0|[1-9][0-9]{0,5})$/.test(token) ? Number(token) : null;
}

/**
 * Parse one indented directive. Numeric-looking tokens become numbers so the
 * shared style validator owns ranges and argument counts; non-numeric tokens
 * stay strings so the same validator rejects them with one consistent message.
 */
function parseStyleLine(line: string): Poe2StyleAction | string {
  if (line.length === 0 || line.includes('\t') || line.includes('  ')) {
    return `Unsupported or malformed filter line: ${line}`;
  }
  const [action, ...args] = line.split(' ');
  if (!action) return `Unsupported or malformed filter line: ${line}`;
  const values = args.map((token) => canonicalInteger(token) ?? token);
  return validatePoe2Style({ action, values });
}

export function parsePoe2Filter(text: unknown): Poe2Result<Poe2Filter> {
  if (typeof text !== 'string' || text.length > 262_144 ||
      !/^[\x20-\x7E\n\r]*$/.test(text) ||
      (text.includes('\r') && /\r(?!\n)/.test(text))) {
    return lineFailure(0, 'Filter text must be printable ASCII with LF or CRLF line endings');
  }
  const source = text.replace(/\r\n/g, '\n');
  const lines = source.split('\n');
  const rules: Poe2Rule[] = [];
  const ruleStartLines: number[] = [];
  const header: string[] = [];
  let current: Poe2Rule | undefined;
  let bodyStarted = false;
  let lastWasBlank = false;
  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index]!;
    const lineNumber = index + 1;
    if (raw === '') {
      if (!bodyStarted && header.length === 0) {
        return lineFailure(lineNumber, 'Filter must not start with a blank line');
      }
      if (!current && lastWasBlank) {
        return lineFailure(lineNumber, 'Rules must be separated by exactly one blank line');
      }
      current = undefined;
      lastWasBlank = true;
      continue;
    }
    const precededByBlank = lastWasBlank;
    lastWasBlank = false;
    if (raw.startsWith('# ')) {
      if (bodyStarted || current || (header.length > 0 && precededByBlank) ||
          !HEADER_LINE.test(raw)) {
        return lineFailure(lineNumber, 'Only safe top-of-file metadata comments are supported');
      }
      header.push(raw);
      continue;
    }
    if (raw === 'Show' || raw === 'Hide') {
      if (current) {
        return lineFailure(lineNumber, 'Rules must be separated by one blank line');
      }
      if (header.length > 0 && !precededByBlank) {
        return lineFailure(lineNumber, 'Metadata comments must be followed by one blank line');
      }
      bodyStarted = true;
      current = { action: raw, conditions: [], styles: [] };
      rules.push(current);
      ruleStartLines.push(lineNumber);
      continue;
    }
    if (!current || !raw.startsWith('    ') || raw.startsWith('     ')) {
      return lineFailure(lineNumber, 'Expected a rule action or exactly four-space directive indentation');
    }
    const line = raw.slice(4);
    if (line === 'Continue') {
      if (current.continue) {
        return lineFailure(lineNumber, 'Continue may occur only once per rule');
      }
      current.continue = true;
      continue;
    }
    const name = NAME_CONDITION.exec(line);
    if (name) {
      const condition = validatePoe2Condition({ condition: name[1], operator: '==', value: name[2] });
      if (typeof condition === 'string') return lineFailure(lineNumber, condition);
      current.conditions.push(condition);
      continue;
    }
    const numeric = NUMERIC_CONDITION.exec(line);
    if (numeric) {
      const value = canonicalInteger(numeric[3]!);
      const condition = validatePoe2Condition({
        condition: numeric[1],
        operator: numeric[2],
        value: value ?? numeric[3],
      });
      if (typeof condition === 'string') return lineFailure(lineNumber, condition);
      current.conditions.push(condition);
      continue;
    }
    const rarity = RARITY_CONDITION.exec(line);
    if (rarity) {
      const condition = validatePoe2Condition({
        condition: 'Rarity',
        operator: '==',
        value: rarity[1],
      });
      if (typeof condition === 'string') return lineFailure(lineNumber, condition);
      current.conditions.push(condition);
      continue;
    }
    const style = parseStyleLine(line);
    if (typeof style === 'string') return lineFailure(lineNumber, style);
    current.styles.push(style);
  }
  if (rules.length === 0) {
    return lineFailure(0, 'Filter contains no rules');
  }
  const structured = validatePoe2Structure({ rules, ...(header.length ? { header } : {}) });
  if (!structured.ok || !structured.value) {
    const diagnostic = structured.diagnostics[0] ?? { line: 0, message: 'Malformed filter' };
    const ruleLine = diagnostic.line > 0 ? ruleStartLines[diagnostic.line - 1] : undefined;
    return lineFailure(ruleLine ?? diagnostic.line, diagnostic.message);
  }
  return structured;
}

export function validatePoe2Filter(
  text: unknown,
  channel: 'beta' | 'production',
): Poe2Result<Poe2Filter> {
  const parsed = parsePoe2Filter(text);
  if (!parsed.ok || !parsed.value) return parsed;
  const compiled = compilePoe2Filter(parsed.value, channel);
  if (!compiled.ok) {
    return { ok: false, diagnostics: compiled.diagnostics, notices: [] };
  }
  return typeof text === 'string' && text.replace(/\r\n/g, '\n') === compiled.value
    ? { ...parsed, notices: compiled.notices }
    : { ok: false, diagnostics: [{ line: 0, message: 'Filter is not in canonical form' }], notices: [] };
}

export function validatePoe2TextWithPolicy(
  text: unknown,
  policy: Poe2Policy,
): Poe2Result<Poe2Filter> {
  const parsed = parsePoe2Filter(text);
  if (!parsed.ok || !parsed.value) return parsed;
  const compiled = compilePoe2WithPolicy(parsed.value, policy);
  if (!compiled.ok) {
    return { ok: false, diagnostics: compiled.diagnostics, notices: [] };
  }
  return typeof text === 'string' && text.replace(/\r\n/g, '\n') === compiled.value
    ? { ...parsed, notices: compiled.notices }
    : { ok: false, diagnostics: [{ line: 0, message: 'Filter is not in canonical form' }], notices: [] };
}
