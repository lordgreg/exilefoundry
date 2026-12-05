import { createHash } from 'node:crypto';
import pointModel from '../../../src/poe2/builds/experiments/pob2-point-model.json' with { type: 'json' };
import { contract } from '../pob/oracle.mjs';

if (pointModel.pobCommit !== contract.commit) {
  throw new Error('PoE 2 point model does not match the pinned PoB2 commit');
}
const pointModelSha256 = createHash('sha256').update(JSON.stringify(pointModel)).digest('hex');

// Keep legality facts beside the existing PoE 2 point validator, not in the
// measured PoB2 model: its hash is part of historical report identity.
export const pointAvailabilityRules = Object.freeze({
  ordinary: Object.freeze({
    startingPoints: 0,
    pointsPerLevel: 1,
    questAwardPoints: 0,
    sources: Object.freeze([
      'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/7d6f530cbdab20389ff8bc6ba97a37ac27f74e41/src/Data/QuestRewards.lua',
      'https://www.poe2wiki.net/wiki/Passive_skill',
    ]),
  }),
  ascendancy: Object.freeze({
    pointsPerAwardSet: 2,
    sources: Object.freeze([
      'https://www.poe2wiki.net/wiki/Ascension_Trials',
      'https://www.poe2wiki.net/wiki/Trial_of_the_Sekhemas',
      'https://www.poe2wiki.net/wiki/Trial_of_Chaos',
    ]),
    awardSets: Object.freeze([
      Object.freeze({ set: 1, sekhemasFloor: 1, chaosTrials: 7 }),
      Object.freeze({ set: 2, sekhemasFloor: 2, chaosTrials: 4 }),
      Object.freeze({ set: 3, sekhemasFloor: 3, chaosTrials: 10 }),
      Object.freeze({ set: 4, sekhemasFloor: 4, chaosTrials: null }),
    ]),
    minimumKeyAreaLevels: Object.freeze({
      sekhemasFloor1: 22,
      sekhemasFloor2: 45,
      sekhemasFloor3: 60,
      sekhemasFloor4: 75,
      chaosTrials4: 40,
      chaosTrials7: 55,
      chaosTrials10: 65,
    }),
  }),
});

export function assessOrdinaryPointLegality(level, allocated) {
  if (!Number.isSafeInteger(level) || level < 1 || level > pointModel.constants.levelMax ||
      !Number.isSafeInteger(allocated) || allocated < 0) {
    return { status: 'unknown', available: null, allocated: Number.isSafeInteger(allocated) ? allocated : null };
  }
  const { startingPoints, pointsPerLevel, questAwardPoints } = pointAvailabilityRules.ordinary;
  const available = startingPoints + (level - 1) * pointsPerLevel + questAwardPoints;
  return { status: allocated <= available ? 'pass' : 'fail', available, allocated };
}

export function deriveActs(questRewards) {
  const acts = [{ level: 1, questPoints: 0 }];
  for (const reward of questRewards) {
    if (!Number.isSafeInteger(reward?.act) || !Number.isSafeInteger(reward?.areaLevel) ||
        !Number.isSafeInteger(reward?.points) || reward.points <= 0) {
      throw new Error('Pinned PoB2 quest reward row is invalid');
    }
    const index = reward.act + (reward.type === 'Cruel' ? 3 : 0);
    while (acts.length <= index) acts.push(null);
    if (acts[index] === null) acts[index] = { level: reward.areaLevel, questPoints: reward.points };
    else {
      acts[index].level = Math.max(acts[index].level, reward.areaLevel);
      acts[index].questPoints += reward.points;
    }
  }
  if (acts.some((act) => act === null)) throw new Error('Pinned PoB2 acts contain a missing index');
  for (let index = 1; index < acts.length; index += 1) {
    acts[index].questPoints += acts[index - 1].questPoints;
  }
  return acts;
}

