import type { GameId } from './types';

type PromotionUse = 'cache' | 'convert' | 'publicDisplay' | 'redistribute';

// No reviewed source/use evidence currently authorizes registry promotion.
const policy: Readonly<Record<string, readonly PromotionUse[]>> = Object.freeze({});

export function isPromotionAuthorized(
  sourceId: string,
  game: GameId,
  requires: readonly PromotionUse[],
): boolean {
  const validUses: readonly string[] = ['cache', 'convert', 'publicDisplay', 'redistribute'];
  if (requires.length === 0 || requires.some((use) => !validUses.includes(use))) return false;
  const allowedUses = policy[`${game}:${sourceId}`];
  return Boolean(allowedUses && requires.every((use) => allowedUses.includes(use)));
}
