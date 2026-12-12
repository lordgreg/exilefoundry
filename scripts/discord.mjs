/**
 * Minimal Discord REST client shared by the repo's two Discord integrations.
 *
 * - `scripts/announce-release.mjs` posts a release announcement through a
 *   webhook, which is unauthenticated and write-only.
 * - `scripts/feedback-poe1/refresh.mjs` reads guide feedback through a bot
 *   token, because reading reactions is not possible through a webhook.
 *
 * Neither path is called from the browser: the site only ever reads the
 * committed data the refresh writes.
 */

const API = 'https://discord.com/api/v10';
const MAX_ATTEMPTS = 5;
const MAX_RETRY_SECONDS = 30;

/**
 * Every payload that carries authored text must prevent mentions: a build or
 * changelog line containing `@here` must never ping the server.
 */
export const NO_MENTIONS = { parse: [] };

export class DiscordRequestError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'DiscordRequestError';
    this.status = status;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * One authenticated bot request. Honours the `retry_after` value Discord sends
 * with a 429 and retries transient upstream failures, then gives up loudly: a
 * refresh that cannot read the channel must not be mistaken for zero votes.
 */
export async function discordRequest(path, { token, method = 'GET', body } = {}) {
  if (!token) throw new Error('DISCORD_BOT_TOKEN is not set.');

  const url = path.startsWith('http') ? path : `${API}${path}`;
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetch(url, {
      method,
      headers: {
        authorization: `Bot ${token}`,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    const retryable = response.status === 429 || response.status >= 500;
    if (retryable && attempt < MAX_ATTEMPTS) {
      const retry = await response.json().catch(() => ({}));
      const seconds = Number(retry.retry_after ?? attempt);
      const delay = Math.min(Math.max(seconds, 0.25), MAX_RETRY_SECONDS);
      await sleep(delay * 1000);
      continue;
    }

    if (!response.ok) {
      throw new DiscordRequestError(
        `Discord rejected ${method} ${path}: ${response.status} ${await response.text()}`,
        response.status,
      );
    }

    if (response.status === 204) return null;
    return response.json();
  }
}

/** Post to a channel webhook. No token is involved: webhooks are write-only. */
export async function postWebhook(webhook, payload) {
  const response = await fetch(webhook, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(
      `Discord rejected the webhook payload: ${response.status} ${await response.text()}`,
    );
  }
}
