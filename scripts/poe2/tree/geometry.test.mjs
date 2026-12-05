import test from 'node:test';
import assert from 'node:assert/strict';
import { compilePoe2TreeGeometry } from './geometry.mjs';

test('compiles deterministic PoB node positions and omits dangling pruned connections', () => {
  const tree = {
    classes: [{ name: 'Ranger', ascendancies: [] }],
    groups: [{ x: 10, y: 20 }],
    constants: { orbitRadii: [0, 5], orbitAnglesByOrbit: [[0], [Math.PI / 2]] },
    nodes: {
      1: { group: 1, orbit: 0, orbitIndex: 0, name: 'Start', connections: [{ id: 2 }] },
      2: { group: 1, orbit: 1, orbitIndex: 0, name: 'Path', connections: [{ id: 1 }, { id: 99 }] },
    },
  };
  const geometry = compilePoe2TreeGeometry(tree, 'blobhash');
  assert.deepEqual(geometry.nodes.map(({ id, x, y }) => ({ id, x, y })), [
    { id: '1', x: 10, y: 20 },
    { id: '2', x: 15, y: 20 },
  ]);
  assert.deepEqual(geometry.edges, [['1', '2']]);
  assert.deepEqual(geometry.edgeOrbits, [0]);
  assert.equal(geometry.sourceBlobSha1, 'blobhash');
  assert.equal(geometry.scaleImage, 1);
});

test('resolves 1-based node groups against distinct group centres', () => {
  const geometry = compilePoe2TreeGeometry({
    classes: [],
    groups: [{ x: 10, y: 20 }, { x: 110, y: 220 }],
    constants: { orbitRadii: [0], orbitAnglesByOrbit: [[0]] },
    nodes: {
      1: { group: 1, orbit: 0, orbitIndex: 0 },
      2: { group: 2, orbit: 0, orbitIndex: 0 },
    },
  });
  assert.deepEqual(geometry.nodes.map(({ id, x, y }) => ({ id, x, y })), [
    { id: '1', x: 10, y: 20 },
    { id: '2', x: 110, y: 220 },
  ]);
});

test('resolves the last legal 1-based group index', () => {
  const groups = Array.from({ length: 12 }, (_, index) => ({ x: index * 10, y: index * 20 }));
  const geometry = compilePoe2TreeGeometry({
    classes: [],
    groups,
    constants: { orbitRadii: [0], orbitAnglesByOrbit: [[0]] },
    nodes: { 1: { group: 12, orbit: 0, orbitIndex: 0 } },
  });
  assert.deepEqual(geometry.nodes[0].x, 110);
  assert.deepEqual(geometry.nodes[0].y, 220);
  assert.deepEqual(geometry.unpositionedNodes, []);
});

test('fails open per node for zero, out-of-range and non-integer groups', () => {
  const tree = {
    classes: [],
    groups: [{ x: 0, y: 0 }],
    constants: { orbitRadii: [0], orbitAnglesByOrbit: [[0]] },
    nodes: {
      1: { group: 0, orbit: 0, orbitIndex: 0 },
      2: { group: 2, orbit: 0, orbitIndex: 0 },
      3: { group: -1, orbit: 0, orbitIndex: 0 },
      4: { group: 1.5, orbit: 0, orbitIndex: 0 },
      5: { group: null, orbit: 0, orbitIndex: 0 },
      6: { group: 1, orbit: 0, orbitIndex: 0 },
    },
  };
  const geometry = compilePoe2TreeGeometry(tree);
  assert.deepEqual(geometry.unpositionedNodes.map(({ id }) => id), ['1', '2', '3', '4', '5']);
  for (const node of geometry.nodes.slice(0, 5)) {
    assert.equal(node.x, null);
    assert.equal(node.y, null);
  }
  assert.deepEqual(
    { x: geometry.nodes[5].x, y: geometry.nodes[5].y },
    { x: 0, y: 0 },
  );
});

test('applies a pinned scaleImage to group centres and orbit radii', () => {
  const geometry = compilePoe2TreeGeometry({
    classes: [],
    groups: [{ x: 10, y: 20 }],
    scaleImage: 2,
    constants: { orbitRadii: [0, 5], orbitAnglesByOrbit: [[0], [Math.PI / 2]] },
    nodes: { 1: { group: 1, orbit: 1, orbitIndex: 0 } },
  });
  assert.ok(Math.abs(geometry.nodes[0].x - 30) < 1e-9);
  assert.ok(Math.abs(geometry.nodes[0].y - 40) < 1e-9);
  assert.equal(geometry.scaleImage, 2);
});

