import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUpstreamState,
  compareUpstreamStates,
  createGithubClient,
  parseGithubRepository,
  parseUpstreamState,
  selectLatestTag,
  serializeUpstreamState,
} from './upstream-report.ts';

const PINNED_COMMIT = '550fb34ae7fca9ec4d760a2ac845bb2ba1032ec3';
const MOVED_COMMIT = 'bd87e6512c92b868542eddfb1ba4ea8b6dc2da36';
const TAG_COMMIT = '8d9b16743be1a43faa3cb150673a2335e66335a2';

function source(overrides = {}) {
  return {
    id: 'poe1-passive',
    game: 'poe1',
    kind: 'passive',
    repository: 'https://github.com/grindinggear/skilltree-export',
    tag: '3.30.0',
    commit: PINNED_COMMIT,
    ...overrides,
  };
}

function probe(head, tags) {
  return { status: 'ok', head, tags };
}

function probesById(entries) {
  return new Map(Object.entries(entries));
}

test('unchanged head and tag report no update and serialize deterministically', () => {
  const build = buildUpstreamState(
    [source()],
    probesById({ 'poe1-passive': probe(PINNED_COMMIT, [{ name: '3.30.0', commit: PINNED_COMMIT }]) }),
  );
  assert.equal(build.failures.length, 0);
  assert.ok(build.state);
  const [entry] = build.state.sources;
  assert.equal(entry.upstream.headChanged, false);
  assert.equal(entry.upstream.tagChanged, false);
  assert.equal(entry.upstream.tagCommitMatchesPin, true);
  assert.equal(entry.updateAvailable, false);
  const serialized = serializeUpstreamState(build.state);
  assert.equal(serializeUpstreamState(parseUpstreamState(serialized)), serialized);
  assert.ok(serialized.endsWith('}\n'));
  assert.equal(serialized.includes('timestamp'), false);
});

test('moved head and newer tag set the change flags and updateAvailable', () => {
  const build = buildUpstreamState(
    [source()],
    probesById({
      'poe1-passive': probe(MOVED_COMMIT, [
        { name: '3.30.1', commit: TAG_COMMIT },
        { name: '3.30.0', commit: PINNED_COMMIT },
      ]),
    }),
  );
  assert.ok(build.state);
  const [entry] = build.state.sources;
  assert.equal(entry.upstream.head, MOVED_COMMIT);
  assert.equal(entry.upstream.latestTag, '3.30.1');
  assert.equal(entry.upstream.latestTagCommit, TAG_COMMIT);
  assert.equal(entry.upstream.headChanged, true);
  assert.equal(entry.upstream.tagChanged, true);
  assert.equal(entry.updateAvailable, true);
});

test('a pinned tag that moved upstream is an integrity signal', () => {
  const build = buildUpstreamState(
    [source()],
    probesById({
      'poe1-passive': probe(PINNED_COMMIT, [{ name: '3.30.0', commit: TAG_COMMIT }]),
    }),
  );
  assert.ok(build.state);
  const [entry] = build.state.sources;
  assert.equal(entry.upstream.tagChanged, false);
  assert.equal(entry.upstream.tagCommitMatchesPin, false);
  assert.equal(entry.updateAvailable, true);
});

test('a per-source API failure produces no state and reports the failure', () => {
  const build = buildUpstreamState(
    [
      source(),
      source({ id: 'poe1-atlas', kind: 'atlas', repository: 'https://github.com/grindinggear/atlastree-export' }),
    ],
    probesById({
      'poe1-passive': { status: 'error', reason: 'GitHub API rate limit exceeded' },
      'poe1-atlas': probe(PINNED_COMMIT, []),
    }),
  );
  assert.equal(build.state, null);
  assert.equal(build.failures.length, 1);
  assert.equal(build.failures[0].id, 'poe1-passive');
  assert.equal(build.failures[0].status, 'error');
  assert.match(build.failures[0].reason, /rate limit/);
  const atlas = build.reports.find((report) => report.id === 'poe1-atlas');
  assert.equal(atlas.status, 'ok');
});

test('a missing probe result also fails closed', () => {
  const build = buildUpstreamState([source()], new Map());
  assert.equal(build.state, null);
  assert.equal(build.failures[0].reason, 'No upstream probe result was produced');
});

test('state serialization is stable regardless of input order', () => {
  const first = source();
  const second = source({
    id: 'poe2-passive',
    game: 'poe2',
    repository: 'https://github.com/grindinggear/poe2-skilltree-export',
    tag: '1.0.0',
    commit: TAG_COMMIT,
  });
  const probes = probesById({
    'poe1-passive': probe(PINNED_COMMIT, [{ name: '3.30.0', commit: PINNED_COMMIT }]),
    'poe2-passive': probe(TAG_COMMIT, [{ name: '1.0.0', commit: TAG_COMMIT }]),
  });
  const forward = buildUpstreamState([first, second], probes);
  const reverse = buildUpstreamState([second, first], probes);
  assert.ok(forward.state && reverse.state);
  assert.equal(serializeUpstreamState(forward.state), serializeUpstreamState(reverse.state));
  assert.deepEqual(forward.state.sources.map((entry) => entry.id), ['poe1-passive', 'poe2-passive']);
  assert.deepEqual(parseUpstreamState(serializeUpstreamState(forward.state)), parseUpstreamState(serializeUpstreamState(reverse.state)));
});

