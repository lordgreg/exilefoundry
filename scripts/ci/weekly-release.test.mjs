import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildReleaseNotes,
  buildReleaseSection,
  bumpPackageJson,
  bumpPackageLock,
  changelogHasVersion,
  formatSubject,
  insertReleaseSection,
  latestVersionTag,
  nextReleaseVersion,
  parseVersionTag,
} from './weekly-release.mjs';

test('latestVersionTag picks the highest semantic version', () => {
  assert.deepEqual(parseVersionTag('v1.11.0'), { major: 1, minor: 11, patch: 0 });
  assert.equal(parseVersionTag('1.11.0'), null);
  assert.equal(latestVersionTag(['v1.9.0', 'v1.10.0', 'v1.2.3', 'preview']), 'v1.10.0');
  assert.throws(() => latestVersionTag([]), /No v\* release tags/);
});

test('nextReleaseVersion bumps minor for feat commits and patch otherwise', () => {
  assert.equal(nextReleaseVersion('v1.11.0', ['fix(filter): correct gold']), '1.11.1');
  assert.equal(nextReleaseVersion('v1.11.0', ['feat(filter): add market tiers']), '1.12.0');
  assert.equal(
    nextReleaseVersion('v1.11.0', ['chore(market-poe2): synchronize upstream data']),
    '1.11.1',
  );
  assert.throws(
    () => nextReleaseVersion('v1.11.0', ['feat(filter)!: break the filter format']),
    /Breaking-change commit/,
  );
});

test('release notes format conventional commits and summarize data syncs', () => {
  assert.equal(formatSubject('feat(filter): add tiers'), '**filter:** add tiers');
  assert.equal(formatSubject('fix: correct link'), '**fix:** correct link');
  assert.deepEqual(
    buildReleaseNotes([
      'feat(filter): add tiers',
      'chore(market-poe2): synchronize upstream data',
      'chore(market-poe1): synchronize upstream data',
      'chore(release): 1.11.0',
    ]),
    [
      '**filter:** add tiers',
      '**Data:** Upstream market, RePoE, PoB and asset snapshots refreshed (2 updates).',
    ],
  );
  assert.deepEqual(buildReleaseNotes(['chore(market-poe2): synchronize upstream data']), [
    '**Data:** Upstream market, RePoE, PoB and asset snapshots refreshed (1 update).',
  ]);
  assert.deepEqual(buildReleaseNotes([]), ['**Maintenance:** Weekly release.']);
});

test('release sections insert before the newest existing release', () => {
  const section = buildReleaseSection({
    version: '1.12.0',
    date: '2027-01-04',
    notes: ['**filter:** add tiers'],
  });
  assert.equal(
    section,
    '## 1.12.0 — 2027-01-04\n\nWeekly release\n\n- **filter:** add tiers',
  );
  const markdown = '# Changelog\n\nAll notable changes.\n\n## 1.11.0 — 2027-01-02\n\nOld\n\n- old';
  const updated = insertReleaseSection(markdown, section);
  assert.equal(
    updated,
    '# Changelog\n\nAll notable changes.\n\n' +
      '## 1.12.0 — 2027-01-04\n\nWeekly release\n\n- **filter:** add tiers\n\n' +
      '## 1.11.0 — 2027-01-02\n\nOld\n\n- old',
  );
  assert.equal(changelogHasVersion(updated, '1.12.0'), true);
  assert.equal(changelogHasVersion(updated, '1.9.0'), false);
});

test('package bump updates only the root version fields', () => {
  const pkg = '{\n  "name": "exilefoundry",\n  "version": "1.11.0",\n  "description": "\\u2014"\n}\n';
  assert.equal(
    bumpPackageJson(pkg, '1.12.0'),
    '{\n  "name": "exilefoundry",\n  "version": "1.12.0",\n  "description": "\\u2014"\n}\n',
  );
  assert.throws(() => bumpPackageJson('{}', '1.12.0'), /no version line/);
  const lock = JSON.stringify({
    name: 'exilefoundry',
    version: '1.11.0',
    lockfileVersion: 3,
    packages: { '': { name: 'exilefoundry', version: '1.11.0' } },
  }, null, 2) + '\n';
  assert.deepEqual(JSON.parse(bumpPackageLock(lock, '1.12.0')), {
    name: 'exilefoundry',
    version: '1.12.0',
    lockfileVersion: 3,
    packages: { '': { name: 'exilefoundry', version: '1.12.0' } },
  });
});
