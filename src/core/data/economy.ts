import { getGamePresets } from './game-presets.ts';
import type { GameId } from '../games/types.ts';

export interface EconomyTiers {
  currency: Record<string, number>;
  fragment: Record<string, number>;
  divination: Record<string, number>;
  uniqueBase: Record<string, number>;
}

export interface CompiledEconomy {
  league: { id: string; name: string };
  /** Time this committed snapshot last meaningfully changed, not last API check. */
  fetchedAt: string;
  source: string;
  divineChaos: number;
  tiers: EconomyTiers;
}

/**
 * The economy snapshot with the hand-written overrides already applied. The raw
 * fetch stays in `generated/poe1/economy.json`; `presets:build` merges the overrides
 * and validates that every override names a real tier entry.
 */
export function getGameEconomy(gameId: GameId): CompiledEconomy {
  if (gameId !== 'poe1') {
    throw new Error(`Economy data is not available for "${gameId}"`);
  }
  return getGamePresets(gameId).economy as unknown as CompiledEconomy;
}

export const ECONOMY = getGameEconomy('poe1');

export const ECONOMY_TIERS = ECONOMY.tiers;
