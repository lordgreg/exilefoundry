#!/usr/bin/env node
/**
 * Refreshes the baked visitor feedback for every published build guide.
 *
 *   npm run feedback:refresh              # create missing posts, fetch counts
 *   npm run feedback:refresh -- --restyle  # also rewrite titles and bodies
 *   npm run feedback:refresh -- --dry-run  # print the plan, write nothing
 *
 * Each guide, in both games, gets one post in the `#build-feedback` forum
 * channel, and visitors vote with the 👍/👎 reactions on its starter message.
 * This script reads those reactions through the Discord bot API and writes
 * `src/generated/<game>/feedback.json`, so the static site never calls Discord
 * at runtime. It creates a post only when the guide has none, and it leaves
 * `fetchedAt` alone when no count moved, so a quiet day produces no PR.
 *
 * The two games share one forum because build ids are unique across them. PoE 1
 * contributes its active verified builds; every authored PoE 2 guide is published, so
 * all of them are included.
 *
 * Requires a bot with `View Channels`, `Read Message History`, `Create Posts`
 * and `Add Reactions`; `--restyle` also needs `Manage Threads` and
 * `Send Messages in Threads`. Plus:
 *
 *   DISCORD_BOT_TOKEN          bot token
 *   DISCORD_GUILD_ID           server that owns the forum channel
 *   DISCORD_FORUM_CHANNEL_ID   the `#build-feedback` forum channel
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isPoe1Deprecated } from '../../src/core/builds/deprecation.ts';
import { DiscordRequestError, discordRequest } from '../discord.mjs';
import {
  DOWN_REACTION,
  UP_REACTION,
  forumThreadPayload,
  forumThreadUrl,
  gameTagId,
  parseGuideBuildId,
  reactionCounts,
  reactionPath,
} from '../../src/core/discord.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const dryRun = process.argv.includes('--dry-run');
const restyle = process.argv.includes('--restyle');

const token = process.env.DISCORD_BOT_TOKEN;
const guildId = process.env.DISCORD_GUILD_ID;
const forumId = process.env.DISCORD_FORUM_CHANNEL_ID;

/** PoE 1 ships a compiled index; only active builds that passed the gates vote. */
function readPoe1Builds() {
  const index = JSON.parse(
    readFileSync(resolve(root, 'src/generated/poe1/builds/index.json'), 'utf8'),
  );
  return index.builds
    .filter((build) => build.status === 'verified' && !isPoe1Deprecated(build.id))
    .map((build) => ({ id: build.id, name: build.name }));
}

/** PoE 2 guides are authored as published JSON, so there is no gate to filter. */
function readPoe2Builds() {
  const directory = resolve(root, 'src/builds-poe2');
  return readdirSync(directory)
    .filter((name) => name.endsWith('.json'))
    .map((name) =>
      JSON.parse(readFileSync(resolve(directory, name), 'utf8')),
    )
    .map((build) => ({ id: build.id, name: build.name }));
}

const games = [
  {
    game: 'poe1',
    outPath: resolve(root, 'src/generated/poe1/feedback.json'),
    builds: readPoe1Builds(),
  },
  {
    game: 'poe2',
    outPath: resolve(root, 'src/generated/poe2/feedback.json'),
    builds: readPoe2Builds(),
  },
];

/** The starter message is the oldest message in the thread. */
async function readStarterMessage(threadId) {
  const messages = await discordRequest(
    `/channels/${threadId}/messages?after=0&limit=1`,
    { token },
  );
  return Array.isArray(messages) ? messages[0] : undefined;
}

