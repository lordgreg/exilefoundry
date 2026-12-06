import review from '../../data/poe2-registry-review.json';
import type {
  Poe2Condition,
  Poe2Filter,
  Poe2MatchEvaluation,
  Poe2Policy,
  Poe2Result,
  Poe2Rule,
  Poe2StyleAction,
} from './types.ts';
import { compilePoe2WithPolicy } from './compiler.ts';
import { matchPoe2WithPolicy } from './match.ts';
import { isPoe2RegistryName } from './registry.ts';
import { validatePoe2TextWithPolicy } from './parser.ts';
import {
  POE2_CANDIDATE_STYLE_VARIANTS,
  POE2_PROBED_STYLE_VARIANTS,
  POE2_THEME_STYLE_VARIANTS,
} from './appearance.ts';

/**
 * Exact forms from the reviewed probe fixtures in `src/core/filter/poe2/fixtures/filter-probes/`.
 * Every entry below is present in at least one fixture; nothing is derived by
 * generalising a condition, operator, action or argument.
 */
const CONTROL_RULE = 'Show||SetBorderColor:255,0,255,255|false';
const CONDITION_VARIANTS = new Set([
  'WaystoneTier <= 14',
  'WaystoneTier >= 15',
]);
const STYLE_VARIANTS = new Set([
  ...POE2_CANDIDATE_STYLE_VARIANTS,
  'SetBorderColor:255,0,255,255',
]);

function exactVariant(style: Poe2StyleAction): string {
  return `${style.action}:${style.values.join(',')}`;
}

function ruleVariant(rule: Poe2Rule): string {
  const conditions = rule.conditions.map(
    (condition) => `${condition.condition}${condition.operator}${condition.value}`,
  ).join('&');
  const styles = rule.styles.map(exactVariant).join('&');
  return `${rule.action}|${conditions}|${styles}|${rule.continue === true}`;
}

function reviewedRuleVariants(): Set<string> {
  const variants = new Set<string>([CONTROL_RULE]);
  const greenBorder = 'SetBorderColor:0,255,0,255';
  const blueBorder = 'SetBorderColor:0,0,255,255';
  const blueBackground = 'SetBackgroundColor:0,0,255,255';
  const waystone = 'Class==Waystones';
  for (const { name } of review.classes) {
    variants.add(`Show|Class==${name}|${greenBorder}|false`);
  }
  for (const { name } of review.bases) {
    variants.add(`Show|BaseType==${name}|${greenBorder}|false`);
  }
  variants.add(`Hide|${waystone}||false`);
  variants.add(`Show|${waystone}|SetBorderColor:255,0,255,255|false`);
  for (const [operator, value] of [['<=', 14], ['>=', 15]] as const) {
    const condition = `${waystone}&WaystoneTier${operator}${value}`;
    variants.add(`Show|${condition}|${greenBorder}|false`);
    if (operator === '>=') {
      variants.add(`Show|${condition}|${blueBorder}|false`);
      variants.add(`Show|${condition}|${greenBorder}|true`);
    }
  }
  variants.add(`Show|${waystone}|${blueBackground}|false`);
  for (const style of STYLE_VARIANTS) {
    if (style === greenBorder || style === blueBorder ||
        style === blueBackground || style === 'SetBorderColor:255,0,255,255') continue;
    variants.add(`Show|${waystone}|${style}|false`);
  }
  return variants;
}

const RULE_VARIANTS = reviewedRuleVariants();