test('filters exactly the connector classes PoB skips and keeps normal edges', () => {
  const geometry = compilePoe2TreeGeometry({
    classes: [],
    groups: [{ x: 0, y: 0 }],
    constants: { orbitRadii: [0], orbitAnglesByOrbit: [[0]] },
    nodes: {
      1: {
        group: 1,
        orbit: 0,
        orbitIndex: 0,
        connections: [
          { id: 2, orbit: 0 },
          { id: 3, orbit: 0 },
          { id: 5, orbit: 0 },
          { id: 7, orbit: 0 },
          { id: 99, orbit: 0 },
        ],
      },
      2: { group: 1, orbit: 0, orbitIndex: 0, connections: [{ id: 1, orbit: 0 }] },
      3: { group: 1, orbit: 0, orbitIndex: 0, isOnlyImage: true, connections: [{ id: 1, orbit: 0 }] },
      4: { group: 1, orbit: 0, orbitIndex: 0, connections: [{ id: 4, orbit: 0 }] },
      5: {
        group: 1,
        orbit: 0,
        orbitIndex: 0,
        ascendancyName: 'Alpha',
        connections: [{ id: 1, orbit: 0 }, { id: 6, orbit: 0 }],
      },
      6: { group: 1, orbit: 0, orbitIndex: 0, ascendancyName: 'Alpha', connections: [{ id: 5, orbit: 0 }] },
      7: { group: 1, orbit: 0, orbitIndex: 0, classesStart: ['Witch'], connections: [{ id: 1, orbit: 0 }] },
    },
  });
  // Only the plain 1-2 edge and the same-ascendancy 5-6 edge are rendered. The
  // dangling 1-99, OnlyImage 1-3, self-loop 4-4, cross-ascendancy 1-5 and
  // class-start 1-7 edges are the exact classes PoB skips for rendering.
  assert.deepEqual(geometry.edges, [['1', '2'], ['5', '6']]);
  // Allocation topology keeps the cross-ascendancy and class-start links that
  // PoB records in `linkedId` before its renderer exclusions.
  assert.deepEqual(geometry.topologyEdges, [['1', '2'], ['1', '5'], ['1', '7'], ['5', '6']]);
});

test('retains raw PoB connection arc hints parallel to the edge list', () => {
  const geometry = compilePoe2TreeGeometry({
    classes: [],
    groups: [{ x: 0, y: 0 }],
    constants: { orbitRadii: [0], orbitAnglesByOrbit: [[0]] },
    nodes: {
      1: {
        group: 1,
        orbit: 0,
        orbitIndex: 0,
        connections: [
          { id: 2, orbit: 3 },
          { id: 3, orbit: 0 },
          { id: 4, orbit: 2147483647 },
        ],
      },
      2: { group: 1, orbit: 0, orbitIndex: 0, connections: [{ id: 1, orbit: 3 }] },
      3: { group: 1, orbit: 0, orbitIndex: 0, connections: [] },
      4: { group: 1, orbit: 0, orbitIndex: 0, connections: [] },
    },
  });
  assert.deepEqual(geometry.edges, [['1', '2'], ['1', '3'], ['1', '4']]);
  assert.deepEqual(geometry.edgeOrbits, [3, 0, 2147483647]);
});

test('preserves source node metadata needed by the renderer', () => {
  const geometry = compilePoe2TreeGeometry({
    classes: [],
    groups: [{ x: 0, y: 0 }],
    constants: { orbitRadii: [0, 5], orbitAnglesByOrbit: [[0], [Math.PI / 2]] },
    nodes: {
      2: { group: 1, orbit: 1, orbitIndex: 0, name: 'Path', isOnlyImage: true },
      1: { group: 1, orbit: 0, orbitIndex: 0, name: 'Start' },
    },
  });
  assert.deepEqual(geometry.nodes.map(({ id, group, orbit, orbitIndex, onlyImage }) => ({
    id, group, orbit, orbitIndex, onlyImage,
  })), [
    { id: '1', group: 1, orbit: 0, orbitIndex: 0, onlyImage: false },
    { id: '2', group: 1, orbit: 1, orbitIndex: 0, onlyImage: true },
  ]);
});

test('emits byte-identical output for repeated and reordered source input', () => {
  const source = (reversed) => {
    const nodes = {
      b: { group: 1, orbit: 0, orbitIndex: 0, connections: [{ id: 'a', orbit: 0 }] },
      a: { group: 1, orbit: 0, orbitIndex: 0, connections: [{ id: 'b', orbit: 0 }] },
    };
    return {
      classes: [],
      groups: [{ x: 0, y: 0 }],
      constants: { orbitRadii: [0], orbitAnglesByOrbit: [[0]] },
      nodes: reversed ? Object.fromEntries(Object.entries(nodes).reverse()) : nodes,
    };
  };
  const first = compilePoe2TreeGeometry(source(false));
  assert.deepEqual(first, compilePoe2TreeGeometry(source(false)));
  assert.deepEqual(first, compilePoe2TreeGeometry(source(true)));
});

test('preserves nodes without positions for textual fallback', () => {
  const geometry = compilePoe2TreeGeometry({
    classes: [],
    groups: [{ x: 0, y: 0 }],
    constants: { orbitRadii: [0], orbitAnglesByOrbit: [[0]] },
    nodes: {
      1: { group: 2, orbit: 0, orbitIndex: 0 },
      2: { group: 1, orbit: 0, orbitIndex: 0 },
    },
  });
  assert.deepEqual(geometry.unpositionedNodes, [{ id: '1', name: '' }]);
  assert.equal(geometry.nodes[0].x, null);
});
