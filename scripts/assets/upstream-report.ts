/**
 * Scheduled upstream metadata check for the pinned official tree exports.
 *
 * This reads only public GitHub repository metadata: the default branch head
 * commit and the tag list. It never requests, downloads or stores asset bytes,
 * and it never changes a pin. A detected upstream movement is recorded in
 * `docs/review/asset-upstream-state.json` for manual, reviewed adoption; the
 * licensing and manifest validations in docs/ASSET-LICENSING.md still apply.
 */
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { OfficialTreeGame, OfficialTreeKind, OfficialTreeSource } from
  '../../src/core/assets/official-tree/sources.ts';
import { officialTreeSources } from '../../src/core/assets/official-tree/sources.ts';

export interface GithubRepositorySlug {
  readonly owner: string;
  readonly repo: string;
}

export interface GithubTag {
  readonly name: string;
  readonly commit: string;
}

export interface UpstreamProbeSuccess {
  readonly status: 'ok';
  readonly head: string;
  readonly tags: readonly GithubTag[];
}

export interface UpstreamProbeFailure {
  readonly status: 'error';
  readonly reason: string;
}

export type UpstreamProbeResult = UpstreamProbeSuccess | UpstreamProbeFailure;

/** The pinned fields this report needs from an official tree source. */
export interface UpstreamSourceDefinition {
  readonly id: string;
  readonly game: OfficialTreeGame;
  readonly kind: OfficialTreeKind;
  readonly repository: string;
  readonly tag: string;
  readonly commit: string;
}

export interface UpstreamSourceState {
  readonly id: string;
  readonly game: OfficialTreeGame;
  readonly kind: OfficialTreeKind;
  readonly repository: string;
  readonly pinned: {
    readonly tag: string;
    readonly commit: string;
  };
  readonly upstream: {
    readonly head: string;
    readonly latestTag: string | null;
    readonly latestTagCommit: string | null;
    readonly headChanged: boolean;
    readonly tagChanged: boolean;
    readonly tagCommitMatchesPin: boolean;
  };
  readonly updateAvailable: boolean;
}

export interface UpstreamState {
  readonly schemaVersion: 1;
  readonly sources: readonly UpstreamSourceState[];
}

export interface UpstreamSourceFailure {
  readonly id: string;
  readonly game: OfficialTreeGame;
  readonly kind: OfficialTreeKind;
  readonly repository: string;
  readonly status: 'error';
  readonly reason: string;
}

export type UpstreamSourceReport = (UpstreamSourceState & { readonly status: 'ok' }) | UpstreamSourceFailure;

export interface UpstreamStateBuild {
  /** Null whenever any source could not be checked, so state is never invented. */
  readonly state: UpstreamState | null;
  readonly reports: readonly UpstreamSourceReport[];
  readonly failures: readonly UpstreamSourceFailure[];
}

export interface UpstreamStateChange {
  readonly id: string;
  readonly change: 'added' | 'removed' | 'changed';
  readonly fields: readonly string[];
}

const OBJECT_ID = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const SEMVER = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && OBJECT_ID.test(value);
}

function compareIds(a: { readonly id: string }, b: { readonly id: string }): number {
  return compareText(a.id, b.id);
}

/** Parse `https://github.com/<owner>/<repo>` into its owner and repository names. */
export function parseGithubRepository(repository: string): GithubRepositorySlug | null {
  const match = /^https:\/\/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?\/?$/.exec(repository.trim());
  if (!match) return null;
  return { owner: match[1], repo: match[2] };
}

interface ParsedVersion {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
  readonly prerelease: string | null;
}

function parseVersion(name: string): ParsedVersion | null {
  const match = SEMVER.exec(name);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ?? null,
  };
}

function compareVersions(a: ParsedVersion, b: ParsedVersion): number {
  for (const key of ['major', 'minor', 'patch'] as const) {
    if (a[key] !== b[key]) return a[key] - b[key];
  }
  // A release outranks a prerelease of the same core version.
  if (a.prerelease === b.prerelease) return 0;
  if (a.prerelease === null) return 1;
  if (b.prerelease === null) return -1;
  return compareText(a.prerelease, b.prerelease);
}

/**
 * Choose the highest semantic-version tag. Tags that are not versions are
 * ignored; if none parse, there is no comparable latest tag and the report
 * says so instead of guessing from API ordering.
 */
