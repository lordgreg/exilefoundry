import { describe, expect, it } from 'vitest';
import {
  DOWN_REACTION,
  UP_REACTION,
  feedbackMarker,
  feedbackThreadBody,
  feedbackThreadTitle,
  forumThreadPayload,
  forumThreadUrl,
  parseFeedbackMarker,
  reactionCounts,
} from './discord.ts';

const BUILD = { id: 'boneshatter-juggernaut', name: 'Boneshatter Juggernaut' };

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
  it('carries a stable build marker and links the guide', () => {
    const body = feedbackThreadBody(BUILD);
    expect(body).toContain(feedbackMarker(BUILD.id));
    expect(body).toContain('https://exilefoundry.app/build.html#build=boneshatter-juggernaut');
    expect(body).toContain('not a popularity ranking');
  });

  it('round-trips the marker and ignores messages without one', () => {
    expect(
      parseFeedbackMarker(feedbackThreadBody(BUILD)),
    ).toBe('boneshatter-juggernaut');
    expect(parseFeedbackMarker('Vote with 👍')).toBeUndefined();
  });

  it('names the build in the title without coupling to the marker', () => {
    expect(feedbackThreadTitle(BUILD)).toBe('Boneshatter Juggernaut');
    expect(feedbackMarker('arc-elementalist')).toBe(
      '<!-- buildpath-feedback:arc-elementalist -->',
    );
  });

  it('posts the guide link without allowing mentions', () => {
    const payload = forumThreadPayload(BUILD);
    expect(payload.message.content).toContain(feedbackMarker(BUILD.id));
    expect(payload.message.allowed_mentions).toEqual({ parse: [] });
  });

  it('links a thread by guild and thread id', () => {
    expect(forumThreadUrl('123', '456')).toBe(
      'https://discord.com/channels/123/456',
    );
  });
});
