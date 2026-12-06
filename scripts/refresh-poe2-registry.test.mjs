import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeRegistry, registryHash } from './refresh-poe2-registry.mjs';

const review = {
  targetBuildId: '1',
  dataCommit: '2',
  classes: [
    { sourceId: 'Wand', name: 'Wands', probe: 'bp57-class-wands', clientLoad: 'accepted', clientMatch: 'not-tested' },
  ],
  bases: [
    { sourceId: 'gold', name: 'Gold', probe: 'basetype-known', clientLoad: 'accepted', clientMatch: 'matched' },
  ],
  removedClasses: [],
  removedBases: [],
};

test('adds missing wiki classes and currency names without touching probed entries', () => {
  const merged = mergeRegistry(review, {
    classes: ['Wands', 'Bows'],
    currencyNames: ['Gold', 'Divine Orb'],
  });
  assert.deepEqual(merged.classes.map(({ name }) => name), ['Bows', 'Wands']);
  assert.deepEqual(merged.bases.map(({ name }) => name), ['Divine Orb', 'Gold']);
  assert.equal(merged.classes.find(({ name }) => name === 'Wands').clientLoad, 'accepted');
  assert.equal(merged.classes.find(({ name }) => name === 'Bows').clientLoad, 'not-tested');
  assert.equal(merged.bases.find(({ name }) => name === 'Divine Orb').clientLoad, 'not-tested');
});

test('hash is stable and ignores entry order', () => {
  const a = mergeRegistry(review, { classes: ['Bows'], currencyNames: ['Divine Orb'] });
  const b = mergeRegistry({ ...review, classes: [...review.classes].reverse(), bases: [...review.bases].reverse() }, {
    classes: ['Bows'],
    currencyNames: ['Divine Orb'],
  });
  assert.equal(registryHash(a), registryHash(b));
});