export function selectLatestTag(tags: readonly GithubTag[]): GithubTag | null {
  let best: GithubTag | null = null;
  let bestVersion: ParsedVersion | null = null;
  for (const tag of tags) {
    const version = parseVersion(tag.name);
    if (!version) continue;
    const comparison = bestVersion === null ? 1 : compareVersions(version, bestVersion);
    if (comparison > 0 || (comparison === 0 && best !== null && compareText(tag.name, best.name) > 0)) {
      best = tag;
      bestVersion = version;
    }
  }
  return best;
}

function buildSourceState(
  source: UpstreamSourceDefinition,
  probe: UpstreamProbeSuccess,
): UpstreamSourceState {
  if (!isObjectId(probe.head)) {
    throw new Error(`Upstream head ${JSON.stringify(probe.head)} is not a full commit SHA`);
  }
  const latest = selectLatestTag(probe.tags);
  const latestTag = latest?.name ?? null;
  const latestTagCommit = latest?.commit ?? null;
  const headChanged = probe.head !== source.commit;
  const tagChanged = latestTag !== null && latestTag !== source.tag;
  const tagCommitMatchesPin = latestTag !== source.tag || latestTagCommit === source.commit;
  return {
    id: source.id,
    game: source.game,
    kind: source.kind,
    repository: source.repository,
    pinned: { tag: source.tag, commit: source.commit },
    upstream: {
      head: probe.head,
      latestTag,
      latestTagCommit,
      headChanged,
      tagChanged,
      tagCommitMatchesPin,
    },
    // Movement at either ref is a review signal, not an automatic update. A
    // moved pinned tag (same name, different commit) is an integrity signal.
    updateAvailable: headChanged || tagChanged || !tagCommitMatchesPin,
  };
}

/**
 * Build deterministic upstream state from one probe result per source.
 *
 * Any failed or missing probe makes `state` null. Callers must keep the
 * previous known-good state file in that case rather than writing a partial or
 * error-shaped report.
 */
export function buildUpstreamState(
  sources: readonly UpstreamSourceDefinition[],
  probes: ReadonlyMap<string, UpstreamProbeResult>,
): UpstreamStateBuild {
  const seen = new Set<string>();
  for (const source of sources) {
    if (seen.has(source.id)) throw new Error(`Duplicate official tree source id ${source.id}`);
    seen.add(source.id);
  }

  const reports: UpstreamSourceReport[] = [];
  const entries: UpstreamSourceState[] = [];
  const failures: UpstreamSourceFailure[] = [];

  for (const source of [...sources].sort(compareIds)) {
    const probe = probes.get(source.id);
    if (!probe) {
      const failure: UpstreamSourceFailure = {
        id: source.id,
        game: source.game,
        kind: source.kind,
        repository: source.repository,
        status: 'error',
        reason: 'No upstream probe result was produced',
      };
      failures.push(failure);
      reports.push(failure);
      continue;
    }
    if (probe.status === 'error') {
      const failure: UpstreamSourceFailure = {
        id: source.id,
        game: source.game,
        kind: source.kind,
        repository: source.repository,
        status: 'error',
        reason: probe.reason,
      };
      failures.push(failure);
      reports.push(failure);
      continue;
    }
    let entry: UpstreamSourceState;
    try {
      entry = buildSourceState(source, probe);
    } catch (error) {
      const failure: UpstreamSourceFailure = {
        id: source.id,
        game: source.game,
        kind: source.kind,
        repository: source.repository,
        status: 'error',
        reason: error instanceof Error ? error.message : String(error),
      };
      failures.push(failure);
      reports.push(failure);
      continue;
    }
    entries.push(entry);
    reports.push({ ...entry, status: 'ok' });
  }

  return {
    state: failures.length === 0 ? { schemaVersion: 1, sources: entries } : null,
    reports,
    failures,
  };
}

function normalizeState(state: UpstreamState): UpstreamState {
  return { schemaVersion: 1, sources: [...state.sources].sort(compareIds) };
}

