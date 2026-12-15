import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse as parseYaml } from 'yaml';
import {
  buildQuestPointLevels,
  emptyCheckpointError,
  loadQuestPointLevels,
  passivePointBudget,
  phaseError,
  pointBudget,
  verifyAscendancy,
  verifyChangelog,
  verifyPointBudget,
} from './verify.mjs';

function guide({ ascendancy = 'Stormweaver', steps, allocations, order = [] }) {
  return {
    game: 'poe2',
    ascendancy,
    steps: { leveling: { sub: steps } },
    tree: { checkpoints: {}, ascendancyAllocations: allocations },
    ascendancyOrder: order,
  };
}

/**
 * A minimal ascendancy graph: node 1 is the ascendancy start and every other
 * node is a real node reachable over the supplied topology edges.
 */
function geometryFor(nodes, edges) {
  return {
    nodes: [
      { id: '1', name: 'Stormweaver', ascendancyName: 'Stormweaver', notable: false },
      ...nodes.map((node) => ({ ascendancyName: 'Stormweaver', notable: false, ...node })),
    ],
    topologyEdges: edges.map(([a, b]) => [String(a), String(b)]),
  };
}

function notable(id, name) {
  return { id: String(id), name, notable: true };
}

function small(id, name) {
  return { id: String(id), name, notable: false };
}

test('changelog rejects duplicate date and season even with different notes or nonadjacent entries', () => {
  const changelog = [
    { date: '2026-12-11', season: 'conquerors-of-wraeclast', notes: ['Initial update.'] },
    { date: '2026-12-12', season: 'conquerors-of-wraeclast', notes: ['Next update.'] },
    { date: '2026-12-11', season: 'conquerors-of-wraeclast', notes: ['Revised notes.'] },
  ];
  assert.deepEqual(verifyChangelog({ changelog }, 'sample.json'), [
    'sample.json: duplicate changelog date/season 2026-12-11 / conquerors-of-wraeclast (entries 1 and 3); consolidate into one entry',
  ]);
});

test('changelog allows the same day in different seasons and the same season on different days', () => {
  const changelog = [
    { date: '2026-12-11', season: 'forbidden-rites', notes: ['Old league.'] },
    { date: '2026-12-11', season: 'conquerors-of-wraeclast', notes: ['New league.'] },
    { date: '2026-12-12', season: 'conquerors-of-wraeclast', notes: ['Next update.'] },
  ];
  assert.deepEqual(verifyChangelog({ changelog }), []);
});

test('quest point table', () => {
  assert.equal(pointBudget(1), 0);
  assert.equal(pointBudget(11), 0);
  assert.equal(pointBudget(12), 4);
  assert.equal(pointBudget(24), 4);
  assert.equal(pointBudget(28), 8);
  assert.equal(pointBudget(64), 24);
});

test('the quest table is derived from per-act totals', () => {
  const table = buildQuestPointLevels({ 1: 2, 2: 2 }, { 1: 10, 2: 20 });
  assert.deepEqual(table, [
    { maxLevel: 9, points: 0 },
    { maxLevel: 19, points: 2 },
    { maxLevel: 100, points: 4 },
  ]);
  assert.equal(pointBudget(9, table), 0);
  assert.equal(pointBudget(10, table), 2);
});

test('PoE 2 quest rewards derive 24 points', () => {
  const table = loadQuestPointLevels();
  assert.equal(table.at(-1).points, 24);
  assert.deepEqual(table, [
    { maxLevel: 11, points: 0 },
    { maxLevel: 27, points: 4 },
    { maxLevel: 43, points: 8 },
    { maxLevel: 50, points: 12 },
    { maxLevel: 63, points: 16 },
    { maxLevel: 100, points: 24 },
  ]);
});