// PoB2 CountAllocNodes returns `used`, which includes weapon-set allocations.
// Derive global ordinary spend only when the returned counts are complete.
export function normalizePointCounts(counts) {
  if (!counts || !['used', 'ascendancy', 'secondaryAscendancy', 'jewelSockets', 'weaponSet1', 'weaponSet2']
    .every((key) => Number.isSafeInteger(counts[key]) && counts[key] >= 0)) return null;
  const ordinary = counts.used - counts.weaponSet1 - counts.weaponSet2;
  if (ordinary < 0) return null;
  return {
    used: counts.used,
    ordinary,
    ascendancy: counts.ascendancy,
    secondaryAscendancy: counts.secondaryAscendancy,
    jewelSockets: counts.jewelSockets,
    weaponSet1: counts.weaponSet1,
    weaponSet2: counts.weaponSet2,
  };
}

export function createPointAccounting(result) {
  const rawCounts = result.pointCounts;
  const counts = normalizePointCounts(rawCounts && {
    used: rawCounts.used ?? rawCounts.ordinary,
    ascendancy: rawCounts.ascendancy,
    secondaryAscendancy: rawCounts.secondaryAscendancy,
    jewelSockets: rawCounts.jewelSockets,
    weaponSet1: rawCounts.weaponSet1,
    weaponSet2: rawCounts.weaponSet2,
  });
  const modifiers = result.pointModifiers;
  const validLevel = Number.isSafeInteger(result.level) && result.level >= 1 &&
    result.level <= pointModel.constants.levelMax;
  const complete = counts && validLevel &&
    Number.isFinite(modifiers?.extraPoints) &&
    Number.isFinite(modifiers?.extraWeaponSetPoints);
  return {
    status: complete ? 'estimated' : 'unknown',
    model: 'pob2-estimate-player-progress',
    sourceCommit: pointModel.pobCommit,
    sourceModelSha256: pointModelSha256,
    counts,
    observedLevel: validLevel ? result.level : null,
    modifiers: {
      extraPoints: Number.isFinite(modifiers?.extraPoints) ? modifiers.extraPoints : null,
      extraWeaponSetPoints: Number.isFinite(modifiers?.extraWeaponSetPoints) ? modifiers.extraWeaponSetPoints : null,
      weaponSetPassivePoints: Number.isFinite(modifiers?.weaponSetPassivePoints) ? modifiers.weaponSetPassivePoints : null,
    },
    estimate: complete ? estimatePlayerProgress({
      used: counts.used,
      weaponSet1Used: counts.weaponSet1,
      weaponSet2Used: counts.weaponSet2,
      extraPoints: modifiers.extraPoints,
      extraWeaponSetPoints: modifiers.extraWeaponSetPoints,
    }) : null,
    gameLegality: 'not-established',
    ascendancyTrialAwards: 'unknown',
  };
}

// Faithful source-level replica of Build:EstimatePlayerProgress. This is a
// PoB2 minimum-level estimate, not a game-rule or live-client legality check.
export function estimatePlayerProgress({
  used,
  weaponSet1Used = 0,
  weaponSet2Used = 0,
  extraPoints = 0,
  extraWeaponSetPoints = 0,
  acts = deriveActs(pointModel.questRewards),
}) {
  for (const [name, value] of Object.entries({ used, weaponSet1Used, weaponSet2Used })) {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error(`${name} must be a non-negative integer`);
  }
  for (const [name, value] of Object.entries({ extraPoints, extraWeaponSetPoints })) {
    if (!Number.isSafeInteger(value)) throw new Error(`${name} must be an integer`);
  }
  if (!Array.isArray(acts) || acts.length < 2) throw new Error('acts must contain the pinned PoB2 act table');

  let act = 0;
  let requiredLevel;
  do {
    act += 1;
    const row = acts[act - 1];
    if (!row) throw new Error(`PoB2 act ${act} is missing`);
    requiredLevel = Math.min(Math.max(
      used + 1 - row.questPoints - extraPoints - Math.min(weaponSet1Used, weaponSet2Used),
      row.level,
    ), pointModel.constants.levelMax);
  } while (act < acts.length && requiredLevel > acts[act].level);

  return {
    requiredLevel,
    act,
    normalPassives: used - Math.min(weaponSet1Used, weaponSet2Used),
    usedMax: pointModel.constants.ordinaryBase + acts.at(-1).questPoints + extraPoints,
    weaponSetCap: acts.at(-1).questPoints + extraWeaponSetPoints,
    ascendancyCap: pointModel.constants.ascendancyCap,
    secondaryAscendancyCap: pointModel.constants.secondaryAscendancyCap,
  };
}
