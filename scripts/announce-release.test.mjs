import assert from 'node:assert/strict';
import test from 'node:test';
import { buildPayload, extractSection } from './announce-release.mjs';

const CHANGELOG = `# Changelog

## 0.96.0 — 2026-12-10

Points and ascendancy are a checked ledger

- **Points become a ledger.** The compiler now enforces the budget.

## 0.95.0 — 2026-12-08

Older release

- **An older bullet.** It must not leak into the newer announcement.
`;

test('extractSection returns only the requested release', () => {
  const body = extractSection(CHANGELOG, '0.96.0');
  assert.ok(body.includes('Points become a ledger'));
  assert.ok(!body.includes('Older release'));
  assert.equal(extractSection(CHANGELOG, '0.1.0'), null);
});

test('buildPayload stays inside the embed limits Discord enforces', () => {
  const body = `Summary line\n\n${'x'.repeat(9000)}`;
  const builds = Array.from({ length: 30 }, (_, index) => ({
    id: `build-${index}`,
    name: `Build ${index}`,
    class: 'Witch',
    ascendancyId: 'elementalist',
    mainSkill: 'Arc',
    status: 'verified',
  }));

  const payload = buildPayload({
    version: '1.0.0',
    tag: 'v1.0.0',
    repo: 'lordgreg/exilefoundry',
    body,
    builds,
  });
  const [embed] = payload.embeds;

  assert.ok(embed.title.length <= 256);
  assert.ok(embed.description.length <= 4096);
  assert.ok(embed.fields.length <= 25);
  for (const field of embed.fields) {
    assert.ok(field.name.length <= 256);
    assert.ok(field.value.length <= 1024);
  }
  assert.deepEqual(payload.allowed_mentions, { parse: [] });
});

test('buildPayload skips unpublished and deprecated recommendations', () => {
  const payload = buildPayload({
    version: '1.0.0',
    tag: 'v1.0.0',
    repo: 'lordgreg/exilefoundry',
    body: 'Summary',
    builds: [
      { id: 'verified-build', name: 'Verified', class: 'Witch', status: 'verified' },
      { id: 'draft-build', name: 'Draft', class: 'Witch', status: 'draft' },
      { id: 'arc-elementalist', name: 'Deprecated Arc', class: 'Witch', status: 'verified' },
      { id: 'poe2-build', name: 'PoE 2', class: 'Ranger', game: 'poe2', status: 'verified' },
    ],
  });

  assert.equal(payload.embeds[0].fields.length, 1);
  assert.match(payload.embeds[0].fields[0].value, /verified-build/);
});