test('PoE 1 quest rewards derive 23 points, or 24 with kill-all', () => {
  const data = parseYaml(
    readFileSync(new URL('../../src/presets/poe1/quest-rewards.yaml', import.meta.url), 'utf8'),
  );
  const exceptions = {
    'An End to Hunger': { points: 2 },
    'Web of Secrets': { points: 0 },
    'The Way Forward': { act: 2 },
  };
  const pointsByAct = {};
  for (const quest of data.quests ?? []) {
    const book = (quest.rewards ?? []).find((reward) =>
      String(reward.item ?? '').startsWith('Book of Skill'),
    );
    if (!book) continue;
    const exception = exceptions[quest.name] ?? {};
    if (exception.points === 0) continue;
    const act = exception.act ?? quest.act;
    pointsByAct[act] = (pointsByAct[act] ?? 0) + (exception.points ?? 1);
  }
  const table = buildQuestPointLevels(pointsByAct, {
    1: 12,
    2: 22,
    3: 32,
    4: 40,
    5: 44,
    6: 50,
    7: 54,
    8: 60,
    9: 64,
    10: 67,
  });
  assert.equal(table.at(-1).points, 23);
  assert.equal(pointBudget(12, table), 2);
  assert.equal(pointBudget(54, table), 15);
  assert.equal(table.at(-1).points + 1, 24);
});

test('passive budget is level - 1 plus quest points', () => {
  assert.equal(passivePointBudget(1), 0);
  assert.equal(passivePointBudget(12), 15);
  assert.equal(passivePointBudget(24), 27);
  assert.equal(passivePointBudget(64), 87);
});

test('a checkpoint may spend its whole budget but not one point more', () => {
  const budget = passivePointBudget(12);
  const legal = guide({
    steps: [{ id: 'step-12', level: 12 }],
    allocations: {},
  });
  legal.tree.checkpoints = { 'step-12': Array.from({ length: budget }, (_, index) => index + 1) };
  assert.deepEqual(verifyPointBudget(legal), []);

  const over = guide({
    steps: [{ id: 'step-12', level: 12 }],
    allocations: {},
  });
  over.tree.checkpoints = {
    'step-12': Array.from({ length: budget + 1 }, (_, index) => index + 1),
  };
  const errors = verifyPointBudget(over);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /step "step-12" at level 12 has 16 passive nodes; budget is 15/);
});

test('nine ascendancy points are an error', () => {
  const nodes = Array.from({ length: 9 }, (_, index) => notable(index + 2, `Notable ${index}`));
  const edges = [[1, 2], ...Array.from({ length: 8 }, (_, index) => [index + 2, index + 3])];
  const geometry = geometryFor(nodes, edges);
  const allocations = { endgame: Array.from({ length: 9 }, (_, index) => index + 2) };
  const errors = verifyAscendancy(
    guide({ steps: [{ id: 'endgame', level: 100 }], allocations }),
    geometry,
  );
  assert.ok(errors.some((error) => /awards 9 points/.test(error)), errors.join('\n'));
});

test('three allocated points are legal after the second trial', () => {
  const geometry = geometryFor(
    [notable(2, 'A'), notable(3, 'B'), notable(4, 'C')],
    [[1, 2], [2, 3], [3, 4]],
  );
  const allocations = { endgame: [2, 3, 4] };
  const errors = verifyAscendancy(
    guide({ steps: [{ id: 'endgame', level: 100 }], allocations }),
    geometry,
  );
  assert.deepEqual(errors, []);
});

test('a two-node award of only smalls is legal', () => {
  const geometry = geometryFor([small(2, 'Small A'), small(3, 'Small B')], [[1, 2], [2, 3]]);
  const allocations = { endgame: [2, 3] };
  const errors = verifyAscendancy(
    guide({ steps: [{ id: 'endgame', level: 100 }], allocations }),
    geometry,
  );
  assert.deepEqual(errors, []);
});

test('a duplicated ascendancy node is an error', () => {
  const geometry = geometryFor([notable(2, 'A')], [[1, 2]]);
  const allocations = { endgame: [2, 2] };
  const errors = verifyAscendancy(
    guide({ steps: [{ id: 'endgame', level: 100 }], allocations }),
    geometry,
  );
  assert.ok(errors.some((error) => /repeats a node/.test(error)), errors.join('\n'));
});

test('an ascendancy award before level 22 is an error', () => {
  const geometry = geometryFor([notable(2, 'A'), notable(3, 'B')], [[1, 2], [2, 3]]);
  const allocations = { campaign: [2, 3] };
  const errors = verifyAscendancy(
    guide({ steps: [{ id: 'campaign', level: 20 }], allocations }),
    geometry,
  );
  assert.ok(errors.some((error) => /level 22/.test(error)), errors.join('\n'));
});

