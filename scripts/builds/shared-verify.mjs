/**
 * Structural checks shared by the PoE 1 and PoE 2 guide verifiers.
 *
 * Game geometry, point tables and phase boundaries stay in the game verifier;
 * step order, gem-link shape, changelog uniqueness and gear-slot checks are
 * shared so both games fail the same malformed guide shapes.
 */
export const KNOWN_SLOTS = new Set([
  'Weapon 1',
  'Weapon 2',
  'Weapon 1 Swap',
  'Weapon 2 Swap',
  'Helmet',
  'Body Armour',
  'Gloves',
  'Boots',
  'Belt',
  'Amulet',
  'Ring 1',
  'Ring 2',
]);

export function flattenSteps(steps) {
  const roots = ['leveling', 'maps', 'endgame'];
  const out = [];
  if (Array.isArray(steps)) {
    for (const step of steps) out.push({ root: step.root ?? 'legacy', ...step });
    return out;
  }
  for (const root of roots) {
    const subs = steps?.[root]?.sub;
    if (!Array.isArray(subs)) continue;
    for (const step of subs) out.push({ root, ...step });
  }
  return out;
}

/** One update per date and season, with separate seasons allowed on the same date. */
export function verifyChangelog(guide, label = 'guide') {
  const errors = [];
  const firstByKey = new Map();
  for (const [index, entry] of (guide.changelog ?? []).entries()) {
    const key = JSON.stringify([entry.date, entry.season]);
    if (firstByKey.has(key)) {
      errors.push(
        `${label}: duplicate changelog date/season ${entry.date} / ${entry.season} (entries ${firstByKey.get(key) + 1} and ${index + 1}); consolidate into one entry`,
      );
    } else {
      firstByKey.set(key, index);
    }
  }
  return errors;
}

/** Common step and gem-group shape checks for both games' authored guides. */
export function verifyStepStructure(guide, label, { phaseError, requireLabel = true } = {}) {
  const errors = [];
  const warnings = [];
  const steps = flattenSteps(guide.steps);
  if (steps.length === 0) errors.push(`${label}: no steps found`);

  const stepIds = new Set();
  let previousLevel = 0;
  for (const step of steps) {
    if (!step.id) {
      errors.push(`${label}: step without id (level ${step.level ?? '?'})`);
      continue;
    }
    if (stepIds.has(step.id)) errors.push(`${label}: duplicate step id "${step.id}"`);
    stepIds.add(step.id);
    if (!Number.isInteger(step.level) || step.level < 1 || step.level > 100) {
      errors.push(`${label}: step "${step.id}" has invalid level ${step.level}`);
    }
    if (step.level < previousLevel) {
      warnings.push(`${label}: step "${step.id}" goes backwards from level ${previousLevel} to ${step.level}`);
    }
    previousLevel = step.level;
    const phase = phaseError?.(step.root, step.level);
    if (phase) errors.push(`${label}: step "${step.id}" ${phase}`);
    if (requireLabel && !step.label) warnings.push(`${label}: step "${step.id}" has no label`);
    if (!Array.isArray(step.gems) || step.gems.length === 0) {
      errors.push(`${label}: step "${step.id}" has no gem groups`);
    } else {
      for (const group of step.gems) {
        const sets = group?.weaponSets;
        if (sets !== undefined && (!Array.isArray(sets) || sets.length === 0
          || sets.some((set) => set !== 1 && set !== 2) || new Set(sets).size !== sets.length)) {
          errors.push(`${label}: step "${step.id}" gem group "${group.slot}" has invalid weaponSets (expected [1], [2], or [1, 2])`);
        }
        const gems = group?.gems;
        if (!Array.isArray(gems) || gems.length === 0) {
          errors.push(`${label}: step "${step.id}" has an empty gem group`);
          continue;
        }
        if (gems.length > 6) {
          errors.push(`${label}: step "${step.id}" gem group "${group.slot}" has ${gems.length} gems (max 6)`);
        }
        const names = gems.map((gem) => (typeof gem === 'string' ? gem : gem?.name)).filter(Boolean);
        if (new Set(names).size !== names.length) {
          errors.push(`${label}: step "${step.id}" gem group "${group.slot}" repeats a gem`);
        }
        if (names.length !== gems.length) {
          warnings.push(`${label}: step "${step.id}" gem group "${group.slot}" has an unreadable gem entry`);
        }
      }
    }
  }
  return { errors, warnings, steps, stepIds };
}

/** Check one checkpoint's item list for duplicate or malformed gear slots. */
export function verifyGearItems(checkpoint, items, label, { knownSlots = KNOWN_SLOTS } = {}) {
  const errors = [];
  const warnings = [];
  if (!Array.isArray(items)) {
    errors.push(`${label}: gear checkpoint "${checkpoint}" is not an array`);
    return { errors, warnings };
  }
  const seenSlots = new Set();
  for (const item of items) {
    if (!item?.slot) {
      errors.push(`${label}: gear checkpoint "${checkpoint}" has an item without a slot`);
      continue;
    }
    if (seenSlots.has(item.slot)) {
      errors.push(`${label}: gear checkpoint "${checkpoint}" repeats slot "${item.slot}"`);
    }
    seenSlots.add(item.slot);
    if (!knownSlots.has(item.slot) && !/^Jewel \d+$/.test(item.slot)) {
      warnings.push(`${label}: gear checkpoint "${checkpoint}" uses unknown slot "${item.slot}"`);
    }
    if (!item.base) errors.push(`${label}: gear checkpoint "${checkpoint}" slot "${item.slot}" has no base`);
    if (
      ['RARE', 'UNIQUE'].includes(String(item.rarity).toUpperCase()) &&
      (!Array.isArray(item.mods) || item.mods.length === 0)
    ) {
      warnings.push(`${label}: gear checkpoint "${checkpoint}" slot "${item.slot}" is ${item.rarity} without mods`);
    }
  }
  return { errors, warnings };
}

export function verifyNoEmbeddedPob(guide, label, gameLabel = 'PoB') {
  return Object.hasOwn(guide, 'pob')
    ? [`${label}: remove embedded PoB block; ${gameLabel} is generated on demand`]
    : [];
}