/** Serialize with a fixed key order, LF newline and sources sorted by id. */
export function serializeUpstreamState(state: UpstreamState): string {
  const normalized = normalizeState(state);
  const document = {
    schemaVersion: 1,
    sources: normalized.sources.map((source) => ({
      id: source.id,
      game: source.game,
      kind: source.kind,
      repository: source.repository,
      pinned: {
        tag: source.pinned.tag,
        commit: source.pinned.commit,
      },
      upstream: {
        head: source.upstream.head,
        latestTag: source.upstream.latestTag,
        latestTagCommit: source.upstream.latestTagCommit,
        headChanged: source.upstream.headChanged,
        tagChanged: source.upstream.tagChanged,
        tagCommitMatchesPin: source.upstream.tagCommitMatchesPin,
      },
      updateAvailable: source.updateAvailable,
    })),
  };
  return `${JSON.stringify(document, null, 2)}\n`;
}

function requireString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`${label} must be a non-empty string`);
  }
  return value;
}

function requireBoolean(value: unknown, label: string): boolean {
  if (typeof value !== 'boolean') throw new Error(`${label} must be a boolean`);
  return value;
}

function requireNullableString(value: unknown, label: string): string | null {
  if (value === null) return null;
  return requireString(value, label);
}

function requireGame(value: unknown, label: string): OfficialTreeGame {
  if (value !== 'poe1' && value !== 'poe2') throw new Error(`${label} must be poe1 or poe2`);
  return value;
}

function requireKind(value: unknown, label: string): OfficialTreeKind {
  if (value !== 'passive' && value !== 'atlas') throw new Error(`${label} must be passive or atlas`);
  return value;
}

function parseSourceState(value: unknown, label: string): UpstreamSourceState {
  if (!isPlainObject(value)) throw new Error(`${label} must be an object`);
  const pinned = value.pinned;
  const upstream = value.upstream;
  if (!isPlainObject(pinned)) throw new Error(`${label}.pinned must be an object`);
  if (!isPlainObject(upstream)) throw new Error(`${label}.upstream must be an object`);
  const commit = requireString(pinned.commit, `${label}.pinned.commit`);
  const head = requireString(upstream.head, `${label}.upstream.head`);
  if (!isObjectId(commit)) throw new Error(`${label}.pinned.commit is not a full commit SHA`);
  if (!isObjectId(head)) throw new Error(`${label}.upstream.head is not a full commit SHA`);
  const latestTagCommit = requireNullableString(
    upstream.latestTagCommit,
    `${label}.upstream.latestTagCommit`,
  );
  if (latestTagCommit !== null && !isObjectId(latestTagCommit)) {
    throw new Error(`${label}.upstream.latestTagCommit is not a full commit SHA`);
  }
  return {
    id: requireString(value.id, `${label}.id`),
    game: requireGame(value.game, `${label}.game`),
    kind: requireKind(value.kind, `${label}.kind`),
    repository: requireString(value.repository, `${label}.repository`),
    pinned: {
      tag: requireString(pinned.tag, `${label}.pinned.tag`),
      commit,
    },
    upstream: {
      head,
      latestTag: requireNullableString(upstream.latestTag, `${label}.upstream.latestTag`),
      latestTagCommit,
      headChanged: requireBoolean(upstream.headChanged, `${label}.upstream.headChanged`),
      tagChanged: requireBoolean(upstream.tagChanged, `${label}.upstream.tagChanged`),
      tagCommitMatchesPin: requireBoolean(
        upstream.tagCommitMatchesPin,
        `${label}.upstream.tagCommitMatchesPin`,
      ),
    },
    updateAvailable: requireBoolean(value.updateAvailable, `${label}.updateAvailable`),
  };
}

export function parseUpstreamState(text: string): UpstreamState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Upstream state is not valid JSON');
  }
  if (!isPlainObject(parsed) || parsed.schemaVersion !== 1) {
    throw new Error('Upstream state schemaVersion must be 1');
  }
  if (!Array.isArray(parsed.sources)) throw new Error('Upstream state sources must be an array');
  const seen = new Set<string>();
  const sources = parsed.sources.map((entry, index) => {
    const source = parseSourceState(entry, `Upstream state sources[${index}]`);
    if (seen.has(source.id)) throw new Error(`Upstream state has duplicate source ${source.id}`);
    seen.add(source.id);
    return source;
  });
  return { schemaVersion: 1, sources };
}

