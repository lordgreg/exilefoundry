import { readFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { compilePoe2Filter } from './compiler.ts';
import { matchPoe2Filter } from './match.ts';
import { parsePoe2Filter, validatePoe2Filter } from './parser.ts';
import {
  compilePoe2Candidate,
  matchPoe2Candidate,
  validatePoe2Candidate,
  compilePoe2StarterCandidate,
  validatePoe2StarterCandidate,
} from './candidate.ts';
import { POE2_FILTER_REGISTRY } from './registry.ts';
import {
  authorizePoe2Filter,
  contractPoe2Policy,
  validatePoe2Condition,
  validatePoe2Structure,
} from './validation.ts';
import { resolveGame } from '../../games/resolve.ts';
import type { Poe2Filter } from './types.ts';

const FIXTURE_DIR = fileURLToPath(new URL('../../../../docs/poe2/filter-probes/', import.meta.url));
const SOURCE_DIR = fileURLToPath(new URL('../../../', import.meta.url));

const betaFilter: Poe2Filter = {
  rules: [
    { action: 'Show', conditions: [{ condition: 'Class', operator: '==', value: 'Waystones' }, { condition: 'WaystoneTier', operator: '>=', value: 15 }], styles: [] },
    { action: 'Hide', conditions: [{ condition: 'Class', operator: '==', value: 'Waystones' }, { condition: 'WaystoneTier', operator: '<=', value: 14 }], styles: [] },
  ],
};

const SUPPORTED_FIXTURES = [
  'class-known.filter',
  'basetype-known.filter',
  'operator-equal.filter',
  'show-hide.filter',
  'continue.filter',
  'operators.filter',
  'waystone-tier.filter',
  'set-font-size.filter',
  'set-text-color.filter',
  'set-border-color.filter',
  'set-background-color.filter',
  'play-alert-sound.filter',
  'play-effect.filter',
  'minimap-icon.filter',
  'bp57-class-augment.filter',
  'bp57-class-bucklers.filter',
  'bp57-class-crossbows.filter',
  'bp57-class-foci.filter',
  'bp57-class-quest-items.filter',
  'bp57-class-shields.filter',
  'bp57-class-spears.filter',
  'bp57-class-stackable-currency.filter',
  'bp57-class-uncut-skill-gems.filter',
  'bp57-class-uncut-spirit-gems.filter',
  'bp57-class-uncut-support-gems.filter',
  'bp57-class-wands.filter',
  'bp57-base-divine-orb.filter',
  'bp57-base-exalted-orb.filter',
  'bp57-base-orb-of-transmutation.filter',
] as const;

const UNSUPPORTED_FIXTURES = [
  'class-unknown.filter',
  'basetype-unknown.filter',
  'sockets.filter',
  'linked-sockets.filter',
  'quality.filter',
  'stack-size.filter',
] as const;

function fixture(name: string): string {
  return readFileSync(join(FIXTURE_DIR, name), 'utf8');
}

function sourceFiles(directory: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(path));
    else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) files.push(path);
  }
  return files;
}

