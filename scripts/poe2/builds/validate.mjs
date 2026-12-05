#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const SCHEMA_PATH = resolve(ROOT, 'src/poe2/builds/schema/build.schema.json');
const validators = new WeakMap();

export function validatePoe2Build(seed, schema) {
  let validate = validators.get(schema);
  if (!validate) {
    const ajv = new Ajv2020({ allErrors: true, strict: true });
    validate = ajv.compile(schema);
    validators.set(schema, validate);
  }
  const errors = [];
  if (!validate(seed)) {
    errors.push(...validate.errors.map((error) =>
      `${error.instancePath || '/'} ${error.message}${error.params?.additionalProperty ? ` "${error.params.additionalProperty}"` : ''}`,
    ));
  }

  if (!Array.isArray(seed?.progression)) {
    return { valid: false, errors };
  }
  const declaredWeaponSets = new Set();
  for (const weaponSet of Array.isArray(seed.weaponSets) ? seed.weaponSets : []) {
    if (!weaponSet || typeof weaponSet !== 'object' ||
        (weaponSet.set !== 1 && weaponSet.set !== 2)) continue;
    if (declaredWeaponSets.has(weaponSet.set)) {
      errors.push(`weaponSets: duplicate weapon set ${weaponSet.set}`);
    }
    declaredWeaponSets.add(weaponSet.set);
  }
  for (const skill of Array.isArray(seed.skills) ? seed.skills : []) {
    if (skill && typeof skill === 'object' &&
        (skill.weaponSet === 1 || skill.weaponSet === 2) &&
        !declaredWeaponSets.has(skill.weaponSet)) {
      errors.push(`skills: "${skill.name}" references undeclared weapon set ${skill.weaponSet}`);
    }
  }
  const validEquipmentSlots = new Set([
    'helmet', 'bodyArmour', 'gloves', 'boots', 'belt', 'amulet', 'ring1', 'ring2',
    'weaponSet1MainHand', 'weaponSet1OffHand',
    'weaponSet2MainHand', 'weaponSet2OffHand',
  ]);
  for (const [field, entries, key] of [
    ['charms', seed.charms, 'slot'],
    ['equipment', seed.equipment, 'slot'],
  ]) {
    const seen = new Set();
    for (const entry of Array.isArray(entries) ? entries : []) {
      if (!entry || typeof entry !== 'object') continue;
      const slot = entry[key];
      const isValidSlot = field === 'charms'
        ? Number.isSafeInteger(slot) && slot >= 1
        : typeof slot === 'string' && validEquipmentSlots.has(slot);
      if (!isValidSlot) continue;
      if (seen.has(slot)) errors.push(`${field}: duplicate ${key} "${slot}"`);
      seen.add(slot);
    }
  }
  for (const item of Array.isArray(seed.equipment) ? seed.equipment : []) {
    const match = item && typeof item.slot === 'string' &&
      /^weaponSet([12])/.exec(item.slot);
    if (match && !declaredWeaponSets.has(Number(match[1]))) {
      errors.push(`equipment: "${item.slot}" references undeclared weapon set ${match[1]}`);
    }
  }
  const ids = new Set();
  const orders = new Set();
  seed.progression.forEach((step, index) => {
    if (step === null || typeof step !== 'object' || Array.isArray(step)) return;
    if (ids.has(step.id)) errors.push(`progression: duplicate step id "${step.id}"`);
    ids.add(step.id);
    if (orders.has(step.order)) errors.push(`progression: duplicate order ${step.order}`);
    orders.add(step.order);
    if (step.order !== index + 1) {
      errors.push(`progression: step "${step.id}" has order ${step.order}; expected ${index + 1} in authored sequence`);
    }
    const previousStep = seed.progression[index - 1];
    if (index > 0 && step.kind === 'campaign' && previousStep !== null &&
        typeof previousStep === 'object' && !Array.isArray(previousStep) &&
        previousStep.kind === 'endgame') {
      errors.push(`progression: campaign step "${step.id}" cannot follow an endgame step`);
    }
  });
  return { valid: errors.length === 0, errors };
}

export async function validateFile(path) {
  const [schema, text] = await Promise.all([
    readFile(SCHEMA_PATH, 'utf8').then(JSON.parse),
    readFile(path, 'utf8'),
  ]);
  return validatePoe2Build(JSON.parse(text), schema);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const path = process.argv[2];
  if (!path) {
    console.error('Usage: node scripts/poe2/builds/validate.mjs <seed.json>');
    process.exitCode = 2;
  } else {
    try {
      const result = await validateFile(resolve(path));
      if (result.valid) console.log('PoE 2 seed is schema-valid (offline shape validation only).');
      else {
        console.error(result.errors.join('\n'));
        process.exitCode = 1;
      }
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
}