/** Every thread in the forum, active and archived, so adoption never duplicates. */
async function listForumThreads() {
  const threads = [];
  const active = await discordRequest(`/guilds/${guildId}/threads/active`, {
    token,
  });
  for (const thread of active.threads ?? []) {
    if (thread.parent_id === forumId) threads.push(thread.id);
  }

  let before;
  for (let page = 0; page < 10; page += 1) {
    const query = before
      ? `?limit=100&before=${encodeURIComponent(before)}`
      : '?limit=100';
    const archived = await discordRequest(
      `/channels/${forumId}/threads/archived/public${query}`,
      { token },
    );
    const pageThreads = archived.threads ?? [];
    for (const thread of pageThreads) threads.push(thread.id);
    if (!archived.has_more) break;
    before = pageThreads.at(-1)?.thread_metadata?.archive_timestamp;
    if (!before) break;
  }

  return threads;
}

let forumIndex;

/** Marker -> post, built once per run and shared by both games. */
function forumPosts() {
  forumIndex ??= (async () => {
    const byBuild = new Map();
    for (const threadId of await listForumThreads()) {
      const starter = await readStarterMessage(threadId);
      const buildId = starter ? parseGuideBuildId(starter.content) : undefined;
      if (!buildId) continue;
      const found = {
        thread: threadId,
        message: starter.id,
        content: starter.content ?? '',
        ...reactionCounts(starter),
      };
      // Duplicate posts are a human mistake; the oldest one owns the votes.
      const existing = byBuild.get(buildId);
      if (!existing || BigInt(threadId) < BigInt(existing.thread)) {
        byBuild.set(buildId, found);
      }
    }
    return byBuild;
  })();
  return forumIndex;
}

/** Seed both reactions so members click instead of hunting the emoji picker. */
async function seedReactions(threadId, messageId) {
  for (const emoji of [UP_REACTION, DOWN_REACTION]) {
    await discordRequest(
      `/channels/${threadId}/messages/${messageId}/reactions/${reactionPath(emoji)}/@me`,
      { token, method: 'PUT' },
    );
  }
}

/**
 * Rewrite the title, tag and starter message of posts created by an older
 * revision of the copy. Editing a message keeps its reactions, so votes survive
 * a restyle. Opt-in, because it writes to public posts and needs `Manage
 * Threads` and `Send Messages in Threads`.
 */
async function restylePosts({ game, builds, resolved, tagId }) {
  for (const build of builds) {
    const entry = resolved.get(build.id);
    if (!entry) continue;
    const wanted = forumThreadPayload(build, game, tagId);
    const thread = await discordRequest(`/channels/${entry.thread}`, { token });

    const currentTags = thread.applied_tags ?? [];
    const tags = tagId ? [...new Set([...currentTags, tagId])] : currentTags;
    const patch = {};
    if (thread.name !== wanted.name) patch.name = wanted.name;
    if (JSON.stringify(tags) !== JSON.stringify(currentTags)) {
      patch.applied_tags = tags;
    }
    if (Object.keys(patch).length > 0) {
      await discordRequest(`/channels/${entry.thread}`, {
        token,
        method: 'PATCH',
        body: patch,
      });
      console.log(
        `${game} ${build.id}: restyled thread (${Object.keys(patch).join(', ')})`,
      );
    }

    if (entry.content !== wanted.message.content) {
      await discordRequest(
        `/channels/${entry.thread}/messages/${entry.message}`,
        { token, method: 'PATCH', body: wanted.message },
      );
      console.log(`${game} ${build.id}: rewrote the starter message`);
    }
  }
}