const SOURCE_FIELDS = [
  'game',
  'kind',
  'repository',
  'pinned.tag',
  'pinned.commit',
  'upstream.head',
  'upstream.latestTag',
  'upstream.latestTagCommit',
  'upstream.headChanged',
  'upstream.tagChanged',
  'upstream.tagCommitMatchesPin',
  'updateAvailable',
] as const;

function readField(source: UpstreamSourceState, field: (typeof SOURCE_FIELDS)[number]): string | boolean | null {
  switch (field) {
    case 'game': return source.game;
    case 'kind': return source.kind;
    case 'repository': return source.repository;
    case 'pinned.tag': return source.pinned.tag;
    case 'pinned.commit': return source.pinned.commit;
    case 'upstream.head': return source.upstream.head;
    case 'upstream.latestTag': return source.upstream.latestTag;
    case 'upstream.latestTagCommit': return source.upstream.latestTagCommit;
    case 'upstream.headChanged': return source.upstream.headChanged;
    case 'upstream.tagChanged': return source.upstream.tagChanged;
    case 'upstream.tagCommitMatchesPin': return source.upstream.tagCommitMatchesPin;
    case 'updateAvailable': return source.updateAvailable;
  }
}

/** List added, removed and changed sources between two states, sorted by id. */
export function compareUpstreamStates(
  previous: UpstreamState | null,
  next: UpstreamState,
): UpstreamStateChange[] {
  const previousById = new Map((previous?.sources ?? []).map((source) => [source.id, source]));
  const nextById = new Map(next.sources.map((source) => [source.id, source]));
  const changes: UpstreamStateChange[] = [];
  for (const source of [...next.sources].sort(compareIds)) {
    const before = previousById.get(source.id);
    if (!before) {
      changes.push({ id: source.id, change: 'added', fields: [] });
      continue;
    }
    const fields = SOURCE_FIELDS.filter((field) => readField(before, field) !== readField(source, field));
    if (fields.length > 0) changes.push({ id: source.id, change: 'changed', fields });
  }
  for (const source of [...(previous?.sources ?? [])].sort(compareIds)) {
    if (!nextById.has(source.id)) changes.push({ id: source.id, change: 'removed', fields: [] });
  }
  return changes.sort(compareIds);
}

interface GithubResponse {
  readonly body: unknown;
  readonly headers: { get(name: string): string | null };
}

export interface GithubClient {
  get(pathOrUrl: string): Promise<GithubResponse>;
}

export interface GithubClientOptions {
  readonly token?: string | null;
  readonly fetchImpl?: typeof fetch;
  readonly baseUrl?: string;
}

function describeGithubFailure(
  status: number,
  body: unknown,
  headers: { get(name: string): string | null },
): string {
  const message = isPlainObject(body) && typeof body.message === 'string' ? body.message : null;
  const rateLimited = headers.get('x-ratelimit-remaining') === '0';
  if (rateLimited) {
    const reset = headers.get('x-ratelimit-reset');
    const seconds = reset && /^\d+$/.test(reset) ? Number(reset) : null;
    const when = seconds === null ? '' : `; resets at ${new Date(seconds * 1000).toISOString()}`;
    return `GitHub API rate limit exceeded (HTTP ${status})${when}`;
  }
  return `GitHub API request failed (HTTP ${status})${message ? `: ${message}` : ''}`;
}

export function createGithubClient(options: GithubClientOptions = {}): GithubClient {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const baseUrl = options.baseUrl ?? 'https://api.github.com';
  return {
    async get(pathOrUrl) {
      const url = pathOrUrl.startsWith('http') ? pathOrUrl : `${baseUrl}${pathOrUrl}`;
      const headers: Record<string, string> = {
        accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
        'user-agent': 'exilefoundry-asset-upstream-report',
      };
      if (options.token && new URL(url).host === 'api.github.com') {
        headers.authorization = `Bearer ${options.token}`;
      }
      const response = await fetchImpl(url, { headers });
      const text = await response.text();
      let body: unknown = null;
      if (text !== '') {
        try {
          body = JSON.parse(text);
        } catch {
          body = text;
        }
      }
      if (!response.ok) throw new Error(describeGithubFailure(response.status, body, response.headers));
      return { body, headers: response.headers };
    },
  };
}

