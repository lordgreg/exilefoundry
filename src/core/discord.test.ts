import { describe, expect, it } from 'vitest';
import {
  DOWN_REACTION,
  UP_REACTION,
  feedbackThreadBody,
  feedbackThreadTitle,
  forumThreadPayload,
  forumThreadUrl,
  gameLabel,
  gameTagId,
  guideCoverUrl,
  guideUrl,
  parseGuideBuildId,
  reactionCounts,
} from './discord.ts';

const BUILD = { id: 'flicker-strike-slayer', name: 'Flicker Strike Slayer' };

describe('feedback reactions', () => {
  it('counts thumbs up and thumbs down and ignores every other reaction', () => {
    expect(
      reactionCounts({
        reactions: [
          { emoji: { id: null, name: UP_REACTION }, count: 4 },
          { emoji: { id: null, name: DOWN_REACTION }, count: 1 },
          { emoji: { id: null, name: '🔥' }, count: 9 },
        ],
      }),
    ).toEqual({ up: 4, down: 1 });
    expect(reactionCounts({})).toEqual({ up: 0, down: 0 });
    expect(reactionCounts({ reactions: [] })).toEqual({ up: 0, down: 0 });
  });

  it('does not count the seeded reaction the bot added itself', () => {
    expect(
      reactionCounts({
        reactions: [
          { emoji: { id: null, name: UP_REACTION }, count: 6, me: true },
          { emoji: { id: null, name: DOWN_REACTION }, count: 2, me: true },
        ],
      }),
    ).toEqual({ up: 5, down: 1 });

    expect(
      reactionCounts({
        reactions: [{ emoji: { id: null, name: UP_REACTION }, count: 1, me: true }],
      }),
    ).toEqual({ up: 0, down: 0 });
  });
});

describe('feedback post text', () => {
  it('links the guide and offers the thread for bugs and ideas', () => {
    const body = feedbackThreadBody(BUILD, 'poe1');
    expect(body).toContain(`<${guideUrl(BUILD.id, 'poe1')}>`);
    expect(body).toContain('bugs, questions and ideas');
    expect(body).toContain('not a ranking');
  });

  it('embeds the guide cover for the forum card thumbnail', () => {
    const cover = `https://exilefoundry.app/builds/${BUILD.id}.webp`;
    expect(guideCoverUrl(BUILD.id)).toBe(cover);
    expect(forumThreadPayload(BUILD, 'poe1').message.embeds).toEqual([
      { image: { url: cover } },
    ]);
  });

  it('carries no HTML comment, which Discord would print literally', () => {
    expect(feedbackThreadBody(BUILD, 'poe1')).not.toContain('<!--');
    expect(forumThreadPayload(BUILD, 'poe1').message.content).not.toContain('<!--');
  });

  it('reads the build back out of the posted guide link', () => {
    expect(parseGuideBuildId(feedbackThreadBody(BUILD, 'poe1'))).toBe(
      'flicker-strike-slayer',
    );
    // Works for both site origins and for any message that links a guide.
    expect(
      parseGuideBuildId('see https://dev.exilefoundry.app/build.html#build=arc-stormweaver'),
    ).toBe('arc-stormweaver');
    expect(parseGuideBuildId('Vote with 👍')).toBeUndefined();
  });

  it('routes new PoE 2 links to PoE 2 and adopts legacy posts for the same guide', () => {
    const build = { id: 'arc-stormweaver', name: 'Arc Stormweaver' };
    const newLink = 'https://exilefoundry.app/build/poe2/arc-stormweaver.html';
    const oldLink = 'https://exilefoundry.app/build.html#build=arc-stormweaver';
    const { message } = forumThreadPayload(build, 'poe2');

    expect.soft(message.content).toContain(newLink);
    expect.soft(parseGuideBuildId(newLink)).toBe(build.id);
    expect(
      parseGuideBuildId('https://preview.exilefoundry.app/build/poe2/arc-stormweaver'),
    ).toBe(build.id);
    expect(parseGuideBuildId(oldLink)).toBe(build.id);
    expect(forumThreadPayload(BUILD, 'poe1').message.content).toContain(
      'https://exilefoundry.app/build/poe1/flicker-strike-slayer.html',
    );
  });

  it('puts the game in the title so the forum reads without tags', () => {
    expect(feedbackThreadTitle(BUILD, 'poe1')).toBe(
      '[PoE 1] Flicker Strike Slayer',
    );
    expect(feedbackThreadTitle(BUILD, 'poe2')).toBe(
      '[PoE 2] Flicker Strike Slayer',
    );
    expect(gameLabel('poe2')).toBe('PoE 2');
  });

  it('applies the forum tag when the channel defines one', () => {
    const tags = [
      { id: '10', name: 'PoE 1' },
      { id: '20', name: 'POE2' },
    ];
    expect(gameTagId(tags, 'poe1')).toBe('10');
    expect(gameTagId(tags, 'poe2')).toBe('20');
    expect(gameTagId([], 'poe1')).toBeUndefined();

    expect(forumThreadPayload(BUILD, 'poe2', '20').applied_tags).toEqual(['20']);
    expect(forumThreadPayload(BUILD, 'poe2').applied_tags).toBeUndefined();
  });

  it('posts the guide link without allowing mentions', () => {
    expect(forumThreadPayload(BUILD, 'poe1').message.allowed_mentions).toEqual({
      parse: [],
    });
  });

  it('links a thread by guild and thread id', () => {
    expect(forumThreadUrl('123', '456')).toBe(
      'https://discord.com/channels/123/456',
    );
  });
});
