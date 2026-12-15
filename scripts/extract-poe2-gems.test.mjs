import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertGemExceptionsAbsent,
  indexSkillGems,
} from './extract-poe2-gems.mjs';

const source = {
  'Metadata/Items/Gem/SkillGemHeraldOfChayula': {
    base_item: { display_name: 'Herald of Chayula' },
  },
};

test('gem exceptions cannot hide names present in the pinned RePoE export', () => {
  const byName = indexSkillGems(source);
  assert.throws(
    () => assertGemExceptionsAbsent(byName, new Set(['Herald of Chayula'])),
    /present in the pinned RePoE .* metadata/,
  );
  assert.doesNotThrow(
    () => assertGemExceptionsAbsent(byName, new Set(['Companion: Diretusk Boar'])),
  );
});