function nextLink(linkHeader: string | null): string | null {
  if (!linkHeader) return null;
  for (const part of linkHeader.split(',')) {
    const match = /<([^>]+)>\s*;\s*rel="next"/.exec(part.trim());
    if (match) return match[1];
  }
  return null;
}

const MAX_TAG_PAGES = 5;

async function readTags(client: GithubClient, slug: GithubRepositorySlug): Promise<GithubTag[]> {
  const tags: GithubTag[] = [];
  let next: string | null = `/repos/${slug.owner}/${slug.repo}/tags?per_page=100`;
  const seenPages = new Set<string>();
  for (let page = 0; next !== null && page < MAX_TAG_PAGES; page += 1) {
    if (seenPages.has(next)) throw new Error('GitHub tag pagination repeated a page');
    seenPages.add(next);
    const response = await client.get(next);
    if (!Array.isArray(response.body)) throw new Error('GitHub tags response is not an array');
    for (const entry of response.body) {
      if (!isPlainObject(entry)) throw new Error('GitHub tag entry is not an object');
      const name = requireString(entry.name, `Tag entry ${page}`);
      const commit = isPlainObject(entry.commit) ? entry.commit.sha : undefined;
      if (!isObjectId(commit)) throw new Error(`Tag ${name} does not reference a full commit SHA`);
      tags.push({ name, commit });
    }
    next = nextLink(response.headers.get('link'));
  }
  return tags;
}

/** Query one source's public repository metadata. Failures stay per source. */
export async function probeSource(
  client: GithubClient,
  source: UpstreamSourceDefinition,
): Promise<UpstreamProbeResult> {
  try {
    const slug = parseGithubRepository(source.repository);
    if (!slug) throw new Error(`Pinned repository is not a GitHub URL: ${source.repository}`);
    const repository = await client.get(`/repos/${slug.owner}/${slug.repo}`);
    const defaultBranch = isPlainObject(repository.body) ? repository.body.default_branch : undefined;
    if (typeof defaultBranch !== 'string' || defaultBranch.length === 0) {
      throw new Error('GitHub repository response has no default_branch');
    }
    const commit = await client.get(
      `/repos/${slug.owner}/${slug.repo}/commits/${encodeURIComponent(defaultBranch)}`,
    );
    const head = isPlainObject(commit.body) ? commit.body.sha : undefined;
    if (!isObjectId(head)) throw new Error('GitHub default-branch commit has no full commit SHA');
    return { status: 'ok', head, tags: await readTags(client, slug) };
  } catch (error) {
    return { status: 'error', reason: error instanceof Error ? error.message : String(error) };
  }
}

export const UPSTREAM_REPORT_USAGE = [
  'Usage: node scripts/assets/upstream-report.mjs [--state <path>]',
  '',
  'Reads public GitHub metadata only (default-branch head and tags) for the',
  'pinned official tree exports, then writes a deterministic state file when it',
  'changed. Asset bytes are never requested. Adopting a new pin is a separate,',
  'reviewed licensing and manifest change.',
  '',
  'Default state: docs/review/asset-upstream-state.json',
].join('\n');

export interface UpstreamReportArguments {
  readonly statePath: string;
  readonly help: boolean;
}

export function parseUpstreamReportArguments(argv: readonly string[]): UpstreamReportArguments {
  let statePath = 'docs/review/asset-upstream-state.json';
  let help = false;
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--help' || argument === '-h') {
      help = true;
    } else if (argument === '--state' || argument.startsWith('--state=')) {
      const equals = argument.indexOf('=');
      const value = equals !== -1 ? argument.slice(equals + 1) : argv[index + 1];
      if (equals === -1) index += 1;
      if (!value || value.startsWith('--')) throw new Error('--state requires a path');
      statePath = value;
    } else {
      throw new Error(`Unknown argument ${argument}`);
    }
  }
  return { statePath, help };
}

function shortCommit(commit: string): string {
  return commit.slice(0, 12);
}