describe('PoE 2 filter compiler', () => {
  it('emits deterministic ASCII, and parse-back matches the same filter', () => {
    const text = fixture('show-hide.filter');
    const parsed = parsePoe2Filter(text);
    expect(parsed.ok).toBe(true);
    const first = compilePoe2Candidate(parsed.value);
    expect(first).toEqual(compilePoe2Candidate(parsed.value));
    expect(first.ok).toBe(true);
    expect(first.value).toBe(text);
    expect(first.value).toMatch(/^[\x20-\x7E\n]*$/);
    expect(first.notices.join('\n')).toContain('beta assumptions');
    expect(matchPoe2Candidate(parsed.value, { className: 'Waystones', waystoneTier: 1 }).match?.action).toBe('Hide');
    expect(matchPoe2Candidate(parsed.value, { className: 'Waystones', waystoneTier: 15 }).match?.action).toBe('Show');
  });

  it('treats Continue as a rule modifier and preserves the last continued action', () => {
    const filter: Poe2Filter = {
      rules: [
        {
          action: 'Show',
          conditions: [
            { condition: 'Class', operator: '==', value: 'Waystones' },
            { condition: 'WaystoneTier', operator: '>=', value: 15 },
          ],
          styles: [{ action: 'SetBorderColor', values: [0, 255, 0, 255] }],
          continue: true,
        },
        {
          action: 'Show',
          conditions: [{ condition: 'Class', operator: '==', value: 'Waystones' }],
          styles: [{ action: 'SetBackgroundColor', values: [0, 0, 255, 255] }],
        },
      ],
    };
    const compiled = compilePoe2Candidate(filter);
    expect(compiled.ok).toBe(true);
    expect(parsePoe2Filter(compiled.value!).value).toEqual(filter);
    expect(matchPoe2Candidate(filter, { className: 'Waystones', waystoneTier: 15 }).match).toMatchObject({
      action: 'Show', ruleIndex: 1, continued: false,
    });
    expect(matchPoe2Candidate({ rules: [filter.rules[0]!] }, { className: 'Waystones', waystoneTier: 15 }).match).toMatchObject({
      action: 'Show', ruleIndex: 0, continued: true,
    });
  });

  it('keeps target-verified contract capabilities disabled', () => {
    expect(compilePoe2Filter({
      rules: [{
        action: 'Show',
        conditions: [{ condition: 'Class', operator: '==', value: 'Waystones' }],
        styles: [],
      }],
    }, 'beta').ok).toBe(false);
    expect(compilePoe2Filter(betaFilter, 'beta').ok).toBe(false);
    expect(compilePoe2Filter(betaFilter, 'production').ok).toBe(false);
    expect(resolveGame('poe2').available).toBe(false);
  });

  it('strictly parses known names and canonical imported text', () => {
    expect(parsePoe2Filter('Show\n    Rarity >= Rare\n').ok).toBe(false);
    expect(parsePoe2Filter('Show\n    BaseType == "Synthetic Orb"\n').ok).toBe(false);
    expect(parsePoe2Filter('Show\n    BaseType == "Orb of Transmutation"\n').ok).toBe(true);
    expect(validatePoe2Filter(fixture('show-hide.filter'), 'beta').ok).toBe(false);
    expect(validatePoe2Candidate(fixture('show-hide.filter')).ok).toBe(true);
    expect(validatePoe2Candidate(`${fixture('show-hide.filter')}\n`).ok).toBe(false);
    expect(parsePoe2Filter('Show\n    WaystoneTier > 15\n').ok).toBe(false);
    expect(parsePoe2Filter('Show\n    WaystoneTier >= 15\nHide\n').ok).toBe(false);
    expect(parsePoe2Filter('Show\n    BaseType "Gold"\n').ok).toBe(false);
  });

  it('accepts CRLF input but rejects lone carriage returns and non-canonical text', () => {
    const text = fixture('show-hide.filter');
    expect(validatePoe2Candidate(text.replaceAll('\n', '\r\n')).ok).toBe(true);
    expect(parsePoe2Filter('Show\r    WaystoneTier >= 15\n').ok).toBe(false);
    expect(parsePoe2Filter('Show\n    WaystoneTier >= 15').ok).toBe(true);
    expect(validatePoe2Candidate(text.trimEnd()).ok).toBe(false);
  });

  it('rejects non-canonical integer literals, tabs and doubled spaces', () => {
    for (const text of [
      'Show\n    WaystoneTier >= 015\n',
      'Show\n    WaystoneTier >= 15\t\n',
      'Show\n    SetTextColor 0  255 0 255\n',
      'Show\n    SetFontSize 0042\n',
      'Show\n    SetFontSize 9007199254740993\n',
    ]) {
      expect(parsePoe2Filter(text).ok, text).toBe(false);
    }
  });

  it('supports only safe metadata comments and rejects whitespace or injection', () => {
    const safeHeader = `# BuildPath: test=1\n\n${fixture('show-hide.filter')}`;
    expect(parsePoe2Filter(safeHeader).ok).toBe(true);
    expect(validatePoe2Candidate(safeHeader).ok).toBe(true);
    for (const text of [
      ' Show\n    WaystoneTier >= 15\n',
      'Show \n    WaystoneTier >= 15\n',
      'Show\n WaystoneTier >= 15\n',
      'Show\n    WaystoneTier >= 15  \n',
      'Show\n    WaystoneTier >= 15\n    Hide\n',
      'Show\n    WaystoneTier >= 15\n    # injected\n',
      '# ; injected\nShow\n    WaystoneTier >= 15\n',
      'Show\n    WaystoneTier >= 999999999999999999999\n',
      '\nShow\n    WaystoneTier >= 15\n',
      '# one\n# two\n\n\nShow\n    WaystoneTier >= 15\n',
      '# one\n\n# two\n\nShow\n    WaystoneTier >= 15\n',
      '# one\nShow\n    WaystoneTier >= 15\n',
    ]) {
      expect(parsePoe2Filter(text).ok, text).toBe(false);
    }
  });

  it('accepts a condition-less control rule only when it carries a style', () => {
    const control = {
      rules: [{
        action: 'Show',
        conditions: [],
        styles: [{ action: 'SetBorderColor', values: [255, 0, 255, 255] }],
      }],
    };
    expect(validatePoe2Structure(control).ok).toBe(true);
    expect(compilePoe2Candidate(control).ok).toBe(true);
    expect(validatePoe2Structure({ rules: [{ action: 'Show', conditions: [], styles: [] }] }).ok).toBe(false);
    const authorized = authorizePoe2Filter(
      validatePoe2Structure(control).value!,
      contractPoe2Policy('beta'),
    );
    expect(authorized.ok).toBe(false);
    expect(authorized.diagnostics[0]?.message).toContain('without conditions');
  });

  it('rejects malformed runtime payloads with diagnostics instead of throwing', () => {
    const sparseStyles: unknown[] = new Array(1);
    const sparseConditions: unknown[] = new Array(1);
    const throwingProxy = new Proxy({}, {
      getPrototypeOf() { throw new Error('test proxy'); },
    });
    const symbolKey = {
      rules: [{
        action: 'Show',
        conditions: [{ condition: 'WaystoneTier', operator: '>=', value: 15 }],
        styles: [{ action: 'SetBorderColor', values: [0, 255, 0, 255] }],
        [Symbol('injected')]: true,
      }],
    };
    const nonEnumerable = {
      rules: [{
        action: 'Show',
        conditions: [{ condition: 'WaystoneTier', operator: '>=', value: 15 }],
        styles: [],
      }],
    };
    Object.defineProperty(nonEnumerable.rules[0]!, 'hidden', { value: true, enumerable: false });
    const getter = {
      rules: [{
        action: 'Show',
        conditions: [{ condition: 'WaystoneTier', operator: '>=', value: 15 }],
        styles: [],
      }],
    };
    Object.defineProperty(getter.rules[0]!, 'action', { get: () => 'Show' });
    const arraySubclass = new (class extends Array<unknown> {})();
    arraySubclass.push({ action: 'Show', conditions: [], styles: [] });
    const invalid: unknown[] = [
      null, undefined, [], {}, throwingProxy, { rules: [] }, { rules: null },
      { rules: 'Show' }, { rules: [], extra: true },
      { rules: [{ action: 'Delete', conditions: [], styles: [] }] },
      { rules: [{ action: 'show', conditions: [], styles: [] }] },
      { rules: [{ action: 'Show', conditions: null, styles: [] }] },
      { rules: [{ action: 'Show', conditions: [], styles: [] }] },
      { rules: [{ action: 'Show', conditions: [{ condition: 'Rarity', operator: '==', value: 'Rare' }], styles: [] }] },
      { rules: [{ action: 'Show', conditions: [{ condition: 'WaystoneTier', operator: '>', value: 15 }], styles: [] }] },
      { rules: [{ action: 'Show', conditions: [{ condition: 'Class', operator: '>=', value: 'Waystones' }], styles: [] }] },
      { rules: [{ action: 'Show', conditions: [{ condition: 'WaystoneTier', operator: '>=', value: Number.NaN }], styles: [] }] },
      { rules: [{ action: 'Show', conditions: [{ condition: 'WaystoneTier', operator: '>=', value: Number.POSITIVE_INFINITY }], styles: [] }] },
      { rules: [{ action: 'Show', conditions: [{ condition: 'WaystoneTier', operator: '>=', value: -1 }], styles: [] }] },
      { rules: [{ action: 'Show', conditions: [{ condition: 'WaystoneTier', operator: '>=', value: 1000 }], styles: [] }] },
      { rules: [{ action: 'Show', conditions: [{ condition: 'Class', operator: '==', value: 'Rings' }], styles: [] }] },
      { rules: [{ action: 'Show', conditions: [{ condition: 'Class', operator: '==', value: ' Waystones' }], styles: [] }] },
      { rules: [{ action: 'Show', conditions: [{ condition: 'Class', operator: '==', value: 'Waystones', extra: true }], styles: [] }] },
      { rules: [{ action: 'Show', conditions: sparseConditions, styles: [] }] },
      { rules: [{ action: 'Show', conditions: [{ condition: 'WaystoneTier', operator: '>=', value: 15 }], styles: [{ action: 'RunCommand', values: [] }] }] },
      { rules: [{ action: 'Show', conditions: [{ condition: 'WaystoneTier', operator: '>=', value: 15 }], styles: [{ action: 'SetFontSize', values: [Number.NaN] }] }] },
      { rules: [{ action: 'Show', conditions: [{ condition: 'WaystoneTier', operator: '>=', value: 15 }], styles: [{ action: 'SetTextColor', values: [256, 0, 0] }] }] },
      { rules: [{ action: 'Show', conditions: [{ condition: 'WaystoneTier', operator: '>=', value: 15 }], styles: [{ action: 'SetFontSize', values: [42], injected: true }] }] },
      { rules: [{ action: 'Show', conditions: [{ condition: 'WaystoneTier', operator: '>=', value: 15 }], styles: sparseStyles }] },
      { rules: [{ action: 'Show', conditions: [{ condition: 'WaystoneTier', operator: '>=', value: 15 }], styles: [], continue: 'yes' }] },
      { rules: [{ action: 'Show', conditions: [{ condition: 'WaystoneTier', operator: '>=', value: 15 }], styles: [], [Symbol('injected')]: true }] },
      symbolKey,
      nonEnumerable,
      getter,
      { rules: arraySubclass },
      { rules: [{ action: 'Show', conditions: [{ condition: 'WaystoneTier', operator: '>=', value: 15 }], styles: [] }], header: ['not a comment'] },
      { rules: [{ action: 'Show', conditions: [{ condition: 'WaystoneTier', operator: '>=', value: 15 }], styles: [] }], header: new Array(1) },
    ];
    for (const input of invalid) {
      expect(() => compilePoe2Filter(input, 'beta')).not.toThrow();
      const result = compilePoe2Filter(input, 'beta');
      expect(result.ok).toBe(false);
      expect(result.diagnostics.length).toBeGreaterThan(0);
    }
    expect(compilePoe2Filter(betaFilter, 'unknown').ok).toBe(false);
  });

  it('fails closed on unknown registry names in the shared condition validator', () => {
    expect(validatePoe2Condition({ condition: 'Class', operator: '==', value: 'Waystones' })).not.toBeTypeOf('string');
    expect(validatePoe2Condition({ condition: 'Class', operator: '==', value: 'Rings' })).toBeTypeOf('string');
    expect(validatePoe2Condition({ condition: 'BaseType', operator: '==', value: 'Gold' })).not.toBeTypeOf('string');
    expect(validatePoe2Condition({ condition: 'BaseType', operator: '==', value: 'Synthetic' })).toBeTypeOf('string');
  });
});

