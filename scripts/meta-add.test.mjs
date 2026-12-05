import assert from 'node:assert/strict';
import test from 'node:test';
import { supportedSkillNames } from './meta-skill-catalog.mjs';

const catalog = {
  skills: [{ name: 'Lightning Arrow' }, { name: 'Righteous Fire' }],
};
const extraNames = ['Ethereal Knives of the Massacre', 'Cyclone of Tumult'];
const supported = supportedSkillNames(catalog, extraNames);

test('accepts names from the existing skill catalog', () => {
  assert.equal(supported.has('Lightning Arrow'), true);
});

test('accepts names from the extra skill registry', () => {
  assert.equal(supported.has('Ethereal Knives of the Massacre'), true);
});

test('continues to reject names absent from both registries', () => {
  assert.equal(supported.has('Unknown Skill'), false);
});