/** A connected chain of notables, all reachable from the start node 1. */
function chainGeometry(count) {
  return geometryFor(
    Array.from({ length: count }, (_, index) => notable(index + 2, `Notable ${index}`)),
    [[1, 2], ...Array.from({ length: count - 1 }, (_, index) => [index + 2, index + 3])],
  );
}

function respecSteps() {
  return [
    { id: 'early', level: 45 },
    { id: 'mid', level: 60 },
    { id: 'late', level: 75 },
    { id: 'endgame', level: 100 },
  ];
}

/**
 * Two branches from the start: the campaign pair 2-3 and the endgame run
 * 4-11, so a refunded campaign pair does not disconnect the new allocation.
 */
function respecGeometry() {
  const nodes = Array.from({ length: 10 }, (_, index) => notable(index + 2, `Notable ${index}`));
  const edges = [[1, 2], [2, 3], [1, 4]];
  for (let id = 4; id < 11; id += 1) edges.push([id, id + 1]);
  return geometryFor(nodes, edges);
}

const RESPEC_ALLOCATIONS = {
  early: [2, 3],
  mid: [2, 3, 4, 5, 6, 7],
  late: [2, 3, 4, 5, 6, 7, 8, 9],
  endgame: [4, 5, 6, 7, 8, 9, 10, 11],
};

test('ten unique nodes over time are legal, with no respec note required', () => {
  const geometry = respecGeometry();
  const errors = verifyAscendancy(
    guide({ steps: respecSteps(), allocations: RESPEC_ALLOCATIONS }),
    geometry,
  );
  assert.deepEqual(errors, []);
});

test('ten points allocated at one step are an error', () => {
  const geometry = chainGeometry(10);
  const allocations = { endgame: Array.from({ length: 10 }, (_, index) => index + 2) };
  const errors = verifyAscendancy(
    guide({ steps: [{ id: 'endgame', level: 100 }], allocations }),
    geometry,
  );
  assert.ok(errors.some((error) => /awards 10 points/.test(error)), errors.join('\n'));
});

test('an odd number of newly added nodes is legal with earned points', () => {
  const geometry = chainGeometry(10);
  const allocations = { early: [2, 3], endgame: [2, 3, 4, 5, 6] };
  const errors = verifyAscendancy(
    guide({
      steps: [{ id: 'early', level: 45 }, { id: 'endgame', level: 100 }],
      allocations,
    }),
    geometry,
  );
  assert.deepEqual(errors, []);
});

test('an order notable that is never allocated is an error', () => {
  const geometry = chainGeometry(10);
  const allocations = { endgame: [2, 3, 4, 5, 6, 7, 8, 9] };
  const errors = verifyAscendancy(
    guide({
      steps: [{ id: 'endgame', level: 100 }],
      allocations,
      order: [{ node: 'notable-9' }],
    }),
    geometry,
  );
  assert.ok(errors.some((error) => /never allocated/.test(error)), errors.join('\n'));
});

test('an order notable respecced out later is still legal', () => {
  const geometry = respecGeometry();
  const errors = verifyAscendancy(
    guide({
      steps: respecSteps(),
      allocations: RESPEC_ALLOCATIONS,
      order: [{ node: 'notable-0' }],
    }),
    geometry,
  );
  assert.deepEqual(errors, []);
});

test('a maps step cannot start before the campaign ends', () => {
  assert.match(phaseError('maps', 45), /maps at level 45; maps starts at level 52/);
  assert.equal(phaseError('maps', 52), null);
  assert.equal(phaseError('leveling', 60), null);
});

test('an empty checkpoint is an error after level 1', () => {
  assert.equal(emptyCheckpointError('guide', 'level-1', 1), null);
  assert.match(
    emptyCheckpointError('guide', 'step-2', 2),
    /checkpoint "step-2" is empty/,
  );
});

test('an unconnected ascendancy node is an error', () => {
  const geometry = geometryFor([notable(2, 'A'), notable(3, 'B')], [[1, 2]]);
  const allocations = { endgame: [2, 3] };
  const errors = verifyAscendancy(
    guide({ steps: [{ id: 'endgame', level: 100 }], allocations }),
    geometry,
  );
  assert.ok(errors.some((error) => /not connected/.test(error)), errors.join('\n'));
});