describe('isolated PoE 2 offline candidate', () => {
  it('accepts precisely the load-probed registry values and labels match evidence', () => {
    expect(POE2_FILTER_REGISTRY.classes).toHaveLength(13);
    expect(POE2_FILTER_REGISTRY.bases).toHaveLength(4);
    for (const [condition, names] of [
      ['Class', POE2_FILTER_REGISTRY.classes],
      ['BaseType', POE2_FILTER_REGISTRY.bases],
    ] as const) {
      for (const value of names) {
        const result = compilePoe2Candidate({
          rules: [{
            action: 'Show',
            conditions: [{ condition, operator: '==', value }],
            styles: [{ action: 'SetBorderColor', values: [0, 255, 0, 255] }],
          }],
        });
        expect(result.ok, `${condition} ${value}`).toBe(true);
        const shouldBeLoadOnly = value !== 'Waystones' && value !== 'Gold';
        expect(result.notices.some((notice) => notice.includes('load-accepted only')))
          .toBe(shouldBeLoadOnly);
      }
    }
  });

  it('allows exact reviewed probe variants and labels loader-only registry names', () => {
    const candidate: Poe2Filter = {
      rules: [{
        action: 'Show',
        conditions: [{ condition: 'Class', operator: '==', value: 'Crossbows' }],
        styles: [{ action: 'SetBorderColor', values: [0, 255, 0, 255] }],
      }],
    };
    const result = compilePoe2Candidate(candidate);
    expect(result.ok).toBe(true);
    expect(result.notices.join('\n')).toContain('Class "Crossbows" was load-accepted only');
    expect(result.notices[0]).toContain('OFFLINE BETA CANDIDATE ONLY');
    expect(validatePoe2Candidate(result.value!).ok).toBe(true);
    expect(compilePoe2Filter(candidate, 'beta').ok).toBe(false);
    expect(compilePoe2Filter(candidate, 'production').ok).toBe(false);
  });

  it('does not widen names, condition variants, action arguments, or matching', () => {
    const waystone: Poe2Filter = {
      rules: [{
        action: 'Show',
        conditions: [{ condition: 'Class', operator: '==', value: 'Waystones' }],
        styles: [{ action: 'SetBorderColor', values: [0, 255, 0, 255] }],
      }],
    };
    for (const [operator, value] of [['>=', 16], ['>=', 14], ['<=', 15]] as const) {
      expect(compilePoe2Candidate({
        rules: [{
          ...waystone.rules[0]!,
          conditions: [
            { condition: 'Class', operator: '==', value: 'Waystones' },
            { condition: 'WaystoneTier', operator, value },
          ],
        }],
      }).ok).toBe(false);
    }
    expect(compilePoe2Candidate({
      rules: [{ ...waystone.rules[0]!, styles: [{ action: 'SetFontSize', values: [40] }] }],
    }).ok).toBe(false);
    expect(compilePoe2Candidate({
      rules: [{ ...waystone.rules[0]!, styles: [{ action: 'SetFontSize', values: [42] }] }],
    }).ok).toBe(true);
    const continuedCandidate = compilePoe2Candidate({
      rules: [{
        ...waystone.rules[0]!,
        conditions: [
          { condition: 'Class', operator: '==', value: 'Waystones' },
          { condition: 'WaystoneTier', operator: '>=', value: 15 },
        ],
        continue: true,
      }],
    });
    expect(continuedCandidate.ok).toBe(true);
    expect(continuedCandidate.notices.join('\n')).toContain('Continue is a beta assumption');
    expect(matchPoe2Candidate(waystone, { className: 'Waystones' }).match?.action).toBe('Show');
    expect(matchPoe2Candidate({
      rules: [{ ...waystone.rules[0]!, conditions: [{ condition: 'WaystoneTier', operator: 'bogus', value: 14 }] }],
    }, { waystoneTier: 14 }).ok).toBe(false);
    expect(matchPoe2Candidate(waystone, null).ok).toBe(false);
  });

  it('allows only exact target style fixture arguments', () => {
    const styles = [
      { action: 'SetFontSize', values: [42] },
      { action: 'SetTextColor', values: [0, 240, 190, 255] },
      { action: 'SetBorderColor', values: [0, 240, 190, 255] },
      { action: 'SetBackgroundColor', values: [0, 75, 30, 255] },
      { action: 'PlayAlertSound', values: [3, 300] },
      { action: 'PlayEffect', values: ['Blue'] },
      { action: 'MinimapIcon', values: [0, 'Blue', 'Diamond'] },
    ] as const;
    for (const style of styles) {
      expect(compilePoe2Candidate({
        rules: [{
          action: 'Show',
          conditions: [{ condition: 'Class', operator: '==', value: 'Waystones' }],
          styles: [style],
        }],
      }).ok, style.action).toBe(true);
    }
  });

  it('round-trips every reviewed probe fixture that the candidate policy permits', () => {
    for (const name of SUPPORTED_FIXTURES) {
      const text = fixture(name);
      const validated = validatePoe2Candidate(text);
      expect(validated.ok, `${name}: ${validated.diagnostics[0]?.message}`).toBe(true);
      const compiled = compilePoe2Candidate(validated.value);
      expect(compiled.ok, `${name}: ${compiled.diagnostics[0]?.message}`).toBe(true);
      expect(compiled.value, name).toBe(text);
    }
  });

  it('rejects fixtures whose conditions are not in the reviewed candidate model', () => {
    for (const name of UNSUPPORTED_FIXTURES) {
      const result = validatePoe2Candidate(fixture(name));
      expect(result.ok, name).toBe(false);
      expect(result.diagnostics.length, name).toBeGreaterThan(0);
    }
  });

  it('preserves the evidence distinction in fixture notices', () => {
    const showHide = validatePoe2Candidate(fixture('show-hide.filter'));
    expect(showHide.ok).toBe(true);
    expect(showHide.notices.join('\n')).toContain('The Waystones Hide block was observed inside the target Show/Hide fixture');
    expect(showHide.notices.join('\n')).toContain('Condition-less Show is the reviewed magenta control fixture only');
    const operators = validatePoe2Candidate(fixture('operators.filter'));
    expect(operators.notices.join('\n')).toContain('WaystoneTier <= 14 matched on the target fixture');
    expect(operators.notices.join('\n')).toContain('The >= operator and tier 15+ branch are beta assumptions');
    const continueFixture = validatePoe2Candidate(fixture('continue.filter'));
    expect(continueFixture.notices.join('\n')).toContain('Continue is a beta assumption');
    const styleFixture = validatePoe2Candidate(fixture('set-font-size.filter'));
    expect(styleFixture.notices.join('\n')).toContain('Style SetFontSize:42 matches a reviewed probe fixture');
  });

  it('reports incomplete items instead of treating them as a non-match', () => {
    const filter: Poe2Filter = {
      rules: [{
        action: 'Show',
        conditions: [{ condition: 'Class', operator: '==', value: 'Waystones' }],
        styles: [{ action: 'SetBorderColor', values: [0, 255, 0, 255] }],
      }],
    };
    const missingClass = matchPoe2Candidate(filter, {});
    expect(missingClass.ok).toBe(false);
    expect(missingClass.match).toBeNull();
    expect(missingClass.diagnostics[0]?.message).toContain('className');
    expect(matchPoe2Candidate(filter, { className: 'Waystones' }).match?.action).toBe('Show');
    expect(matchPoe2Candidate(filter, { className: 'Rings' }).match).toBeNull();
    expect(matchPoe2Candidate(filter, { className: 'Waystones', extra: true }).ok).toBe(false);

    const tierFilter: Poe2Filter = {
      rules: [{
        action: 'Show',
        conditions: [{ condition: 'Class', operator: '==', value: 'Waystones' }, { condition: 'WaystoneTier', operator: '>=', value: 15 }],
        styles: [{ action: 'SetBorderColor', values: [0, 255, 0, 255] }],
      }],
    };
    expect(matchPoe2Filter(tierFilter, { className: 'Waystones', waystoneTier: 15 }).ok).toBe(false);
    expect(matchPoe2Candidate(tierFilter, {}).ok).toBe(false);
    expect(matchPoe2Candidate(tierFilter, { className: 'Waystones', waystoneTier: 15 }).match?.action).toBe('Show');
    expect(matchPoe2Candidate(tierFilter, { className: 'Waystones', waystoneTier: 14 })).toMatchObject({ ok: true, match: null });
  });

  describe('isolated PoE 2 offline starter-candidate', () => {
    it('accepts Show with single Class/BaseType and teal styles, requires magenta fallback', () => {
      const validStarter: Poe2Filter = {
        rules: [
          {
            action: 'Show',
            conditions: [{ condition: 'Class', operator: '==', value: 'Waystones' }],
            styles: [{ action: 'SetBorderColor', values: [0, 240, 190, 255] }],
          },
          {
            action: 'Show',
            conditions: [],
            styles: [{ action: 'SetBorderColor', values: [255, 0, 255, 255] }],
          },
        ],
      };
      const result = compilePoe2StarterCandidate(validStarter);
      expect(result.ok).toBe(true);
      expect(result.notices[0]).toContain('OFFLINE STARTER CANDIDATE ONLY');
      expect(validatePoe2StarterCandidate(result.value!).ok).toBe(true);
      // Candidate policy accepts reviewed variants; starter-candidate is narrower
      expect(compilePoe2Filter(validStarter, 'beta').ok).toBe(false);
    });

    it('accepts Show with BaseType and teal text/font-size', () => {
      const validStarter: Poe2Filter = {
        rules: [
          {
            action: 'Show',
            conditions: [{ condition: 'BaseType', operator: '==', value: 'Gold' }],
            styles: [
              { action: 'SetTextColor', values: [0, 240, 190, 255] },
              { action: 'SetFontSize', values: [42] },
            ],
          },
          {
            action: 'Show',
            conditions: [],
            styles: [{ action: 'SetBorderColor', values: [255, 0, 255, 255] }],
          },
        ],
      };
      const result = compilePoe2StarterCandidate(validStarter);
      expect(result.ok).toBe(true);
    });

    it('rejects unreviewed Hide action variants', () => {
      const invalid = {
        rules: [
          { action: 'Hide', conditions: [{ condition: 'Class', operator: '==', value: 'Crossbows' }], styles: [] },
          { action: 'Show', conditions: [], styles: [{ action: 'SetBorderColor', values: [255, 0, 255, 255] }] },
        ],
      };
      expect(compilePoe2StarterCandidate(invalid).ok).toBe(false);
    });

    it('rejects Continue', () => {
      const invalid = {
        rules: [
          { action: 'Show', conditions: [{ condition: 'Class', operator: '==', value: 'Waystones' }], styles: [], continue: true },
          { action: 'Show', conditions: [], styles: [{ action: 'SetBorderColor', values: [255, 0, 255, 255] }] },
        ],
      };
      expect(compilePoe2StarterCandidate(invalid).ok).toBe(false);
    });

    it('rejects WaystoneTier conditions', () => {
      const invalid = {
        rules: [
          { action: 'Show', conditions: [{ condition: 'WaystoneTier', operator: '>=', value: 15 }], styles: [] },
          { action: 'Show', conditions: [], styles: [{ action: 'SetBorderColor', values: [255, 0, 255, 255] }] },
        ],
      };
      expect(compilePoe2StarterCandidate(invalid).ok).toBe(false);
    });

    it('rejects multiple conditions', () => {
      const invalid = {
        rules: [
          { action: 'Show', conditions: [{ condition: 'Class', operator: '==', value: 'Waystones' }, { condition: 'BaseType', operator: '==', value: 'Gold' }], styles: [] },
          { action: 'Show', conditions: [], styles: [{ action: 'SetBorderColor', values: [255, 0, 255, 255] }] },
        ],
      };
      expect(compilePoe2StarterCandidate(invalid).ok).toBe(false);
    });

    it('allows exact probe style arguments but rejects unprobed values', () => {
      const exactProbeStyle = {
        rules: [
          { action: 'Show', conditions: [{ condition: 'Class', operator: '==', value: 'Waystones' }], styles: [{ action: 'SetBorderColor', values: [0, 255, 0, 255] }] },
          { action: 'Show', conditions: [], styles: [{ action: 'SetBorderColor', values: [255, 0, 255, 255] }] },
        ],
      };
      expect(compilePoe2StarterCandidate(exactProbeStyle).ok).toBe(true);
      const invalid = {
        rules: [
          { action: 'Show', conditions: [{ condition: 'Class', operator: '==', value: 'Waystones' }], styles: [{ action: 'SetBorderColor', values: [23, 45, 67, 255] }] },
          { action: 'Show', conditions: [], styles: [{ action: 'SetBorderColor', values: [255, 0, 255, 255] }] },
        ],
      };
      expect(compilePoe2StarterCandidate(invalid).ok).toBe(false);
    });

    it('rejects missing magenta fallback', () => {
      const invalid = {
        rules: [
          { action: 'Show', conditions: [{ condition: 'Class', operator: '==', value: 'Waystones' }], styles: [{ action: 'SetBorderColor', values: [0, 240, 190, 255] }] },
        ],
      };
      expect(compilePoe2StarterCandidate(invalid).ok).toBe(false);
    });

    it('rejects an early fallback that would shadow later rules', () => {
      const fallback = {
        action: 'Show',
        conditions: [],
        styles: [{ action: 'SetBorderColor', values: [255, 0, 255, 255] }],
      };
      expect(compilePoe2StarterCandidate({ rules: [fallback, fallback] }).ok).toBe(false);
    });

    it('rejects non-magenta fallback', () => {
      const invalid = {
        rules: [
          { action: 'Show', conditions: [{ condition: 'Class', operator: '==', value: 'Waystones' }], styles: [{ action: 'SetBorderColor', values: [0, 240, 190, 255] }] },
          { action: 'Show', conditions: [], styles: [{ action: 'SetBorderColor', values: [0, 255, 0, 255] }] },
        ],
      };
      expect(compilePoe2StarterCandidate(invalid).ok).toBe(false);
    });

    it('rejects unknown registry names', () => {
      const invalid = {
        rules: [
          { action: 'Show', conditions: [{ condition: 'Class', operator: '==', value: 'Rings' }], styles: [{ action: 'SetBorderColor', values: [0, 240, 190, 255] }] },
          { action: 'Show', conditions: [], styles: [{ action: 'SetBorderColor', values: [255, 0, 255, 255] }] },
        ],
      };
      expect(compilePoe2StarterCandidate(invalid).ok).toBe(false);
    });

    it('is not imported outside its isolated directory', () => {
      const offenders: string[] = [];
      for (const file of sourceFiles(SOURCE_DIR)) {
        if (file.includes(`${sep}core${sep}filter${sep}poe2${sep}`)) continue;
        if (/filter\/poe2\/candidate/.test(readFileSync(file, 'utf8'))) offenders.push(file);
      }
      expect(offenders).toEqual([]);
    });
  });

  it('is not imported outside its isolated directory', () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(SOURCE_DIR)) {
      if (file.includes(`${sep}core${sep}filter${sep}poe2${sep}`)) continue;
      if (/filter\/poe2\/candidate/.test(readFileSync(file, 'utf8'))) offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });
});
