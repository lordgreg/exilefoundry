/**
 * How Path of Exile 2 awards ascendancy points.
 *
 * PoE 2 has no Labyrinth. Ascendancy points arrive in two-point awards from
 * the Trials of Ascendancy, and either trial can supply the endgame awards.
 *
 * Verified 0.5 facts:
 * - Awards 1-2: Act 2, Trial of the Sekhemas, Balbala's Barya (defeat Balbala
 *   in Traitor's Passage).
 * - Awards 3-4: Act 3, Trial of Chaos, Chimeral Inscribed Ultimatum (defeat
 *   Xyclucian in the Chimeral Wetlands).
 * - Awards 5-6: endgame, either trial - a Djinn Barya at area level 60+ with
 *   three floors, or a ten-room Inscribed Ultimatum at area level 75+.
 * - Awards 7-8: endgame, either trial - a Djinn Barya at area level 75+ with
 *   four floors plus Zarokh, the Temporal, or a ten-room Inscribed Ultimatum
 *   plus the Trialmaster (3 Fate fragments).
 */

export interface Poe2TrialMilestone {
  /** Two-point award index, 1-4. Each award grants two ascendancy points. */
  award: 1 | 2 | 3 | 4;
  /** Display label for the pair, e.g. "Points 1–2". */
  points: string;
  /** Where the award comes from; the endgame pairs accept either trial. */
  trial: 'Trial of the Sekhemas' | 'Trial of Chaos' | 'Endgame trial';
  /** Act or endgame band the award becomes available in. */
  when: string;
  /** The encounter or area requirement that unlocks the award. */
  requirement: string;
}

function pointPair(award: number): string {
  return `Points ${(award - 1) * 2 + 1}–${award * 2}`;
}

export const POE2_TRIAL_POINTS: readonly Poe2TrialMilestone[] = [
  {
    award: 1,
    points: pointPair(1),
    trial: 'Trial of the Sekhemas',
    when: 'Act 2',
    requirement: "Balbala's Barya (defeat Balbala in Traitor's Passage)",
  },
  {
    award: 2,
    points: pointPair(2),
    trial: 'Trial of Chaos',
    when: 'Act 3',
    requirement:
      'Chimeral Inscribed Ultimatum (defeat Xyclucian in the Chimeral Wetlands)',
  },
  {
    award: 3,
    points: pointPair(3),
    trial: 'Endgame trial',
    when: 'Endgame',
    requirement:
      'Djinn Barya area level 60+ (3 floors) or a 10-room Inscribed Ultimatum (area level 75+)',
  },
  {
    award: 4,
    points: pointPair(4),
    trial: 'Endgame trial',
    when: 'Endgame',
    requirement:
      'Djinn Barya area level 75+ (4 floors plus Zarokh, the Temporal) or a 10-room Inscribed Ultimatum plus the Trialmaster (3 Fate fragments)',
  },
];

export function poe2TrialMilestone(award: number): Poe2TrialMilestone | undefined {
  return POE2_TRIAL_POINTS.find((milestone) => milestone.award === award);
}
