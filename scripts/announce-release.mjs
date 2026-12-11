#!/usr/bin/env node
/**
 * Posts a release announcement to the community Discord.
 *
 * The GitHub Release is the source of truth: this reads the matching section
 * from CHANGELOG.md, adds a field for every guide the release introduced, and
 * sends one embed to the webhook in `DISCORD_ANNOUNCEMENTS_WEBHOOK`.
 *
 * A missing webhook is not an error. The announcement is a courtesy on top of
 * a release that has already shipped, so it must never block or fail one.
 *
 * Usage:
 *   node scripts/announce-release.mjs --version 0.96.0 --tag v0.96.0 \
 *     --builds src/generated/poe1/builds/arc-elementalist.json
 *
 * Add `--dry-run` to print the payload instead of posting it.
 */
import { readFile } from 'node:fs/promises';

const SITE = 'https://exilefoundry.app';
const EMBED_DESCRIPTION_LIMIT = 4096;
const EMBED_DESCRIPTION_BUDGET = 3500;
const EMBED_TITLE_LIMIT = 256;
const EMBED_FIELD_LIMIT = 25;
const ANNOUNCED_BUILD_LIMIT = 8;

/**
 * Discord rejects a payload that exceeds any of its documented limits, so
 * every authored string is clamped before it reaches the webhook.
 */
function clamp(text, limit) {
  const value = String(text ?? '').trim();
  if (value.length <= limit) return value;
  return `${value.slice(0, limit - 1).trimEnd()}\u2026`;
}

export function extractSection(changelog, version) {
  const lines = changelog.split('\n');
  const start = lines.findIndex((line) => line.startsWith(`## ${version} `));
  if (start === -1) return null;

  const end = lines.findIndex(
    (line, index) => index > start && line.startsWith('## '),
  );
  return lines
    .slice(start + 1, end === -1 ? undefined : end)
    .join('\n')
    .trim();
}

function titleCase(value) {
  return String(value)
    .split('-')
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(' ');
}

/**
 * PoE 2 guides are authored but not published on the site, so they are never
 * announced: a field would link a guide nobody can open.
 */
export function isAnnounceable(build) {
  if (!build || build.status !== 'verified' || !build.id || !build.name) {
    return false;
  }
  return (build.game ?? 'poe1') === 'poe1';
}

export function describeBuild(build) {
  const role = [build.class, build.ascendancyId ? titleCase(build.ascendancyId) : null]
    .filter(Boolean)
    .join(' / ');
  const skill = build.mainSkill ? ` \u2014 ${build.mainSkill}` : '';
  return {
    name: clamp(build.name, EMBED_TITLE_LIMIT),
    value: clamp(
      `${role}${skill}\n[Open the guide](${SITE}/build.html#build=${build.id})`,
      EMBED_DESCRIPTION_LIMIT,
    ),
  };
}

export function buildPayload({ version, tag, repo, body, builds = [] }) {
  const lines = body.split('\n');
  const summaryIndex = lines.findIndex((line) => line.trim().length > 0);
  const summary = summaryIndex === -1 ? '' : lines[summaryIndex].trim();
  // The summary is the embed title, so the description starts after it.
  const description = lines
    .slice(summaryIndex + 1)
    .join('\n')
    .trim();
  const fields = builds
    .filter(isAnnounceable)
    .slice(0, ANNOUNCED_BUILD_LIMIT)
    .map(describeBuild);

  const embed = {
    title: clamp(`v${version} \u2014 ${summary}`, EMBED_TITLE_LIMIT),
    url: `https://github.com/${repo}/releases/tag/${tag}`,
    description: clamp(description || summary, EMBED_DESCRIPTION_BUDGET),
    footer: { text: `ExileFoundry \u00b7 changelog: ${SITE}/changelog.html` },
  };
  if (fields.length > 0) {
    embed.fields = fields.slice(0, EMBED_FIELD_LIMIT);
  }

  return {
    username: 'ExileFoundry',
    // A changelog line can contain `@here`; a webhook must never ping for it.
    allowed_mentions: { parse: [] },
    embeds: [embed],
  };
}

export async function postPayload(webhook, payload) {
  const response = await fetch(webhook, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(
      `Discord rejected the announcement: ${response.status} ${await response.text()}`,
    );
  }
}

function readArg(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
}

async function readBuilds(paths) {
  const builds = [];
  for (const path of paths) {
    try {
      builds.push(JSON.parse(await readFile(path, 'utf8')));
    } catch (error) {
      console.warn(`Skipping ${path}: ${error.message}`);
    }
  }
  return builds;
}

async function main() {
  const tag = readArg('tag') ?? process.env.GITHUB_REF_NAME ?? '';
  const version = readArg('version') ?? tag.replace(/^v/, '');
  const repo = readArg('repo') ?? process.env.GITHUB_REPOSITORY ?? 'lordgreg/exilefoundry';
  const changelogPath = readArg('changelog') ?? 'CHANGELOG.md';
  const buildPaths = (readArg('builds') ?? '')
    .split(',')
    .map((path) => path.trim())
    .filter(Boolean);

  if (!version || !tag) {
    throw new Error('A release version and tag are required.');
  }

  const body = extractSection(await readFile(changelogPath, 'utf8'), version);
  if (!body) {
    throw new Error(`No ${version} section found in ${changelogPath}.`);
  }

  const payload = buildPayload({
    version,
    tag,
    repo,
    body,
    builds: await readBuilds(buildPaths),
  });

  if (process.argv.includes('--dry-run')) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  const webhook = process.env.DISCORD_ANNOUNCEMENTS_WEBHOOK;
  if (!webhook) {
    console.log('DISCORD_ANNOUNCEMENTS_WEBHOOK is not set; skipping the announcement.');
    return;
  }

  await postPayload(webhook, payload);
  console.log(`Announced v${version} to the community Discord.`);
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