test('one point from a not-yet-earned trial is still illegal', () => {
  const errors = verifyAscendancy(guide({steps: [{id: 'early', level: 39}], allocations: {early: [2,3,4]}}), chainGeometry(3));
  assert.ok(errors.some(error => /need level 40/.test(error)));
});

test('shared gameplay checks keep weapon sets separate and distinguish unknowns from proven errors', async () => {
  const { checkGameplay } = await import('../gameplay-checks.mjs');
  const facts = [
    {check:'reservation', context:'sceptre Spirit', source:'pinned configuration A', status:'validated', available:250, required:230},
    {check:'reservation', context:'maul Spirit', source:'pinned configuration B', status:'validated', available:150, required:230},
    {check:'acquisition', context:'unknown drop', status:'unknown', satisfied:false},
    {check:'target', context:'eligible minion', source:'pinned skill fact', status:'validated', satisfied:false},
    {check:'socket-capacity', context:'early links', source:'pinned configuration', status:'observed', available:2, required:3},
    {check:'equipment-requirement', context:'weapon level', source:'pinned item requirement', status:'validated', available:20, required:30},
    {check:'respec', context:'refund affordability', status:'inferred', satisfied:false},
  ];
  const result = checkGameplay([{id:'step', gameplay:{playable:false, facts}}], {checkpoints:{}});
  assert.equal(result.errors.length, 6);
  assert.ok(result.errors.some(e => e.includes('maul Spirit')));
  assert.ok(!result.errors.some(e => e.includes('sceptre Spirit')));
  assert.ok(result.warnings.some(e => e.includes('unknown drop')));
  assert.ok(result.warnings.some(e => e.includes('refund affordability')));
});

test('reservation checks distinguish explicitly verified zero from missing or unknown costs', async () => {
  const { checkGameplay } = await import('../gameplay-checks.mjs');
  const facts = [
    {check:'reservation', context:'verified zero', source:'owner in-game Skills panel observation 2026-12-15', status:'verified', available:30, required:0},
    {check:'reservation', context:'missing numeric fields', source:'pinned configuration', status:'validated', satisfied:true},
    {check:'reservation', context:'unknown text cost', source:'pinned data has no numeric field', status:'unknown', satisfied:true},
  ];
  const result = checkGameplay([{id:'step', gameplay:{facts}}], {checkpoints:{step: []}});
  assert.equal(result.errors.length, 0);
  assert.ok(!result.warnings.some(warning => warning.includes('verified zero')));
  assert.ok(result.warnings.some(warning => warning.includes('missing numeric fields') && /zero is not assumed/.test(warning)));
  assert.ok(result.warnings.some(warning => warning.includes('unknown text cost')));

  const unmet = checkGameplay([{
    id: 'step',
    gameplay: { facts: [
      { check: 'reservation', context: 'verified unmet reservation', source: 'pinned configuration', status: 'validated', satisfied: false },
    ] },
  }], { checkpoints: { step: [] } });
  assert.equal(unmet.errors.length, 1);
  assert.match(unmet.errors[0], /verified prerequisite not met/);
});

test('meta gem remains in the linked socket group in the exported XML', async () => {
  const { buildSkillGroups } = await import('./export-pob2.mjs');
  const record = (name, extra = {}) => ({
    name,
    support: false,
    meta: false,
    variantId: name,
    skillId: `${name}Player`,
    id: `Metadata/Items/Gems/${name}`,
    naturalMaxLevel: 20,
    ...extra,
  });
  const gemsByName = {
    Blasphemy: [record('Blasphemy', { meta: true })],
    Vulnerability: [record('Vulnerability')],
    'Rapid Attacks II': [record('Rapid Attacks II', { support: true })],
  };
  const result = buildSkillGroups({
    level: 100,
    main: 'Vulnerability',
    gems: [{ slot: 'Curse', gems: ['Blasphemy', 'Vulnerability', 'Rapid Attacks II'] }],
  }, gemsByName);
  assert.deepEqual(result.warnings, []);
  assert.equal(result.skills.length, 1);
  const xml = result.skills[0];
  assert.equal((xml.match(/<Skill /g) ?? []).length, 1);
  assert.match(xml, /nameSpec="Blasphemy"/);
  assert.match(xml, /nameSpec="Vulnerability"/);
  assert.match(xml, /nameSpec="Rapid Attacks II"/);
  assert.ok(xml.indexOf('nameSpec="Blasphemy"') > xml.indexOf('<Skill '));
});

