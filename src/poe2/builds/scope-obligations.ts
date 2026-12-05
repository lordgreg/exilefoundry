import type { ScopeObligationRegistry } from '../../core/builds/progression.ts';

/**
 * Policy landmarks for authored guide coverage, not claims about game mechanics.
 * The PoE 2 adapter must prove each landmark from pinned specialist evidence.
 */
export const POE2_SCOPE_OBLIGATIONS = {
  version: 1,
  game: 'poe2',
  dataVersion: '0.5.0',
  scopes: {
    campaign: [
      {
        key: 'campaign-entry',
        phase: 'campaign-entry',
        required: true,
        source: 'docs/PROGRESSION-DESIGN-229.md#5-objectively-enforceable-coverage-by-scope',
        applicability: 'campaign',
      },
      {
        key: 'campaign-endpoint',
        phase: 'campaign-endpoint',
        required: true,
        source: 'docs/PROGRESSION-DESIGN-229.md#5-objectively-enforceable-coverage-by-scope',
        applicability: 'campaign',
      },
    ],
    'campaign-to-endgame': [
      {
        key: 'campaign-entry',
        phase: 'campaign-entry',
        required: true,
        source: 'docs/PROGRESSION-DESIGN-229.md#5-objectively-enforceable-coverage-by-scope',
        applicability: 'campaign',
      },
      {
        key: 'campaign-endpoint',
        phase: 'campaign-endpoint',
        required: true,
        source: 'docs/PROGRESSION-DESIGN-229.md#5-objectively-enforceable-coverage-by-scope',
        applicability: 'campaign',
      },
      {
        key: 'campaign-endgame-handoff',
        phase: 'campaign-endgame-handoff',
        required: true,
        source: 'docs/PROGRESSION-DESIGN-229.md#5-objectively-enforceable-coverage-by-scope',
        applicability: 'campaign-to-endgame',
      },
      {
        key: 'endgame-entry',
        phase: 'endgame-entry',
        required: true,
        source: 'docs/PROGRESSION-DESIGN-229.md#5-objectively-enforceable-coverage-by-scope',
        applicability: 'endgame',
      },
      {
        key: 'endgame-endpoint',
        phase: 'endgame-endpoint',
        required: true,
        source: 'docs/PROGRESSION-DESIGN-229.md#5-objectively-enforceable-coverage-by-scope',
        applicability: 'endgame',
      },
    ],
    endgame: [
      {
        key: 'endgame-entry',
        phase: 'endgame-entry',
        required: true,
        source: 'docs/PROGRESSION-DESIGN-229.md#5-objectively-enforceable-coverage-by-scope',
        applicability: 'endgame',
      },
      {
        key: 'endgame-endpoint',
        phase: 'endgame-endpoint',
        required: true,
        source: 'docs/PROGRESSION-DESIGN-229.md#5-objectively-enforceable-coverage-by-scope',
        applicability: 'endgame',
      },
    ],
    'single-state': [
      {
        key: 'single-state-snapshot',
        phase: 'single-state-snapshot',
        required: true,
        source: 'docs/PROGRESSION-DESIGN-229.md#5-objectively-enforceable-coverage-by-scope',
        applicability: 'always',
      },
    ],
  },
} as const satisfies ScopeObligationRegistry;