function formatReportLine(report: UpstreamSourceReport): string {
  if (report.status === 'error') {
    return `  ${report.id} [${report.game}/${report.kind}]: ERROR ${report.reason}`;
  }
  const tagPart = report.upstream.latestTag === null
    ? 'no comparable tag'
    : `latest tag ${report.upstream.latestTag}${report.upstream.tagChanged ? ' (changed)' : ' (unchanged)'}`;
  const headPart = `head ${shortCommit(report.upstream.head)}${report.upstream.headChanged ? ' (moved)' : ' (unchanged)'}`;
  const pinPart = `pinned ${report.pinned.tag}@${shortCommit(report.pinned.commit)}`;
  const verdict = report.updateAvailable ? 'update available for review' : 'no update';
  return `  ${report.id} [${report.game}/${report.kind}]: ${pinPart}, ${headPart}, ${tagPart} -> ${verdict}`;
}

export interface UpstreamReportRunOptions {
  readonly argv: readonly string[];
  readonly env: Readonly<Record<string, string | undefined>>;
  readonly stdout?: Pick<NodeJS.WriteStream, 'write'>;
  readonly stderr?: Pick<NodeJS.WriteStream, 'write'>;
  readonly client?: GithubClient;
  readonly sources?: readonly OfficialTreeSource[];
}

export interface UpstreamReportRunResult {
  readonly exitCode: number;
  readonly changed: boolean;
  readonly statePath: string;
}

function appendGithubOutput(env: Readonly<Record<string, string | undefined>>, line: string): void {
  if (!env.GITHUB_OUTPUT) return;
  appendFileSync(env.GITHUB_OUTPUT, `${line}\n`, 'utf8');
}

/**
 * Run the check. State is written only when every source succeeded and the
 * serialized document differs from the file on disk.
 */
export async function runUpstreamReport(options: UpstreamReportRunOptions): Promise<UpstreamReportRunResult> {
  const stdout = options.stdout ?? process.stdout;
  const stderr = options.stderr ?? process.stderr;
  const args = parseUpstreamReportArguments(options.argv);
  if (args.help) {
    stdout.write(`${UPSTREAM_REPORT_USAGE}\n`);
    return { exitCode: 0, changed: false, statePath: args.statePath };
  }

  const statePath = args.statePath;
  const sources = options.sources ?? officialTreeSources;
  const client = options.client ?? createGithubClient({ token: options.env.GITHUB_TOKEN });
  const probes = new Map<string, UpstreamProbeResult>();
  for (const source of [...sources].sort(compareIds)) {
    probes.set(source.id, await probeSource(client, source));
  }

  const build = buildUpstreamState(sources, probes);
  for (const report of build.reports) stdout.write(`${formatReportLine(report)}\n`);

  if (build.state === null) {
    stderr.write(
      `asset upstream report: ${build.failures.length} of ${sources.length} source(s) failed; `
        + `state left unchanged at ${statePath}\n`,
    );
    return { exitCode: 1, changed: false, statePath };
  }

  const serialized = serializeUpstreamState(build.state);
  let previousText: string | null = null;
  try {
    previousText = readFileSync(statePath, 'utf8');
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT') throw error;
  }

  let previous: UpstreamState | null = null;
  if (previousText !== null) {
    previous = parseUpstreamState(previousText);
  }

  const changes = compareUpstreamStates(previous, build.state);
  if (previousText === serialized) {
    stdout.write(`asset upstream state: no change (${statePath})\n`);
    appendGithubOutput(options.env, 'changed=false');
    return { exitCode: 0, changed: false, statePath };
  }

  mkdirSync(dirname(statePath), { recursive: true });
  writeFileSync(statePath, serialized, 'utf8');
  stdout.write(`asset upstream state: changed (${statePath})\n`);
  for (const change of changes) {
    const detail = change.change === 'changed' ? ` (${change.fields.join(', ')})` : '';
    stdout.write(`  ${change.change} ${change.id}${detail}\n`);
  }
  appendGithubOutput(options.env, 'changed=true');
  return { exitCode: 0, changed: true, statePath };
}

function isEntryPoint(argv: readonly string[]): boolean {
  const entry = argv[1] ?? '';
  return /(?:^|[\\/])upstream-report\.(?:mjs|ts|js)$/.test(entry);
}

if (isEntryPoint(process.argv)) {
  runUpstreamReport({ argv: process.argv.slice(2), env: process.env }).then(
    (result) => {
      process.exitCode = result.exitCode;
    },
    (error: unknown) => {
      process.stderr.write(`asset upstream report failed: ${error instanceof Error ? error.message : String(error)}\n`);
      process.exitCode = 1;
    },
  );
}