async function refreshGame({ game, outPath, builds, tags }) {
  const tagId = gameTagId(tags, game);
  const previous = existsSync(outPath)
    ? JSON.parse(readFileSync(outPath, 'utf8'))
    : null;
  const known = previous?.builds ?? {};

  /** build id -> { thread, message, up, down } */
  const resolved = new Map();

  for (const build of builds) {
    const cached = known[build.id];
    if (!cached?.thread || !cached?.message) continue;
    try {
      const message = await discordRequest(
        `/channels/${cached.thread}/messages/${cached.message}`,
        { token },
      );
      resolved.set(build.id, {
        thread: cached.thread,
        message: cached.message,
        content: message.content ?? '',
        ...reactionCounts(message),
      });
    } catch (error) {
      // A deleted post is recreated; a permission failure is not masked.
      if (error instanceof DiscordRequestError && error.status === 404) continue;
      throw error;
    }
  }

  /** A partial listing must abort before anything is created. */
  const needPost = builds.filter((build) => !resolved.has(build.id));
  if (needPost.length > 0) {
    const found = await forumPosts();
    for (const build of [...needPost]) {
      const post = found.get(build.id);
      if (!post) continue;
      resolved.set(build.id, post);
      needPost.splice(needPost.indexOf(build), 1);
    }
  }

  if (dryRun) {
    console.log(
      `${game}: ${builds.length} builds, ${resolved.size} posts found, ${needPost.length} would be created`,
    );
    for (const build of needPost) {
      const payload = forumThreadPayload(build, game, tagId);
      console.log(`\n${payload.name}\n${payload.message.content}`);
    }
    return false;
  }

  for (const build of needPost) {
    const payload = forumThreadPayload(build, game, tagId);
    const thread = await discordRequest(`/channels/${forumId}/threads`, {
      token,
      method: 'POST',
      body: payload,
    });
    const starter = await readStarterMessage(thread.id);
    if (!starter) {
      throw new Error(
        `${build.id}: created thread ${thread.id} but found no starter message.`,
      );
    }
    await seedReactions(thread.id, starter.id);
    resolved.set(build.id, {
      thread: thread.id,
      message: starter.id,
      content: payload.message.content,
      up: 0,
      down: 0,
    });
    console.log(`${game} ${build.id}: created post ${thread.id}`);
  }

  if (restyle && !dryRun) {
    await restylePosts({ game, builds, resolved, tagId });
  }

  const sorted = [...builds].sort((a, b) => a.id.localeCompare(b.id));
  const entries = {};
  for (const build of sorted) {
    const entry = resolved.get(build.id);
    if (!entry) continue;
    entries[build.id] = {
      thread: entry.thread,
      message: entry.message,
      url: forumThreadUrl(guildId, entry.thread),
      up: entry.up,
      down: entry.down,
    };
  }

  // Keep archived feedback records, but do not read, create or restyle their
  // Discord posts while the guide is deprecated. Reactivation can reuse them.
  if (game === 'poe1') {
    for (const [id, entry] of Object.entries(known)) {
      if (isPoe1Deprecated(id)) entries[id] = entry;
    }
  }
  const orderedEntries = Object.fromEntries(Object.entries(entries).sort(([a], [b]) => a.localeCompare(b)));
  if (previous && JSON.stringify(previous.builds) === JSON.stringify(orderedEntries)) {
    console.log(`${game}: feedback unchanged; fetchedAt left alone`);
    return false;
  }

  writeFileSync(
    outPath,
    `${JSON.stringify(
      { schemaVersion: 1, fetchedAt: new Date().toISOString(), builds: orderedEntries },
      null,
      2,
    )}\n`,
  );
  console.log(
    `${game}: ${Object.values(entries).length} builds, ${Object.values(
      entries,
    ).reduce((total, entry) => total + entry.up + entry.down, 0)} votes`,
  );
  return true;
}

async function main() {
  for (const [name, value] of Object.entries({
    DISCORD_BOT_TOKEN: token,
    DISCORD_GUILD_ID: guildId,
    DISCORD_FORUM_CHANNEL_ID: forumId,
  })) {
    if (!value) throw new Error(`${name} is not set; cannot read guide feedback.`);
  }

  const channel = await discordRequest(`/channels/${forumId}`, { token });
  if (channel.type !== 15) {
    throw new Error(
      `DISCORD_FORUM_CHANNEL_ID points at "${channel.name}" (type ${channel.type}), not a forum channel.`,
    );
  }
  // Forum tags are optional: without them the title still carries the game.
  const tags = channel.available_tags ?? [];

  for (const entry of games) {
    await refreshGame({ ...entry, tags });
  }
  console.log(`feedback refreshed for ${games.length} games`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
