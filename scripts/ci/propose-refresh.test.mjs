import assert from 'node:assert/strict';
import test from 'node:test';

import {
  AUTOMATION_BRANCH_PREFIX,
  BOT_EMAIL,
  deterministicTitle,
  findNonBotCommits,
  isAllowedPath,
  isAutomationBranch,
  isBotCommit,
  normalizeRepoPath,
  parseAllowlist,
  parseCommitLines,
  unexpectedPaths,
  shouldDispatchCI,
} from './propose-refresh.mjs';

test('normalizeRepoPath strips leading and trailing separators', () => {
  assert.equal(normalizeRepoPath('./src/generated/poe1/economy.json'), 'src/generated/poe1/economy.json');
  assert.equal(normalizeRepoPath('src/generated/poe1/economy.json/'), 'src/generated/poe1/economy.json');
  assert.equal(normalizeRepoPath('src//generated/./poe1/economy.json'), 'src/generated/poe1/economy.json');
  assert.equal(normalizeRepoPath('src\\generated\\poe1\\economy.json'), 'src/generated/poe1/economy.json');
});

test('normalizeRepoPath rejects absolute, escaping, and empty paths', () => {
  assert.throws(() => normalizeRepoPath('/etc/passwd'), /must be relative/);
  assert.throws(() => normalizeRepoPath('C:\\temp\\file'), /must be relative/);
  assert.throws(() => normalizeRepoPath('../outside'), /Unsafe repository path/);
  assert.throws(() => normalizeRepoPath('src/../../outside'), /Unsafe repository path/);
  assert.throws(() => normalizeRepoPath('   '), /empty/);
  assert.throws(() => normalizeRepoPath(42), /must be a string/);
});

test('parseAllowlist normalizes, drops blanks, and de-duplicates', () => {
  assert.deepEqual(
    parseAllowlist(
      './src/generated/poe1/economy.json, src/generated/poe2/economy.json ,, ' +
        'src/generated/poe1/economy.json',
    ),
    ['src/generated/poe1/economy.json', 'src/generated/poe2/economy.json'],
  );
});

test('isAllowedPath matches exact files and directory descendants', () => {
  const allowlist = [
    'src/generated/poe1/economy.json',
    'src/generated/poe1/presets',
  ];
  assert.equal(isAllowedPath('src/generated/poe1/economy.json', allowlist), true);
  assert.equal(isAllowedPath('src/generated/poe1/presets/poe1.json', allowlist), true);
  assert.equal(isAllowedPath('src/generated/poe1/presets/nested/poe1.json', allowlist), true);
  assert.equal(isAllowedPath('src/generated/poe1/economy.json.bak', allowlist), false);
  assert.equal(isAllowedPath('src/generated/poe2/economy.json', allowlist), false);
  assert.equal(isAllowedPath('src/generated/poe1/presetsx/file', allowlist), false);
});

test('unexpectedPaths reports only paths the allowlist does not cover', () => {
  const allowlist = ['src/generated/poe1/feedback.json'];
  assert.deepEqual(
    unexpectedPaths(
      ['src/generated/poe1/feedback.json', 'src/generated/poe1/economy.json', 'src/ui/App.tsx'],
      allowlist,
    ),
    ['src/generated/poe1/economy.json', 'src/ui/App.tsx'],
  );
});

test('isAutomationBranch requires the automation/refresh- prefix and a suffix', () => {
  assert.equal(isAutomationBranch(`${AUTOMATION_BRANCH_PREFIX}economy`), true);
  assert.equal(isAutomationBranch(AUTOMATION_BRANCH_PREFIX), false);
  assert.equal(isAutomationBranch('chore/economy'), false);
  assert.equal(isAutomationBranch('automation/other'), false);
  assert.equal(isAutomationBranch(undefined), false);
});

test('deterministicTitle validates the category and builds the chore message', () => {
  assert.equal(deterministicTitle('economy'), 'chore(economy): refresh generated data');
  assert.equal(deterministicTitle('feedback'), 'chore(feedback): refresh generated data');
  assert.throws(() => deterministicTitle('Economy Tiers'), /Invalid category/);
});

test('parseCommitLines reads hash, author, and committer fields', () => {
  const output = [
    `abc123\u001f${BOT_EMAIL}\u001f${BOT_EMAIL}`,
    'def456\u001fhuman@example.com\u001fhuman@example.com',
    '',
  ].join('\n');
  assert.deepEqual(parseCommitLines(output), [
    { hash: 'abc123', authorEmail: BOT_EMAIL, committerEmail: BOT_EMAIL },
    { hash: 'def456', authorEmail: 'human@example.com', committerEmail: 'human@example.com' },
  ]);
});

test('isBotCommit requires both the author and committer to be the bot', () => {
  assert.equal(
    isBotCommit({ authorEmail: BOT_EMAIL, committerEmail: BOT_EMAIL }),
    true,
  );
  assert.equal(
    isBotCommit({ authorEmail: BOT_EMAIL, committerEmail: 'maintainer@example.com' }),
    false,
  );
  assert.equal(
    isBotCommit({ authorEmail: 'maintainer@example.com', committerEmail: BOT_EMAIL }),
    false,
  );
});

test('findNonBotCommits returns every human or mixed-authored commit', () => {
  const commits = parseCommitLines([
    `aaa\u001f${BOT_EMAIL}\u001f${BOT_EMAIL}`,
    'bbb\u001fmaintainer@example.com\u001fmaintainer@example.com',
    `ccc\u001fmaintainer@example.com\u001f${BOT_EMAIL}`,
  ].join('\n'));
  assert.deepEqual(
    findNonBotCommits(commits).map((commit) => commit.hash),
    ['bbb', 'ccc'],
  );
});


test('GitHub App publication never dispatches duplicate CI; legacy mode does', () => {
  assert.equal(shouldDispatchCI('pull_request'), false);
  assert.equal(shouldDispatchCI('workflow_dispatch'), true);
  assert.equal(shouldDispatchCI(''), true);
  assert.throws(() => shouldDispatchCI('unexpected'), /Invalid automation CI trigger/);
});
