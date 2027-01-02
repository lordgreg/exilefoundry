import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isBotAuthor,
  isEconomyAutomationBranch,
  isEconomyOnlyPathSet,
  selectMatchingPr,
} from './auto-merge-economy.mjs';

test('only economy and upstream automation branches are eligible', () => {
  assert.equal(isEconomyAutomationBranch('automation/refresh-economy'), true);
  assert.equal(isEconomyAutomationBranch('automation/refresh-upstream-123-2'), true);
  assert.equal(isEconomyAutomationBranch('automation/refresh-feedback'), false);
  assert.equal(isEconomyAutomationBranch('feat/economy'), false);
  assert.equal(isEconomyAutomationBranch(undefined), false);
});

test('economy-only change sets exclude code and other upstream sources', () => {
  assert.equal(isEconomyOnlyPathSet(['src/generated/poe2/economy.json']), true);
  assert.equal(
    isEconomyOnlyPathSet([
      'src/generated/poe1/economy.json',
      'src/generated/poe1/presets.json',
    ]),
    true,
  );
  assert.equal(isEconomyOnlyPathSet(['src/generated/poe1/presets.json']), false);
  assert.equal(
    isEconomyOnlyPathSet([
      'src/generated/poe2/economy.json',
      'src/core/data/known-base-types.json',
    ]),
    false,
  );
  assert.equal(isEconomyOnlyPathSet([]), false);
});

test('only a same-repository bot PR at the validated head is selected', () => {
  const head = 'abc123';
  const pr = {
    number: 12,
    headRefOid: head,
    isCrossRepository: false,
    author: { login: 'exilefoundry-app[bot]' },
  };
  assert.equal(isBotAuthor({ login: 'github-actions' }), true);
  assert.equal(isBotAuthor({ login: 'app/exilefoundry-automation' }), true);
  assert.equal(isBotAuthor({ login: 'someone' }), false);
  assert.equal(selectMatchingPr([pr], 'automation/refresh-upstream-1-1', head), pr);
  assert.equal(
    selectMatchingPr([{ ...pr, headRefOid: 'stale' }], 'automation/refresh-upstream-1-1', head),
    null,
  );
  assert.equal(
    selectMatchingPr([{ ...pr, isCrossRepository: true }], 'automation/refresh-upstream-1-1', head),
    null,
  );
  assert.equal(
    selectMatchingPr([{ ...pr, author: { login: 'human' } }], 'automation/refresh-upstream-1-1', head),
    null,
  );
  assert.equal(
    selectMatchingPr([pr, { ...pr, number: 13 }], 'automation/refresh-upstream-1-1', head),
    null,
  );
  assert.equal(selectMatchingPr([pr], 'automation/refresh-feedback', head), null);
});
