import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { computeGitBlobSha1, computeGitBlobSha1Hex, validateSourceStructure, validateSourceFile, validateAllocation, contract } from './validate.mjs';

const moduleDir = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(moduleDir, '../../..');
const FIXTURES = join(moduleDir, 'fixtures');

const readJson = async (name) => JSON.parse(await readFile(join(FIXTURES, name), 'utf8'));

// Minimal synthetic tree expectations: 2 classes, 5 node keys (incl. root),
// 2 root edges.
const SYNTHETIC_COUNTS = { classes: 2, nodes: 5, rootEdges: 2 };

async function validatedSource(name = 'source-valid.json') {
  const tree = await readJson(name);
  const result = validateSourceStructure(tree, { source: { ...contract.source, blobSha1: 'blob 0\0synthetic' }, counts: SYNTHETIC_COUNTS });
  return { result, tree };
}

test('computeGitBlobSha1 uses the git blob object hash format', () => {
  assert.equal(computeGitBlobSha1(Buffer.from('hello')), 'blob 5\0b6fc4c620b67d95f953a5c1c1230aaab5db5a1b0');
  assert.equal(computeGitBlobSha1(Buffer.from('Witch')), 'blob 5\0da7bdc47077936cf467e1c435c07b56216b72a86');
});

test('valid minimal synthetic source resolves every class start exactly once', async () => {
  const { result } = await validatedSource();
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
  assert.equal(result.source.startsByClassIndex[0], '10');
  assert.equal(result.source.startsByClassIndex[1], '30');
});

test('normalizes pinned PoB connections and shared class starts', () => {
  const tree = {
    classes: [
      { name: 'Ranger', ascendancies: [{ id: 'Deadeye', name: 'Deadeye' }, { id: 'Pathfinder', name: 'Pathfinder' }] },
      { name: 'Huntress', ascendancies: [{ id: 'Amazon', name: 'Amazon' }] },
    ],
    groups: {},
    nodes: {
      100: { name: 'Shared Start', classesStart: ['Ranger', 'Huntress'], connections: [{ id: 101 }] },
      101: { name: 'Path', connections: [{ id: 100 }, { id: 102 }] },
      102: { name: 'Deadeye Start', ascendancyName: 'Deadeye', connections: [{ id: 101 }] },
    },
  };
  const result = validateSourceStructure(tree, { counts: { classes: 2, nodes: 3, rootEdges: 1 } });
  assert.equal(result.valid, true, result.errors.join('\n'));
  assert.deepEqual(result.source.startsByClassIndex, { 0: '100', 1: '100' });
  assert.equal(validateAllocation({ class: 'Ranger', nodes: ['100', '101'] }, result.source).valid, true);
  assert.equal(validateAllocation({ class: 'Ranger', ascendancy: 'Deadeye', nodes: ['100', '101', '102'] }, result.source).valid, true);
  const wrongAscendancy = validateAllocation({ class: 'Ranger', ascendancy: 'Pathfinder', nodes: ['100', '101', '102'] }, result.source);
  assert.equal(wrongAscendancy.valid, false);
  assert.match(wrongAscendancy.errors.join(' '), /belongs to ascendancy "Deadeye"/);
});

test('source file with the correct pinned blob sha1 passes and a wrong one fails', async () => {
  const sourcePath = join(FIXTURES, 'source-valid.json');
  const bytes = readFileSync(sourcePath);
  const sha1Hex = computeGitBlobSha1Hex(bytes);
  const ok = await validateSourceFile(sourcePath, {
    source: { ...contract.source, blobSha1: sha1Hex },
    counts: SYNTHETIC_COUNTS,
  });
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.sha1, `blob ${bytes.length}\0${sha1Hex}`);

  const bad = await validateSourceFile(sourcePath, {
    source: { ...contract.source, blobSha1: 'ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff' },
    counts: SYNTHETIC_COUNTS,
  });
  assert.equal(bad.valid, false);
  assert.match(bad.errors.join('\n'), /blob/);
});

test('malformed source with out-of-range class start index fails closed', async () => {
  const { result } = await validatedSource('source-malformed.json');
  assert.equal(result.valid, false);
  assert.ok(result.errors.length > 0);
  assert.match(result.errors.join('\n'), /classStartIndex/);
});

test('source with an unknown edge endpoint fails closed', async () => {
  const { result } = await validatedSource('source-bad-endpoint.json');
  assert.equal(result.valid, false);
  assert.match(result.errors.join('\n'), /999/);
});

test('source with duplicate normalized root edges fails closed', async () => {
  const { tree } = await validatedSource();
  tree.edges.push({ from: 'root', to: 10 });
  const result = validateSourceStructure(tree, {
    source: { ...contract.source, blobSha1: 'blob 0\0synthetic' },
    counts: SYNTHETIC_COUNTS,
  });
  assert.equal(result.valid, false);
  assert.match(result.errors.join('\n'), /duplicate normalized edge "root" -> "10"/);
});

