import { generatePob1 } from '../../src/core/builds/pob1-export.mjs';
import { generatePob2 } from '../../src/core/poe2/pob2-export.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { deflateSync } from 'node:zlib';
import { readFileSync, writeFileSync, rmSync, existsSync, mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const cli = 'scripts/evidence/cli.py';
const code = (game, level, nodes, version = '1_0') => {
  const tag = game === 'poe2' ? 'PathOfBuilding2' : 'PathOfBuilding';
  return deflateSync(`<${tag}><Build level="${level}" className="Huntress" ascendClassName="Spirit Walker"/><Tree activeSpec="2"><Spec nodes="999"/><Spec treeVersion="${version}" nodes="${nodes}" ascendClassId="1"/></Tree><Skills activeSkillSet="2"><SkillSet id="1"/><SkillSet id="2"><Skill enabled="true"><Gem nameSpec="Wild Protector"/><Gem nameSpec="Support"/></Skill></SkillSet></Skills><Items activeItemSet="1"><Item id="1">Rarity: RARE
Test item</Item><ItemSet id="1"><Slot name="Weapon 1" itemId="1"/></ItemSet></Items></${tag}>`).toString('base64url');
};
const run = (action, game, id, input = '', extra = []) => {
  const r = spawnSync('python3', [cli, action, game, '--build', id, ...extra], { input, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
};
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
test('batch import, metadata, deduplication, cross-game rejection, single target, EOF and cumulative analysis', () => {
  const id = 'test-' + randomUUID();
  const folder = `.cache/evidence/poe2/${id}`;
  try {
    const a = code('poe2', 100, '1,2');
    const b = code('poe2', 20, '1,3');
    const output = run('import', 'poe2', id, `bad\n${code('poe1', 20, '1')}\n${a}\n${a}\n:status\n:done\n${b}\n`);
    assert.match(output, /Invalid input skipped/);
    assert.match(output, /Duplicate skipped/);
    assert.match(output, /1 unique local references/);
    let r = read(folder + '/analysis.json');
    assert.equal(r.sampleCount, 1);
    assert.equal(r.cohorts[0].levels[0].level, 100);
    assert.deepEqual(r.cohorts[0].levels[0].representative.nodes, [1, 2]);
    assert.ok(r.cohorts[0].coverageGaps.length);
    assert.equal(r.cohorts[0].levels[0].gemGroups[0].value, 'Wild Protector + Support');
    const file = folder + '/input.txt';
    writeFileSync(file, `:set patch=1.0\n${b}\n${code('poe2', 20, '1,4')}\n`);
    run('import', 'poe2', id, '', ['--file', file, '--variant', 'starter']);
    run('analyze', 'poe2', id);
    r = read(folder + '/analysis.json');
    assert.equal(r.sampleCount, 3);
    assert.equal(r.cohorts.length, 2);
    const starter = r.cohorts.find(x => x.identity.variant === 'starter');
    assert.equal(starter.levels[0].passives[0].count, 2);
    assert.ok(existsSync(folder + '/analysis.md'));
  } finally { rmSync(folder, { recursive: true, force: true }); }
});
test('both game formats and real authored guide comparison', () => {
  for (const [game, id, level] of [['poe1', 'absolution-guardian', 12], ['poe2', 'minion-army-spirit-walker', 1]]) {
    // Never touch owner evidence: use a temporary cloned guide ID.
    const fixture = id + '-test-' + randomUUID();
    const dir = game === 'poe1' ? 'src/generated/poe1/builds' : 'src/builds-poe2';
    const target = `${dir}/${fixture}.json`;
    const local = `.cache/evidence/${game}/${fixture}`;
    try {
      writeFileSync(target, readFileSync(`${dir}/${id}.json`), { flag: 'wx' });
      run('import', game, fixture, code(game, level, '1,2') + '\n');
      assert.ok(read(local + '/comparison.json').checkpoints.some(x => x.level === level && x.matches.length));
      run('compare', game, fixture);
      assert.ok(existsSync(local + '/comparison.md'));
    } finally { rmSync(target, { force: true }); rmSync(local, { recursive: true, force: true }); }
  }
});
test('repository PoB exports decode with active character level and gear coverage', async () => {
  for (const [game, code, expectedLevel] of [
    ['poe1', (await generatePob1(read('src/generated/poe1/builds/absolution-guardian.json'))).code, 1],
    ['poe2', (await generatePob2(read('src/builds-poe2/minion-army-spirit-walker.json'))).code, 1],
  ]) {
    const id = 'test-' + randomUUID();
    const local = `.cache/evidence/${game}/${id}`;
    try {
      run('import', game, id, code + '\n');
      const observed = read(local + '/analysis.json').cohorts[0].levels[0];
      assert.equal(observed.level, expectedLevel);
      if (game === 'poe2') {
        assert.equal(observed.representative.nodes.length, 0);
        assert.equal(observed.missingGear, 0);
      } else {
        // The level-1 opening is deliberately unallocated, with no authored
        // equipment or skill snapshot before the first measured checkpoint.
        assert.ok(observed.representative.nodes.length <= 1);
        assert.equal(observed.supports.length, 0);
        assert.equal(observed.missingGear, 1);
      }
    } finally { rmSync(local, { recursive: true, force: true }); }
  }
});
test('startup confirms pinned context, allows overrides, and file input needs no snapshot', () => {
  const r = spawnSync('python3', ['-c', `
import sys
from unittest.mock import patch
from argparse import Namespace
sys.path.insert(0, 'scripts/evidence')
from cli import confirm_context
args = Namespace(game='poe2', patch=None, league=None)
with patch('builtins.input', side_effect=['', 'n', 'historical-league']) as prompt:
    confirm_context(args, True)
    assert 'Current patch: 1.0.0' in prompt.call_args_list[0].args[0]
    assert 'Current league: conquerors-of-wraeclast' in prompt.call_args_list[1].args[0]
assert args.patch == '1.0.0'
assert args.league == 'historical-league'
`], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const id = 'test-' + randomUUID();
  const file = '.cache/evidence/' + id + '.txt';
  const local = '.cache/evidence/poe2/' + id;
  try {
    mkdirSync('.cache/evidence', { recursive: true });
    writeFileSync(file, code('poe2', 17, '1,2') + '\n' + code('poe2', 100, '1,2,3') + '\n');
    run('import', 'poe2', id, '', ['--file', file]);
    const report = read(local + '/analysis.json');
    assert.equal(report.cohorts[0].identity.patch, '1.0.0');
    assert.equal(report.cohorts[0].identity.league, 'conquerors-of-wraeclast');
    assert.deepEqual(report.cohorts[0].levels.map(x => x.level), [17, 100]);
    assert.equal(report.cohorts[0].levels[0].provenance[0].metadata.snapshot, 'unknown');
  } finally { rmSync(file, { force: true }); rmSync(local, { recursive: true, force: true }); }
});
