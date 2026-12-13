import type { GameId } from '../../core/games/types.ts';
import raw from '../../generated/quest-rewards.json';

export interface ChecklistEntry {
  id: string;
  act: number;
  /** The quest or the area that holds the reward. */
  objective: string;
  /** What the player permanently gains. */
  reward: string;
  /** Area or quest name, when the source names one. */
  where?: string;
}

interface GeneratedReward {
  id: string;
  act: number;
  objective: string;
  reward: string;
  where?: string;
}

/** Permanent campaign rewards, in act order, in one shape for both games. */
export const CHECKLISTS: Record<GameId, readonly ChecklistEntry[]> = raw as Record<
  GameId,
  GeneratedReward[]
>;

export const GAME_LABEL: Record<GameId, string> = {
  poe1: 'Path of Exile 1',
  poe2: 'Path of Exile 2',
};

export function actsOf(entries: readonly ChecklistEntry[]): number[] {
  return [...new Set(entries.map((entry) => entry.act))].sort((a, b) => a - b);
}

/** "Kill Beira of the Rotten Pack · Clearfell", or just the quest name. */
export function whereLine(entry: ChecklistEntry): string {
  return entry.where ? `${entry.objective} · ${entry.where}` : entry.objective;
}
