import { describe, expect, it } from 'vitest';
import { POE2_SCOPE_OBLIGATIONS } from './scope-obligations.ts';

describe('PoE 2 0.5.0 scope obligations', () => {
  it('defines version-bound policy landmarks without asserting game evidence', () => {
    expect(POE2_SCOPE_OBLIGATIONS).toMatchObject({
      version: 1,
      game: 'poe2',
      dataVersion: '0.5.0',
    });

    expect(POE2_SCOPE_OBLIGATIONS.scopes).toMatchObject({
      campaign: [
        { key: 'campaign-entry', phase: 'campaign-entry', applicability: 'campaign' },
        { key: 'campaign-endpoint', phase: 'campaign-endpoint', applicability: 'campaign' },
      ],
      'campaign-to-endgame': [
        { key: 'campaign-entry', phase: 'campaign-entry', applicability: 'campaign' },
        { key: 'campaign-endpoint', phase: 'campaign-endpoint', applicability: 'campaign' },
        { key: 'campaign-endgame-handoff', phase: 'campaign-endgame-handoff', applicability: 'campaign-to-endgame' },
        { key: 'endgame-entry', phase: 'endgame-entry', applicability: 'endgame' },
        { key: 'endgame-endpoint', phase: 'endgame-endpoint', applicability: 'endgame' },
      ],
      endgame: [
        { key: 'endgame-entry', phase: 'endgame-entry', applicability: 'endgame' },
        { key: 'endgame-endpoint', phase: 'endgame-endpoint', applicability: 'endgame' },
      ],
      'single-state': [
        { key: 'single-state-snapshot', phase: 'single-state-snapshot', applicability: 'always' },
      ],
    });

    for (const obligations of Object.values(POE2_SCOPE_OBLIGATIONS.scopes)) {
      expect(obligations!.length).toBeGreaterThan(0);
      expect(new Set(obligations!.map(({ key }) => key)).size).toBe(obligations!.length);
      for (const obligation of obligations!) {
        expect(obligation.required).toBe(true);
        expect(obligation.source)
          .toBe('docs/PROGRESSION-DESIGN-229.md#5-objectively-enforceable-coverage-by-scope');
      }
    }
  });
});