test('Blasphemy meta link is not an ambiguous multi-active group', async () => {
  const { checkGameplay } = await import('../gameplay-checks.mjs');
  const gemData = {
    game: 'poe2',
    gems: {
      Blasphemy: [{ kind: 'skill' }],
      Vulnerability: [{ kind: 'skill' }],
    },
  };
  const result = checkGameplay([
    { id: 'curse', gems: [{ slot: 'Curse', gems: ['Blasphemy', 'Vulnerability'] }] },
  ], { gemData });
  assert.ok(!result.warnings.some((warning) => /multiple active gems/.test(warning)));
});

test('PoE2 Pain Offering requires a skeleton in the same step', async () => {
  const { checkGameplay } = await import('../gameplay-checks.mjs');
  const gemData = {
    game: 'poe2',
    gems: {
      'Pain Offering': [{ kind: 'skill' }],
      'Skeletal Cleric Minion': [{ kind: 'skill' }],
      'Companion: Mighty Silverfist': [{ kind: 'skill' }],
    },
  };
  const withoutSkeleton = checkGameplay([
    { id: 'offering', gems: [{ slot: 'Offering', gems: ['Pain Offering'] }] },
  ], { gemData });
  assert.ok(withoutSkeleton.errors.some((error) => /living Skeleton/.test(error)));
  const withSkeleton = checkGameplay([
    { id: 'offering', gems: [
      { slot: 'Offering', gems: ['Pain Offering'] },
      { slot: 'Skeleton', gems: ['Skeletal Cleric Minion'] },
    ] },
  ], { gemData });
  assert.ok(!withSkeleton.errors.some((error) => /living Skeleton/.test(error)));
});

test('pinned gem roles reject a support as the first gem without guessing tag compatibility', async () => {
  const { checkGameplay } = await import('../gameplay-checks.mjs');
  const gemData = {gems: {Support:[{kind:'support'}], Active:[{kind:'skill'}]}};
  const result = checkGameplay([{id:'step', gems:[{slot:'main', gems:['Support','Active']}]}], {gemData});
  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0], /begins with a support/);
});

test('a name that is both a skill and a support keeps the later link as a support', async () => {
  const { buildSkillGroups } = await import('./export-pob2.mjs');
  const record = (name, extra = {}) => ({
    name,
    support: false,
    meta: false,
    variantId: name,
    skillId: `${name}Player`,
    id: `Metadata/Items/Gems/${name}`,
    naturalMaxLevel: 20,
    ...extra,
  });
  const gemsByName = {
    Contagion: [record('Contagion')],
    'Magnified Area I': [record('Magnified Area I', { support: true })],
    // PoB2 lists the ascendancy skill before the support of the same name.
    Unleash: [
      record('Unleash', { id: 'Metadata/Items/Gem/SkillGemAscendancyUnleash' }),
      record('Unleash', { support: true, id: 'Metadata/Items/Gems/SupportGemUnleash' }),
    ],
  };
  const result = buildSkillGroups({
    level: 58,
    main: 'Contagion',
    gems: [{ slot: 'Spread', gems: ['Contagion', 'Magnified Area I', 'Unleash'] }],
  }, gemsByName);
  assert.deepEqual(result.warnings, []);
  assert.equal(result.skills.length, 1);
  assert.match(result.skills[0], /nameSpec="Contagion"/);
  assert.match(result.skills[0], /gemId="Metadata\/Items\/Gems\/SupportGemUnleash"/);
  assert.ok(!/SkillGemAscendancyUnleash/.test(result.skills[0]));
});

test('a name that is both a skill and a support is not a second active gem in a link', async () => {
  const { checkGameplay } = await import('../gameplay-checks.mjs');
  const gemData = {
    game: 'poe2',
    gems: {
      Contagion: [{ kind: 'skill' }],
      'Magnified Area I': [{ kind: 'support' }],
      Unleash: [{ kind: 'skill' }, { kind: 'support' }],
    },
  };
  const result = checkGameplay([
    { id: 'spread', gems: [{ slot: 'Spread', gems: ['Contagion', 'Magnified Area I', 'Unleash'] }] },
  ], { gemData });
  assert.ok(!result.warnings.some((warning) => /multiple active gems/.test(warning)));
  assert.equal(result.errors.length, 0);
});
