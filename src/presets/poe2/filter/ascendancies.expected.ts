/**
 * Reviewed source of truth for the PoE 2 filter ascendancy ladder.
 *
 * The full ascendancy graph lives in `src/presets/poe2/ascendancies.yaml`.
 * This list pins the ascendancies exposed by the filter catalogue, so a new or
 * removed filter ascendancy is a deliberate review instead of a silent change.
 */
export type Poe2AscendancyClass =
  | 'Warrior'
  | 'Ranger'
  | 'Huntress'
  | 'Witch'
  | 'Sorceress'
  | 'Mercenary'
  | 'Druid'
  | 'Monk'
  | 'Duelist'
  | 'Shadow';

export interface ExpectedPoe2Ascendancy {
  id: string;
  name: string;
  class: Poe2AscendancyClass;
}

export const EXPECTED_POE2_ASCENDANCIES: ExpectedPoe2Ascendancy[] = [
  { id: 'titan', name: 'Titan', class: 'Warrior' },
  { id: 'warbringer', name: 'Warbringer', class: 'Warrior' },
  { id: 'smith-of-kitava', name: 'Smith of Kitava', class: 'Warrior' },
  { id: 'deadeye', name: 'Deadeye', class: 'Ranger' },
  { id: 'pathfinder', name: 'Pathfinder', class: 'Ranger' },
  { id: 'amazon', name: 'Amazon', class: 'Huntress' },
  { id: 'spirit-walker', name: 'Spirit Walker', class: 'Huntress' },
  { id: 'ritualist', name: 'Ritualist', class: 'Huntress' },
  { id: 'infernalist', name: 'Infernalist', class: 'Witch' },
  { id: 'blood-mage', name: 'Blood Mage', class: 'Witch' },
  { id: 'lich', name: 'Lich', class: 'Witch' },
  { id: 'abyssal-lich', name: 'Abyssal Lich', class: 'Witch' },
  { id: 'stormweaver', name: 'Stormweaver', class: 'Sorceress' },
  { id: 'chronomancer', name: 'Chronomancer', class: 'Sorceress' },
  { id: 'disciple-of-varashta', name: 'Disciple of Varashta', class: 'Sorceress' },
  { id: 'tactician', name: 'Tactician', class: 'Mercenary' },
  { id: 'witchhunter', name: 'Witchhunter', class: 'Mercenary' },
  { id: 'gemling-legionnaire', name: 'Gemling Legionnaire', class: 'Mercenary' },
  { id: 'oracle', name: 'Oracle', class: 'Druid' },
  { id: 'shaman', name: 'Shaman', class: 'Druid' },
  { id: 'martial-artist', name: 'Martial Artist', class: 'Monk' },
  { id: 'invoker', name: 'Invoker', class: 'Monk' },
  { id: 'acolyte-of-chayula', name: 'Acolyte of Chayula', class: 'Monk' },
  { id: 'master-at-arms', name: 'Master at Arms', class: 'Duelist' },
  { id: 'knight', name: 'Knight', class: 'Duelist' },
  { id: 'assassin', name: 'Assassin', class: 'Shadow' },
  { id: 'infiltrator', name: 'Infiltrator', class: 'Shadow' },
];
