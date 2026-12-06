import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRegistry, maintenanceCatalogue } from './extract-repoe-poe2.mjs';

const review = {
  targetBuildId: '26744644',
  dataCommit: '4eb0262760c83dde068921479bfa689bb9d576cd',
  classes: [{
    sourceId: 'Map', name: 'Waystones', probe: 'class-known',
    clientLoad: 'accepted', clientMatch: 'matched',
  }],
  bases: [{
    sourceId: 'gold', name: 'Gold', probe: 'basetype-known',
    clientLoad: 'accepted', clientMatch: 'matched',
  }],
  removedClasses: [{ name: 'Rejected Class', probe: 'class-rejected' }],
  removedBases: [{ name: 'Rejected Base', probe: 'basetype-rejected' }],
};
const baseItems = {
  gold: { name: 'Gold', item_class: 'Currency', category: 'currency', release_state: 'released', drop_level: 1, tags: ['currency'] },
  rejected: { name: 'Rejected Base', item_class: 'Currency', release_state: 'released' },
};
const itemClasses = { Map: { name: 'Waystones', category: 'Waystone' } };

test('emits deterministic minimal reviewed names and excludes removals', () => {
  const result = buildRegistry({ review, baseItems, itemClasses });
  assert.deepEqual(result.classes, ['Waystones']);
  assert.deepEqual(result.bases, ['Gold']);
  assert.equal(JSON.stringify(result), JSON.stringify(buildRegistry({ review, baseItems, itemClasses })));
  assert.deepEqual(Object.keys(result), ['meta', 'classes', 'bases']);
});

test('fails closed for missing IDs and changed source names', () => {
  assert.throws(() => buildRegistry({ review, baseItems: {}, itemClasses }), /source ID "gold" is missing/);
  assert.throws(() => buildRegistry({
    review: { ...review, classes: [{ ...review.classes[0], name: 'Maps' }] },
    baseItems, itemClasses,
  }), /does not match source ID/);
});

test('rejects duplicate records and malformed evidence', () => {
  assert.throws(() => buildRegistry({
    review: { ...review, bases: [...review.bases, { ...review.bases[0], name: 'Gold Copy' }] },
    baseItems, itemClasses,
  }), /Duplicate bases sourceId/);
  assert.throws(() => buildRegistry({
    review: { ...review, bases: [{ ...review.bases[0], probe: '' }] },
    baseItems, itemClasses,
  }), /probe must be a lowercase slug or null/);
  for (const [field, value] of [
    ['clientLoad', undefined],
    ['clientLoad', 'rejected'],
    ['clientMatch', undefined],
    ['clientMatch', 'probably'],
  ]) {
    assert.throws(() => buildRegistry({
      review: {
        ...review,
        bases: [{ ...review.bases[0], [field]: value }],
      },
      baseItems, itemClasses,
    }), new RegExp(`${field}`));
  }
  assert.throws(() => buildRegistry({
    review: { ...review, removedBases: [{ name: 'Rejected Base', probe: '' }] },
    baseItems, itemClasses,
  }), /removedBases.*client probe evidence/);
  assert.throws(() => buildRegistry({
    review: { ...review, removedBases: [{ name: 'Gold', probe: 'basetype-rejected' }] },
    baseItems, itemClasses,
  }), /Base "Gold" is both included and removed/);
});

test('accepts wiki-derived supplements without claiming a client load', () => {
  const result = buildRegistry({
    review: {
      ...review,
      classes: [...review.classes, {
        sourceId: null, name: 'Bows', probe: 'wiki-class-bows',
        clientLoad: 'not-tested', clientMatch: 'not-tested',
      }],
    },
    baseItems, itemClasses,
  });
  assert.deepEqual(result.classes, ['Bows', 'Waystones']);
});

test('allows explicit source-less supplements without inventing their source rows', () => {
  const result = buildRegistry({
    review: {
      ...review,
      bases: [...review.bases, {
        sourceId: null, name: 'Observed Base', probe: 'basetype-known',
        clientLoad: 'accepted', clientMatch: 'not-tested',
      }],
    },
    baseItems, itemClasses,
  });
  assert.deepEqual(result.bases, ['Gold', 'Observed Base']);
});

test('maintenance projection preserves source facts without inferring droppability', () => {
  const result = maintenanceCatalogue({ baseItems, itemClasses });
  assert.deepEqual(result.baseItems[0], {
    id: 'gold', name: 'Gold', item_class: 'Currency',
    release_state: 'released', drop_level: 1, tags: ['currency'],
  });
  assert.deepEqual(result.itemClasses, [{ id: 'Map', name: 'Waystones', category: 'Waystone' }]);
  assert.equal(Object.hasOwn(result.baseItems[0], 'droppable'), false);
});
