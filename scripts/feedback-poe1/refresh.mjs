#!/usr/bin/env node
/**
 * Refreshes the baked visitor feedback for every verified PoE 1 build.
 *
 *   npm run feedback:refresh            # create missing posts, fetch counts
 *   npm run feedback:refresh -- --dry-run
 *
 * Each verified build gets one post in the `#build-feedback` forum channel, and
 * visitors vote with the 👍/👎 reactions on its starter message. This script
 * reads those reactions through the Discord bot API and writes
 * `src/generated/poe1/feedback.json`, so the static site never calls Discord at
 * runtime. It creates a post only when the build has none, and it leaves
 * `fetchedAt` alone when no count moved, so a quiet day produces no PR.
 *
 * Requires a bot with `View Channels`, `Read Message History`, `Create Posts`
 * and `Add Reactions`, plus:
 *
 *   DISCORD_BOT_TOKEN          bot token
 *   DISCORD_GUILD_ID           server that owns the forum channel
 *   DISCORD_FORUM_CHANNEL_ID   the `#build-feedback` forum channel
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DiscordRequestError, discordRequest } from '../discord.mjs';
import {
  DOWN_REACTION,
  UP_REACTION,
  forumThreadPayload,
  forumThreadUrl,
  parseFeedbackMarker,
  reactionCounts,
  reactionPath,
} from '../../src/core/discord.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const outPath = resolve(root, 'src/generated/poe1/feedback.json');
const dryRun = process.argv.includes('--dry-run');

const token = process.env.DISCORD_BOT_TOKEN;
const guildId = process.env.DISCORD_GUILD_ID;
const forumId = process.env.DISCORD_FORUM_CHANNEL_ID;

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

/** Seed both reactions so members click instead of hunting the emoji picker. */
async function seedReactions(threadId, messageId) {
  for (const emoji of [UP_REACTION, DOWN_REACTION]) {
    await discordRequest(
      `/channels/${threadId}/messages/${messageId}/reactions/${reactionPath(emoji)}/@me`,
      { token, method: 'PUT' },
    );
  }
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

  const index = JSON.parse(
    readFileSync(resolve(root, 'src/generated/poe1/builds/index.json'), 'utf8'),
  );
  const verified = index.builds
    .filter((build) => build.status === 'verified')
    .sort((a, b) => a.id.localeCompare(b.id));

  const previous = existsSync(outPath)
    ? JSON.parse(readFileSync(outPath, 'utf8'))
    : null;
  const known = previous?.builds ?? {};

  /** build id -> { thread, message, up, down } */
  const resolved = new Map();

  for (const build of verified) {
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
        ...reactionCounts(message),
      });
    } catch (error) {
      // A deleted post is recreated; a permission failure is not masked.
      if (error instanceof DiscordRequestError && error.status === 404) continue;
      throw error;
    }
  }

  /** A partial listing must abort before anything is created. */
  const needPost = verified.filter((build) => !resolved.has(build.id));
  if (needPost.length > 0) {
    const byBuild = new Map();
    for (const threadId of await listForumThreads()) {
      const starter = await readStarterMessage(threadId);
      const buildId = starter ? parseFeedbackMarker(starter.content) : undefined;
      if (!buildId) continue;
      const found = {
        thread: threadId,
        message: starter.id,
        ...reactionCounts(starter),
      };
      const existing = byBuild.get(buildId);
      // Duplicate posts are a human mistake; the oldest one owns the votes.
      if (!existing || BigInt(threadId) < BigInt(existing.thread)) {
        byBuild.set(buildId, found);
      }
    }
    for (const build of [...needPost]) {
      const found = byBuild.get(build.id);
      if (!found) continue;
      resolved.set(build.id, found);
      needPost.splice(needPost.indexOf(build), 1);
    }
  }

  if (dryRun) {
    console.log(
      `${verified.length} verified builds, ${resolved.size} posts found, ${needPost.length} would be created`,
    );
    for (const build of needPost) {
      const payload = forumThreadPayload(build);
      console.log(`\n${payload.name}\n${payload.message.content}`);
    }
    return;
  }

  for (const build of needPost) {
    const thread = await discordRequest(`/channels/${forumId}/threads`, {
      token,
      method: 'POST',
      body: forumThreadPayload(build),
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
      up: 0,
      down: 0,
    });
    console.log(`${build.id}: created post ${thread.id}`);
  }

  const builds = {};
  for (const build of verified) {
    const entry = resolved.get(build.id);
    if (!entry) continue;
    builds[build.id] = {
      thread: entry.thread,
      message: entry.message,
      url: forumThreadUrl(guildId, entry.thread),
      up: entry.up,
      down: entry.down,
    };
  }

  if (previous && JSON.stringify(previous.builds) === JSON.stringify(builds)) {
    console.log('feedback unchanged; fetchedAt left alone');
    return;
  }

  writeFileSync(
    outPath,
    `${JSON.stringify(
      { schemaVersion: 1, fetchedAt: new Date().toISOString(), builds },
      null,
      2,
    )}\n`,
  );
  console.log(
    `feedback: ${verified.length} builds, ${Object.values(builds).reduce(
      (total, entry) => total + entry.up + entry.down,
      0,
    )} votes`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