function candidatePolicy(channel: 'beta' | 'production'): Poe2Policy {
  return {
    id: 'offline-candidate',
    channel,
    authorizeCondition(condition: Poe2Condition) {
      if (condition.condition === 'Class' || condition.condition === 'BaseType') {
        const evidence = condition.condition === 'Class' ? review.classes : review.bases;
        const entry = evidence.find(({ name }) => name === condition.value);
        return isPoe2RegistryName(condition.condition, condition.value) && entry
          ? null
          : `Unknown ${condition.condition} registry name`;
      }
      return CONDITION_VARIANTS.has(`${condition.condition} ${condition.operator} ${condition.value}`)
        ? null
        : 'WaystoneTier operator/value variant is not reviewed for the offline candidate';
    },
    authorizeRuleAction(rule: Poe2Rule) {
      return RULE_VARIANTS.has(ruleVariant(rule))
        ? null
        : 'Rule combination is not an exact reviewed PoE 2 probe variant';
    },
    authorizeStyle(style: Poe2StyleAction) {
      return STYLE_VARIANTS.has(exactVariant(style))
        ? null
        : `${style.action} arguments are not an exact reviewed probe variant`;
    },
    notices(filter: Poe2Filter) {
      const notices = new Set<string>([
        'OFFLINE BETA CANDIDATE ONLY. No production or site/runtime enablement.',
      ]);
      for (const rule of filter.rules) {
        if (rule.conditions.length === 0) {
          notices.add('Condition-less Show is the reviewed magenta control fixture only; it is not a general fallback capability.');
        }
        if (rule.action === 'Hide' && ruleVariant(rule) === 'Hide|Class==Waystones||false') {
          notices.add('The Waystones Hide block was observed inside the target Show/Hide fixture.');
        }
        if (rule.continue) {
          notices.add('Continue is a beta assumption; target load was observed but the Continue path was not matched.');
        }
        for (const condition of rule.conditions) {
          if (condition.condition === 'WaystoneTier' && condition.operator === '>=') {
            notices.add('The >= operator and tier 15+ branch are beta assumptions; this Show block was not matched on target.');
          }
          if (condition.condition === 'WaystoneTier' && condition.operator === '<=') {
            notices.add('WaystoneTier <= 14 matched on the target fixture.');
          }
          if (condition.condition === 'Class') {
            const entry = review.classes.find(({ name }) => name === condition.value);
            if (entry?.clientMatch !== 'matched') {
              notices.add(`Class "${condition.value}" was load-accepted only; matching was not tested.`);
            }
            if (entry?.clientLoad === 'not-tested') {
              notices.add(`Class "${condition.value}" is wiki-derived; client load was not tested.`);
            }
          }
          if (condition.condition === 'BaseType') {
            const entry = review.bases.find(({ name }) => name === condition.value);
            if (entry?.clientMatch !== 'matched') {
              notices.add(`BaseType "${condition.value}" was load-accepted only; matching was not tested.`);
            }
            if (entry?.clientLoad === 'not-tested') {
              notices.add(`BaseType "${condition.value}" is wiki-derived; client load was not tested.`);
            }
          }
        }
        for (const style of rule.styles) {
          notices.add(`Style ${exactVariant(style)} matches a reviewed probe fixture; other arguments are not enabled.`);
        }
      }
      return [...notices];
    },
  };
}

/**
 * Starter-candidate policy: a narrow offline-only policy for Show-only filters
 * with a single reviewed Class/BaseType condition, shared theme styles or probes,
 * and a required unconditional magenta fallback at the end.
 * This is TEST-ONLY and NOT VERIFIED - not enabled in production.
 */
