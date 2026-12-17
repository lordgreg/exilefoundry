import { buildGuideUrl } from './build-urls.ts';
import type { FeedbackCounts } from './feedback.ts';
import { SITE_ORIGIN } from './site.ts';

/**
 * Discord payloads for guide feedback.
 *
 * Each published build has one post in the `#build-feedback` forum channel, and
 * visitors vote with the 👍/👎 reactions on its starter message. The scheduled
 * `feedback` Action reads those reactions and bakes the counts into
 * `src/generated/<game>/feedback.json`, so the site never calls Discord at
 * runtime.
 *
 * This module is the pure half: reaction counting and the post text, with no
 * Node or browser APIs. The REST calls live in `scripts/discord.mjs`.
 */

/** The two reactions the site counts; every other reaction is ignored. */
export const UP_REACTION = '👍';
export const DOWN_REACTION = '👎';

/** A forum post older than this still accepts votes, it just stops showing. */
export const THREAD_AUTO_ARCHIVE_MINUTES = 10080;

export type GuideGame = 'poe1' | 'poe2';

/** How a game is written in a post title and in a forum tag. */
export function gameLabel(game: GuideGame): string {
  return game === 'poe2' ? 'PoE 2' : 'PoE 1';
}

/** Emojis arrive as `{ id: null, name }` for unicode reactions. */
export interface DiscordEmoji {
  id: string | null;
  name: string | null;
}

export interface DiscordReaction {
  emoji: DiscordEmoji;
  /** Unique users who reacted, including the reader itself. */
  count: number;
  /** True when the bot that read the message owns this reaction. */
  me?: boolean;
}

export interface DiscordMessage {
  id: string;
  content: string;
  reactions?: readonly DiscordReaction[];
}

/** Forum channels expose the tags a post may carry, and their ids. */
export interface DiscordChannelTag {
  id: string;
  name: string;
}

/**
 * The posted guide URL doubles as the machine-readable identity of a post, so
 * no marker has to be hidden in the body. Discord renders HTML comments
 * literally, and a visible `<!-- -->` line is noise in a public thread.
 */
export function guideUrl(buildId: string, game: GuideGame): string {
  return buildGuideUrl(game, buildId);
}

/** The guide cover Discord shows as the forum card thumbnail. */
export function guideCoverUrl(buildId: string): string {
  return `${SITE_ORIGIN}/builds/${buildId}.webp`;
}

/** The build a starter message belongs to, parsed from its guide link. */
export function parseGuideBuildId(content: string): string | undefined {
  const staticLink =
    /https?:\/\/[^\s)]*\/build\/(?:poe1|poe2)\/([a-z0-9-]+)(?:\.html)?(?=[?#\s)>]|$)/.exec(content);
  if (staticLink) return staticLink[1];
  const legacyLink = /https?:\/\/[^\s)]*\/build\.html(?:\?[^\s)#]*)?#build=([a-z0-9-]+)/.exec(content);
  return legacyLink?.[1];
}

/**
 * Counts votes, not reactions. The bot seeds both reactions on every post so
 * members can click instead of hunting the emoji picker, so its own reaction is
 * subtracted rather than counted as a vote.
 */
export function reactionCounts(
  message: Pick<DiscordMessage, 'reactions'>,
): FeedbackCounts {
  let up = 0;
  let down = 0;
  for (const reaction of message.reactions ?? []) {
    const votes = Math.max(0, reaction.count - (reaction.me ? 1 : 0));
    if (reaction.emoji.name === UP_REACTION) up += votes;
    else if (reaction.emoji.name === DOWN_REACTION) down += votes;
  }
  return { up, down };
}

/**
 * The forum post title. The game is in the title so the forum reads correctly
 * even when the channel has no tags configured.
 */
export function feedbackThreadTitle(
  build: { name: string },
  game: GuideGame,
): string {
  return `[${gameLabel(game)}] ${build.name}`.slice(0, 100);
}

/**
 * The starter message. It invites bug reports and ideas, which is what the
 * thread is for, and keeps one short line saying reactions are not a ranking.
 */
export function feedbackThreadBody(
  build: { id: string; name: string },
  game: GuideGame,
): string {
  return [
    `This post is guide feedback: bugs, questions and ideas for the guide are welcome here.`,
    '',
    `Vote ${UP_REACTION} if the guide worked for you and ${DOWN_REACTION} if it did not. Reactions are feedback, not a ranking — the catalogue order and the editorial rating never move.`,
    '',
    // Suppress Discord's automatic link preview so the cover embed below is
    // the image used for the forum card thumbnail.
    `Guide: <${guideUrl(build.id, game)}>`,
  ].join('\n');
}

/** The tag a game should carry, matched case-insensitively by name. */
export function gameTagId(
  tags: readonly DiscordChannelTag[],
  game: GuideGame,
): string | undefined {
  const wanted = gameLabel(game).replaceAll(' ', '').toLowerCase();
  return tags.find((tag) => tag.name.replaceAll(' ', '').toLowerCase() === wanted)?.id;
}

export interface ForumThreadPayload {
  name: string;
  auto_archive_duration: number;
  message: {
    content: string;
    embeds: [{ image: { url: string } }];
    allowed_mentions: { parse: never[] };
  };
  applied_tags?: string[];
}

/** Body for `POST /channels/{forum_id}/threads`. */
export function forumThreadPayload(
  build: { id: string; name: string },
  game: GuideGame,
  tagId?: string,
): ForumThreadPayload {
  return {
    name: feedbackThreadTitle(build, game),
    auto_archive_duration: THREAD_AUTO_ARCHIVE_MINUTES,
    message: {
      content: feedbackThreadBody(build, game),
      embeds: [{ image: { url: guideCoverUrl(build.id) } }],
      // A build name is authored text; a post must never ping for it.
      allowed_mentions: { parse: [] },
    },
    ...(tagId ? { applied_tags: [tagId] } : {}),
  };
}

/** Public link to a forum post. */
export function forumThreadUrl(guildId: string, threadId: string): string {
  return `https://discord.com/channels/${guildId}/${threadId}`;
}

/** Reaction URL segment for `PUT .../reactions/{emoji}/@me`. */
export function reactionPath(emoji: string): string {
  return encodeURIComponent(emoji);
}
