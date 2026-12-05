import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compilePoe2TreeGeometry } from './geometry.mjs';
import { contract, validateAllocation, validateSourceStructure } from './validate.mjs';

const fixtures = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
const readFixture = async (name) => JSON.parse(await readFile(join(fixtures, name), 'utf8'));

test('geometry rendering data retains topology when art is absent', () => {
  const tree = {
    classes: [],
    groups: [{ x: 4, y: 8 }],
    constants: { orbitRadii: [0, 3], orbitAnglesByOrbit: [[0], [Math.PI / 2]] },
    nodes: {
      1: { group: 1, orbit: 0, orbitIndex: 0, name: 'Start', connections: [{ id: 2 }] },
      2: { group: 1, orbit: 1, orbitIndex: 0, name: 'Path', connections: [{ id: 1 }] },
      3: { group: 9, orbit: 0, orbitIndex: 0, name: 'No coordinates', connections: [{ id: 2 }] },
    },
  };
  const geometry = compilePoe2TreeGeometry(tree, 'synthetic');

  assert.deepEqual(geometry.nodes.map(({ id }) => id), ['1', '2', '3']);
  assert.deepEqual(geometry.edges, [['1', '2'], ['2', '3']]);
  assert.deepEqual(geometry.unpositionedNodes, [{ id: '3', name: 'No coordinates' }]);
});

test('compiled geometry preserves edges in a bounded 2,000-node synthetic topology', () => {
  const count = 2_000;
  const nodes = Object.fromEntries(Array.from({ length: count }, (_, index) => [
    String(index + 1),
    {
      group: 1,
      orbit: 0,
      orbitIndex: 0,
      connections: index + 1 < count ? [{ id: index + 2 }] : [],
    },
  ]));
  const geometry = compilePoe2TreeGeometry({
    classes: [],
    groups: [{ x: 0, y: 0 }],
    constants: { orbitRadii: [0], orbitAnglesByOrbit: [[0]] },
    nodes,
  });

  assert.equal(geometry.nodes.length, count);
  assert.equal(geometry.edges.length, count - 1);
  assert.equal(new Set(geometry.edges.map(([a, b]) => `${a}:${b}`)).size, count - 1);
});

test('geometry generation does not change the canonical allocation selection', async () => {
  const source = await readFixture('source-valid.json');
  const allocation = await readFixture('allocation-valid.json');
  const validated = validateSourceStructure(source, {
    source: { ...contract.source, blobSha1: 'blob 0\0synthetic' },
    counts: { classes: 2, nodes: 5, rootEdges: 2 },
  });
  assert.equal(validated.valid, true, validated.errors.join('\n'));

  const before = [...allocation.nodes];
  const generated = compilePoe2TreeGeometry({
    classes: [],
    groups: [{ x: 0, y: 0 }],
    constants: { orbitRadii: [0], orbitAnglesByOrbit: [[0]] },
    nodes: Object.fromEntries(Object.entries(source.nodes)
      .filter(([id]) => id !== 'root')
      .map(([id]) => [id, {
      group: 1, orbit: 0, orbitIndex: 0, connections: [],
      }])),
  });
  const after = [...allocation.nodes];
  assert.deepEqual(after, before);
  assert.equal(validateAllocation(allocation, validated.source).valid, true);
  assert.equal(generated.nodes.length, Object.keys(source.nodes).length - 1);
});