test('selectLatestTag picks the highest semantic version and ignores non-version tags', () => {
  assert.equal(selectLatestTag([]), null);
  assert.equal(selectLatestTag([{ name: 'nightly', commit: PINNED_COMMIT }]), null);
  assert.equal(
    selectLatestTag([
      { name: '3.9.0', commit: PINNED_COMMIT },
      { name: 'v3.10.0', commit: MOVED_COMMIT },
      { name: '3.10.0', commit: TAG_COMMIT },
      { name: 'latest', commit: MOVED_COMMIT },
    ]).name,
    'v3.10.0',
  );
  assert.equal(
    selectLatestTag([
      { name: '3.10.0', commit: MOVED_COMMIT },
      { name: '3.10.0-rc1', commit: TAG_COMMIT },
    ]).name,
    '3.10.0',
  );
});

test('compareUpstreamStates lists changed, added and removed sources', () => {
  const before = buildUpstreamState(
    [source()],
    probesById({ 'poe1-passive': probe(PINNED_COMMIT, [{ name: '3.30.0', commit: PINNED_COMMIT }]) }),
  ).state;
  const after = buildUpstreamState(
    [
      source(),
      source({ id: 'poe2-passive', game: 'poe2', kind: 'passive' }),
    ],
    probesById({
      'poe1-passive': probe(MOVED_COMMIT, [{ name: '3.30.1', commit: TAG_COMMIT }]),
      'poe2-passive': probe(PINNED_COMMIT, []),
    }),
  ).state;
  assert.ok(before && after);
  const changes = compareUpstreamStates(before, after);
  assert.deepEqual(changes.map((change) => [change.id, change.change]), [
    ['poe1-passive', 'changed'],
    ['poe2-passive', 'added'],
  ]);
  assert.ok(changes[0].fields.includes('upstream.head'));
  assert.equal(changes[0].fields.includes('pinned.tag'), false);
  assert.deepEqual(compareUpstreamStates(after, after), []);

  const removed = compareUpstreamStates(after, before);
  assert.deepEqual(removed.map((change) => [change.id, change.change]), [
    ['poe1-passive', 'changed'],
    ['poe2-passive', 'removed'],
  ]);
});

test('repository URLs are parsed only for canonical GitHub links', () => {
  assert.deepEqual(parseGithubRepository('https://github.com/grindinggear/skilltree-export'), {
    owner: 'grindinggear',
    repo: 'skilltree-export',
  });
  assert.equal(parseGithubRepository('https://gitlab.com/grindinggear/skilltree-export'), null);
  assert.equal(parseGithubRepository('git@github.com:grindinggear/skilltree-export.git'), null);
});

test('the GitHub token is only sent to api.github.com', async () => {
  const calls = [];
  const client = createGithubClient({
    token: 'secret-token',
    fetchImpl: async (url, init) => {
      calls.push({ url, authorization: init.headers.authorization ?? null });
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        text: async () => '{}',
      };
    },
  });
  await client.get('/repos/example/project');
  await client.get('https://api.github.com/repos/example/project/tags');
  await client.get('https://evil.example/redirect');
  assert.equal(calls[0].authorization, 'Bearer secret-token');
  assert.equal(calls[1].authorization, 'Bearer secret-token');
  assert.equal(calls[2].authorization, null);
});

test('GitHub API retries transient head requests and body transport errors, never retries a 404', async () => {
  const calls = [];
  const client = createGithubClient({
    token: 'secret-token',
    sleep: async () => {},
    fetchImpl: async (url, init) => {
      calls.push({ url, authorization: init.headers.authorization, signal: init.signal });
      if (calls.length === 1) throw new TypeError('fetch failed', { cause: Object.assign(new Error('socket reset'), { code: 'ECONNRESET' }) });
      if (calls.length === 2) return {
        ok: true, status: 200, headers: new Headers(),
        text: async () => { throw new TypeError('terminated', { cause: Object.assign(new Error(), { code: 'UND_ERR_SOCKET' }) }); },
      };
      if (calls.length === 3) return Response.json({ sha: MOVED_COMMIT });
      return Response.json({ message: 'Not Found' }, { status: 404 });
    },
  });
  assert.equal((await client.get('/repos/example/project/commits/master')).body.sha, MOVED_COMMIT);
  assert.equal(calls.length, 3);
  assert.equal(new Set(calls.map(call => call.signal)).size, 3);
  await assert.rejects(() => client.get('/repos/example/project/commits/absent'), /HTTP 404.*attempt 1\/4/);
  assert.equal(calls.length, 4);
  assert.ok(calls.every(call => call.authorization === 'Bearer secret-token'));
});