test('duplicate root edges cannot satisfy the pinned root-edge count by unique destinations', async () => {
  const { tree } = await validatedSource();
  tree.edges = tree.edges.filter((edge) => edge.from !== 'root');
  tree.edges.push(
    { from: 'root', to: 10 },
    { from: 'root', to: 10 },
    { from: 'root', to: 30 },
  );
  const result = validateSourceStructure(tree, {
    source: { ...contract.source, blobSha1: 'blob 0\0synthetic' },
    counts: SYNTHETIC_COUNTS,
  });
  assert.equal(result.valid, false);
  assert.match(result.errors.join('\n'), /expected 2 root edges, found 3/);
  assert.match(result.errors.join('\n'), /duplicate normalized edge "root" -> "10"/);
});

test('accepts a valid proposed allocation with connected topology and ascendancy', async () => {
  const { result } = await validatedSource();
  const allocation = await readJson('allocation-valid.json');
  const allocationResult = validateAllocation(allocation, result.source);
  assert.equal(allocationResult.valid, true);
  assert.deepEqual(allocationResult.errors, []);
});

test('rejects disconnected allocation', async () => {
  const { result } = await validatedSource();
  const allocation = await readJson('allocation-disconnected.json');
  const allocationResult = validateAllocation(allocation, result.source);
  assert.equal(allocationResult.valid, false);
  assert.match(allocationResult.errors.join('\n'), /not connected/);
});

test('rejects empty allocation', async () => {
  const { result } = await validatedSource();
  const allocation = await readJson('allocation-empty.json');
  const allocationResult = validateAllocation(allocation, result.source);
  assert.equal(allocationResult.valid, false);
  assert.match(allocationResult.errors.join('\n'), /at least one node/);
});

test('rejects allocation with unknown node key', async () => {
  const { result } = await validatedSource();
  const allocation = await readJson('allocation-unknown-node.json');
  const allocationResult = validateAllocation(allocation, result.source);
  assert.equal(allocationResult.valid, false);
  assert.match(allocationResult.errors.join('\n'), /not a known node key/);
});

test('rejects ascendancy that does not belong to the selected class', async () => {
  const { result } = await validatedSource();
  const allocation = { class: 'Witch', ascendancy: 'Warrior1', nodes: ['10', '20'] };
  const allocationResult = validateAllocation(allocation, result.source);
  assert.equal(allocationResult.valid, false);
  assert.match(allocationResult.errors.join('\n'), /not an ascendancy of selected class/);
});

test('rejects allocated ascendancy node that belongs to a different ascendancy', async () => {
  const { result } = await validatedSource();
  const allocation = await readJson('allocation-ascendancy-mismatch.json');
  const allocationResult = validateAllocation(allocation, result.source);
  assert.equal(allocationResult.valid, false);
  assert.match(allocationResult.errors.join('\n'), /belongs to ascendancy/);
});

test('rejects ascendancy name paired with a node owned by a different ascendancy', async () => {
  const { result } = await validatedSource();
  const allocation = { class: 'Witch', ascendancy: 'Blood Mage', nodes: ['10', '20'] };
  const allocationResult = validateAllocation(allocation, result.source);
  assert.equal(allocationResult.valid, false);
  assert.match(allocationResult.errors.join('\n'), /belongs to ascendancy/);
});

test('accepts ascendancy by canonical name using its own pick', async () => {
  const { result } = await validatedSource();
  const allocation = { class: 'Witch', ascendancy: 'Blood Mage', nodes: ['10', '40'] };
  const allocationResult = validateAllocation(allocation, result.source);
  assert.equal(allocationResult.valid, true);
  assert.deepEqual(allocationResult.errors, []);
});

test('rejects ascendancy-owned node when no ascendancy was selected', async () => {
  const { result } = await validatedSource();
  const allocation = { class: 'Witch', nodes: ['40'] };
  const allocationResult = validateAllocation(allocation, result.source);
  assert.equal(allocationResult.valid, false);
  assert.match(allocationResult.errors.join('\n'), /no ascendancy was selected/);
});

test('rejects allocation for unknown class', async () => {
  const { result } = await validatedSource();
  const allocation = { class: 'Berserker', nodes: ['10'] };
  const allocationResult = validateAllocation(allocation, result.source);
  assert.equal(allocationResult.valid, false);
  assert.match(allocationResult.errors.join('\n'), /not in the source class table/);
});

test('rejects ambiguous class start resolution', async () => {
  const { result, tree } = await validatedSource();
  assert.equal(result.valid, true);
  tree.nodes['30'].classStartIndex = [0];
  const ambiguous = validateSourceStructure(tree, { source: { ...contract.source, blobSha1: 'blob 0\0synthetic' }, counts: SYNTHETIC_COUNTS });
  assert.equal(ambiguous.valid, false);
  assert.match(ambiguous.errors.join('\n'), /multiple start nodes/);
});

test('source validation does not mutate the parsed source input', async () => {
  const { result, tree } = await validatedSource();
  assert.equal(result.valid, true);
  for (const entry of tree.classes) {
    assert.equal(Object.prototype.hasOwnProperty.call(entry, '__picksByAscendancy'), false);
  }
});

test('local synthetic source and allocation validate', async () => {
  const source = await readJson('source-valid.json');
  const sourceView = validateSourceStructure(source, { source: { ...contract.source, blobSha1: 'blob 0\0synthetic' }, counts: SYNTHETIC_COUNTS });
  const allocationResult = validateAllocation({ class: 'Witch', nodes: ['10'] }, sourceView.source);
  assert.equal(allocationResult.valid, true);
});
