import { describe, expect, it } from 'vitest';
import { assetOperations, decideOperations, type AssetPolicy } from './permissions';

describe('asset permission contract', () => {
  it('defines the complete supported operation enum', () => {
    expect(assetOperations).toEqual([
      'access',
      'cache',
      'convert',
      'display',
      'redistribute',
      'commercial',
    ]);
  });

  it('leaves every operation unresolved when no policy grants exist', () => {
    const policy: AssetPolicy = new Map();
    const decisions = decideOperations(policy, 'unreviewed-source', assetOperations);

    expect(decisions).toEqual(assetOperations.map((operation) => ({
      operation,
      state: 'unresolved',
      evidenceRef: null,
    })));
  });

  it('returns no decisions for an empty operation list', () => {
    expect(decideOperations(new Map(), 'unreviewed-source', [])).toEqual([]);
  });
});