function starterCandidatePolicy(channel: 'beta' | 'production'): Poe2Policy {
  const MAGENTA_FALLBACK = 'SetBorderColor:255,0,255,255';

  const allowedStyles = new Set([
    ...POE2_CANDIDATE_STYLE_VARIANTS,
    MAGENTA_FALLBACK,
  ]);
  const candidateStyles = POE2_CANDIDATE_STYLE_VARIANTS;
  const allowedRegistryNames = new Set([
    ...review.classes.map((e) => e.name),
    ...review.bases.map((e) => e.name),
  ]);

  return {
    id: 'offline-starter-candidate',
    channel,
    authorizeCondition(condition: Poe2Condition) {
      if (condition.condition === 'Class' || condition.condition === 'BaseType') {
        if (condition.operator !== '==') {
          return 'Starter candidate only allows == operator for Class/BaseType';
        }
        if (!allowedRegistryNames.has(condition.value)) {
          return `Unknown ${condition.condition} registry name for starter candidate`;
        }
        return null;
      }
      return 'Starter candidate does not allow WaystoneTier conditions';
    },
    authorizeRuleAction(rule: Poe2Rule) {
      if (rule.action === 'Hide') {
        return ruleVariant(rule) === 'Hide|Class==Waystones||false'
          ? null
          : 'Starter candidate only allows the exact unstyled Hide Class == "Waystones" probe';
      }
      if (rule.continue) {
        return 'Starter candidate does not allow Continue';
      }
      if (rule.conditions.length === 0) {
        // Fallback rule: must use only magenta fallback style
        for (const style of rule.styles) {
          if (exactVariant(style) !== MAGENTA_FALLBACK) {
            return 'Unconditional fallback must use only the magenta border (255,0,255,255)';
          }
        }
        return null;
      }
      if (rule.conditions.length > 1) {
        return 'Starter candidate allows at most one condition';
      }
      const condition = rule.conditions[0];
      if (condition.condition !== 'Class' && condition.condition !== 'BaseType') {
        return 'Starter candidate only allows Class or BaseType condition';
      }
      if (condition.operator !== '==') {
        return 'Starter candidate only allows == operator';
      }
      if (!allowedRegistryNames.has(condition.value)) {
        return `Unknown ${condition.condition} registry name for starter candidate`;
      }
      // Non-fallback rules: must use only teal styles
      for (const style of rule.styles) {
        if (!candidateStyles.has(exactVariant(style))) {
        return `Non-fallback rule uses an unsupported candidate style; got ${exactVariant(style)}`;
        }
      }
      return null;
    },
    authorizeStyle(style: Poe2StyleAction) {
      const variant = exactVariant(style);
      if (!allowedStyles.has(variant)) {
        return `Starter candidate only allows shared theme/probed styles, font size 42, and magenta fallback; got ${variant}`;
      }
      return null;
    },
    authorizeFilter(filter: Poe2Filter) {
      const lastRule = filter.rules[filter.rules.length - 1]!;
      if (lastRule.conditions.length !== 0) {
        return 'Starter candidate requires an unconditional magenta fallback rule at the end';
      }
      if (lastRule.styles.length !== 1 || exactVariant(lastRule.styles[0]!) !== MAGENTA_FALLBACK) {
        return 'Unconditional fallback must use the magenta border (255,0,255,255)';
      }
      if (filter.rules.slice(0, -1).some((rule) => rule.conditions.length === 0)) {
        return 'An unconditional fallback may only appear as the last rule';
      }
      return null;
    },
    notices(filter: Poe2Filter) {
      const notices = new Set<string>([
        'OFFLINE STARTER CANDIDATE ONLY. Test-only, not verified, no production or site/runtime enablement.',
        'Show rules combine reviewed names and styles; Hide is limited to the exact Waystones probe. Candidate interactions still need target-client testing.',
      ]);
      let hasFallback = false;
      for (const rule of filter.rules) {
        if (rule.conditions.length === 0) {
          hasFallback = true;
          const isMagenta = rule.styles.some((s) => exactVariant(s) === MAGENTA_FALLBACK);
          if (!isMagenta) {
            notices.add('Unconditional fallback must use the magenta border (255,0,255,255)');
          }
        }
        if (rule.action === 'Hide' &&
            ruleVariant(rule) === 'Hide|Class==Waystones||false') {
          notices.add('Hide Class == "Waystones" is the exact observed probe variant; its effect was not independently match-tested on the target client.');
        }
        if (rule.continue) {
          notices.add('Starter candidate does not allow Continue');
        }
        for (const condition of rule.conditions) {
          const entry = [...review.classes, ...review.bases].find(({ name }) => name === condition.value);
          if (entry?.clientMatch !== 'matched') {
            notices.add(`${condition.condition} "${condition.value}" was load-accepted only; matching was not tested.`);
          }
        }
        for (const style of rule.styles) {
          const variant = exactVariant(style);
          if (POE2_PROBED_STYLE_VARIANTS.has(variant)) {
            notices.add(`Style ${variant} uses an exact probe argument; its rule combination and target behavior remain unverified.`);
          } else if (POE2_THEME_STYLE_VARIANTS.has(variant)) {
            notices.add(`Style ${variant} uses the shared PoE 1 theme palette in this local-only candidate; PoE 2 client behavior is unverified.`);
          } else if (variant === MAGENTA_FALLBACK) {
            notices.add('Style SetBorderColor:255,0,255,255 is the required magenta fallback for the unconditional rule.');
          }
        }
      }
      if (!hasFallback) {
        notices.add('Starter candidate requires an unconditional magenta fallback rule at the end');
      }
      return [...notices];
    },
  };
}

/** Explicit offline-only candidate API. Do not import from browser/runtime paths. */
export function compilePoe2Candidate(input: unknown): Poe2Result<string> {
  return compilePoe2WithPolicy(input, candidatePolicy('beta'));
}

/** Offline-only canonical-text check; production is always rejected. */
export function validatePoe2Candidate(text: unknown): Poe2Result<Poe2Filter> {
  return validatePoe2TextWithPolicy(text, candidatePolicy('beta'));
}

/** Offline-only match evaluation with diagnostics for incomplete items. */
export function matchPoe2Candidate(input: unknown, item: unknown): Poe2MatchEvaluation {
  return matchPoe2WithPolicy(input, item, candidatePolicy('beta'));
}

/** Offline-only starter-candidate API. Test-only, not verified, no production enablement. */
export function compilePoe2StarterCandidate(input: unknown): Poe2Result<string> {
  return compilePoe2WithPolicy(input, starterCandidatePolicy('beta'));
}

/** Offline-only starter-candidate canonical-text check; production is always rejected. */
export function validatePoe2StarterCandidate(text: unknown): Poe2Result<Poe2Filter> {
  return validatePoe2TextWithPolicy(text, starterCandidatePolicy('beta'));
}

/** Offline-only starter-candidate match evaluation with diagnostics for incomplete items. */
export function matchPoe2StarterCandidate(input: unknown, item: unknown): Poe2MatchEvaluation {
  return matchPoe2WithPolicy(input, item, starterCandidatePolicy('beta'));
}
