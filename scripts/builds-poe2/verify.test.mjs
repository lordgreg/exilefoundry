import test from 'node:test';
import assert from 'node:assert/strict';
import {
  passivePointBudget,
  pointBudget,
  verifyAscendancy,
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

test('quest point table', () => {
  assert.equal(pointBudget(1), 0);
  assert.equal(pointBudget(11), 0);
  assert.equal(pointBudget(12), 4);
  assert.equal(pointBudget(24), 4);
  assert.equal(pointBudget(28), 8);
  assert.equal(pointBudget(64), 24);
});

test('passive budget is level - 1 plus quest points', () => {
  assert.equal(passivePointBudget(1), 0);
  assert.equal(passivePointBudget(12), 15);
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

test('a three-node increment is an error', () => {
  const geometry = geometryFor(
    [notable(2, 'A'), notable(3, 'B'), notable(4, 'C')],
    [[1, 2], [2, 3], [3, 4]],
  );
  const allocations = { endgame: [2, 3, 4] };
  const errors = verifyAscendancy(
    guide({ steps: [{ id: 'endgame', level: 100 }], allocations }),
    geometry,
  );
  assert.ok(errors.some((error) => /awards 3 points/.test(error)), errors.join('\n'));
});

test('a two-node award of only smalls is an error', () => {
  const geometry = geometryFor([small(2, 'Small A'), small(3, 'Small B')], [[1, 2], [2, 3]]);
  const allocations = { endgame: [2, 3] };
  const errors = verifyAscendancy(
    guide({ steps: [{ id: 'endgame', level: 100 }], allocations }),
    geometry,
  );
  assert.ok(errors.some((error) => /notable/.test(error)), errors.join('\n'));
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

function respecSteps(finalSummary) {
  return [
    { id: 'early', level: 45 },
    { id: 'mid', level: 60 },
    { id: 'late', level: 75 },
    { id: 'endgame', level: 100, ...(finalSummary ? { summary: finalSummary } : {}) },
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

test('ten unique nodes over time are legal when the respec is documented', () => {
  const geometry = respecGeometry();
  const errors = verifyAscendancy(
    guide({
      steps: respecSteps('This step refunds the two campaign points into the endgame pair.'),
      allocations: RESPEC_ALLOCATIONS,
    }),
    geometry,
  );
  assert.deepEqual(errors, []);
});

test('an undocumented respec is an error', () => {
  const geometry = respecGeometry();
  const errors = verifyAscendancy(
    guide({ steps: respecSteps(), allocations: RESPEC_ALLOCATIONS }),
    geometry,
  );
  assert.ok(errors.some((error) => /respec note/.test(error)), errors.join('\n'));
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

test('an odd number of newly added nodes is an error', () => {
  const geometry = chainGeometry(10);
  const allocations = { early: [2, 3], endgame: [2, 3, 4, 5, 6] };
  const errors = verifyAscendancy(
    guide({
      steps: [{ id: 'early', level: 45 }, { id: 'endgame', level: 100 }],
      allocations,
    }),
    geometry,
  );
  assert.ok(errors.some((error) => /adds 3 node/.test(error)), errors.join('\n'));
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
