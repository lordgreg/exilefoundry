import { generatePob1 } from '../../src/core/builds/pob1-export.mjs';
import { generatePob2 } from '../../src/core/poe2/pob2-export.mjs';
import { readEnrichedGuide } from '../builds-poe1/enrich.mjs';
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
  const r = spawnSync('python3', [cli, action, game, ...(id ? ['--build', id] : []), ...extra], { input, encoding: 'utf8' });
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
test('file import infers mode from filename and explicit mode overrides it', () => {
  for (const [filename, expected, extra] of [
    ['poe2-conquerorsofwraeclast-whirling-assault-martial-artist.txt', 'trade', []],
    ['poe2-conquerorsofwraeclastssf-hollow-focus-martial-artist.txt', 'ssf', []],
    ['poe2-conquerorsofwraeclast-whirling-assault-martial-artist.txt', 'ssf', ['--mode', 'ssf']],
  ]) {
    const id = 'test-mode-' + randomUUID();
    const folder = `.cache/evidence/poe2/${id}`;
    try {
      mkdirSync(folder, { recursive: true });
      const file = `${folder}/${filename}`;
      writeFileSync(file, code('poe2', 50, '1,2') + '\n');
      const output = run('import', 'poe2', id, '', ['--file', file, ...extra]);
      assert.match(output, /Version: 1\.0\.0/);
      assert.match(output, new RegExp(`League:\\s+conquerors-of-wraeclast`));
      assert.match(output, new RegExp(`Mode:\\s+${expected}`));
      const result = read(folder + '/analysis.json');
      assert.equal(result.cohorts[0].identity.mode, expected);
    } finally { rmSync(folder, { recursive: true, force: true }); }
  }
});
test('file import infers build ID from filename when --build is omitted', () => {
  const build = 'test-inferred-' + randomUUID();
  const filename = `poe2-conquerorsofwraeclastssf-${build}.txt`;
  const file = `.cache/evidence/${filename}`;
  const local = `.cache/evidence/poe2/${build}`;
  try {
    mkdirSync('.cache/evidence', { recursive: true });
    writeFileSync(file, code('poe2', 50, '1,2') + '\n');
    const output = run('import', 'poe2', null, '', ['--file', file]);
    assert.match(output, new RegExp(`Build:\\s+${build} \\(inferred from filename\\)`));
    const result = read(local + '/analysis.json');
    assert.equal(result.game, 'poe2');
    assert.equal(result.cohorts[0].identity.mode, 'ssf');
    assert.equal(result.sampleCount, 1);
  } finally { rmSync(file, { force: true }); rmSync(local, { recursive: true, force: true }); }
});
test('directory import infers build and mode from each filename', () => {
  const suffix = randomUUID();
  const ssfBuild = `test-dir-ssf-${suffix}`;
  const tradeBuild = `test-dir-trade-${suffix}`;
  const dir = `.cache/evidence/test-dir-${suffix}`;
  const ssfFolder = `.cache/evidence/poe2/${ssfBuild}`;
  const tradeFolder = `.cache/evidence/poe2/${tradeBuild}`;
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(`${dir}/poe2-conquerorsofwraeclastssf-${ssfBuild}.txt`, code('poe2', 50, '1,2') + '\n');
    writeFileSync(`${dir}/poe2-conquerorsofwraeclast-${tradeBuild}.txt`, code('poe2', 80, '1,3') + '\n');
    const output = run('import', 'poe2', null, '', ['--file', dir]);
    assert.match(output, /Mode:\s+from filename \(ssf or trade\)/);
    assert.match(output, new RegExp(`poe2-conquerorsofwraeclastssf-${ssfBuild}\\.txt -> build ${ssfBuild}, mode ssf`));
    assert.match(output, new RegExp(`poe2-conquerorsofwraeclast-${tradeBuild}\\.txt -> build ${tradeBuild}, mode trade`));
    assert.match(output, new RegExp(`Importing \\S*${ssfBuild}\\.txt -> ${ssfBuild} \\(ssf\\)`));
    assert.match(output, new RegExp(`Importing \\S*${tradeBuild}\\.txt -> ${tradeBuild} \\(trade\\)`));
    const ssf = read(ssfFolder + '/analysis.json');
    const trade = read(tradeFolder + '/analysis.json');
    assert.equal(ssf.cohorts[0].identity.mode, 'ssf');
    assert.equal(trade.cohorts[0].identity.mode, 'trade');
    assert.equal(ssf.cohorts[0].identity.patch, '1.0.0');
    assert.equal(ssf.cohorts[0].identity.league, 'conquerors-of-wraeclast');
    assert.equal(ssf.cohorts[0].levels[0].provenance[0].metadata.patch, '1.0.0');
    assert.equal(ssf.cohorts[0].levels[0].provenance[0].metadata.league, 'conquerors-of-wraeclast');
    assert.equal(trade.cohorts[0].identity.patch, '1.0.0');
    assert.equal(trade.cohorts[0].identity.league, 'conquerors-of-wraeclast');
    assert.equal(ssf.sampleCount, 1);
    assert.equal(trade.sampleCount, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(ssfFolder, { recursive: true, force: true });
    rmSync(tradeFolder, { recursive: true, force: true });
  }
});
test('filename league is inferred per directory file while patch stays pinned latest', () => {
  const suffix = randomUUID();
  const tradeBuild = `test-league-${suffix}`;
  const ssfBuild = `test-league-ssf-${suffix}`;
  const dir = `.cache/evidence/test-league-${suffix}`;
  const tradeFolder = `.cache/evidence/poe2/${tradeBuild}`;
  const ssfFolder = `.cache/evidence/poe2/${ssfBuild}`;
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(`${dir}/poe2-covens-${tradeBuild}.txt`, code('poe2', 40, '1,2') + '\n');
    writeFileSync(`${dir}/poe2-covensssf-${ssfBuild}.txt`, code('poe2', 50, '1,2') + '\n');
    const output = run('import', 'poe2', null, '', ['--file', dir]);
    assert.match(output, /League:\s+covens/);
    const trade = read(tradeFolder + '/analysis.json');
    const ssf = read(ssfFolder + '/analysis.json');
    assert.equal(trade.cohorts[0].identity.league, 'covens');
    assert.equal(trade.cohorts[0].identity.mode, 'trade');
    assert.equal(trade.cohorts[0].identity.patch, '1.0.0');
    assert.equal(ssf.cohorts[0].identity.league, 'covens');
    assert.equal(ssf.cohorts[0].identity.mode, 'ssf');
    assert.equal(ssf.cohorts[0].identity.patch, '1.0.0');
    assert.equal(ssf.cohorts[0].levels[0].provenance[0].metadata.league, 'covens');
    assert.equal(ssf.cohorts[0].levels[0].provenance[0].metadata.patch, '1.0.0');
  } finally {
    rmSync(dir, { recursive: true, force: true });
    rmSync(tradeFolder, { recursive: true, force: true });
    rmSync(ssfFolder, { recursive: true, force: true });
  }
});
test('interactive context summary asks once and includes version, league and inferred mode', () => {
  const r = spawnSync('python3', ['-c', `
import io, sys
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, 'scripts/evidence')
import cli
args = cli.argparse.Namespace(game='poe2', patch=None, league=None, mode=None,
    file=Path('poe2-conquerorsofwraeclastssf-hollow-focus-martial-artist.txt'))
prompts = []
def answer_yes(prompt):
    prompts.append(prompt)
    return 'y'
out = io.StringIO()
with redirect_stdout(out), patch.object(cli, 'context_defaults', return_value={'patch': '1.0.0', 'league': 'conquerors-of-wraeclast'}), patch('builtins.input', answer_yes):
    assert cli.confirm_context(args, True) is True
assert len(prompts) == 1, prompts
assert prompts[0].startswith('Correct?')
text = out.getvalue()
assert 'Version: 1.0.0' in text
assert 'League:  conquerors-of-wraeclast' in text
assert 'Mode:    ssf' in text
assert args.patch == '1.0.0' and args.league == 'conquerors-of-wraeclast' and args.mode == 'ssf'
args2 = cli.argparse.Namespace(game='poe2', patch=None, league=None, mode=None,
    file=Path('poe2-conquerorsofwraeclast-whirling-assault-martial-artist.txt'))
with patch.object(cli, 'context_defaults', return_value={'patch': '1.0.0', 'league': 'conquerors-of-wraeclast'}), patch('builtins.input', lambda prompt: 'n'):
    assert cli.confirm_context(args2, True) is False
assert args2.mode is None
`], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});
test('directory plan is shown before the confirmation prompt', () => {
  const r = spawnSync('python3', ['-c', `
import io, sys, tempfile
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, 'scripts/evidence')
import cli
with tempfile.TemporaryDirectory() as temp:
    folder = Path(temp)
    (folder / 'poe2-conquerorsofwraeclast-whirling-assault-martial-artist.txt').write_text('')
    (folder / 'bad.txt').write_text('')
    args = cli.argparse.Namespace(game='poe2', patch=None, league=None, mode=None, build=None, file=folder)
    plans = cli.scan_directory(folder, args, 'conquerors-of-wraeclast')
    out = io.StringIO()
    seen = []
    def answer_yes(prompt):
        seen.append(out.getvalue())
        return 'y'
    with redirect_stdout(out), patch.object(cli, 'context_defaults', return_value={'patch': '1.0.0', 'league': 'conquerors-of-wraeclast'}), patch('builtins.input', answer_yes):
        assert cli.confirm_context(args, True, plans) is True
    at_prompt = seen[0]
    assert 'whirling-assault-martial-artist.txt -> build whirling-assault-martial-artist, mode trade' in at_prompt, at_prompt
    assert 'bad.txt -> skipped' in at_prompt, at_prompt
`], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});
test('both game formats and real authored guide comparison', () => {
  for (const [game, id, level] of [['poe1', 'absolution-guardian', 12], ['poe2', 'minion-army-spirit-walker', 1]]) {
    // Never touch owner evidence: use a temporary cloned guide ID.
    const fixture = id + '-test-' + randomUUID();
    const dir = game === 'poe1' ? 'src/builds-poe1' : 'src/builds-poe2';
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
test('pack writes a compact review packet with guide changes, evidence coverage and recorded preflight checks', () => {
  const fixture = 'minion-army-spirit-walker-pack-' + randomUUID();
  const target = `src/builds-poe2/${fixture}.json`;
  const local = `.cache/evidence/poe2/${fixture}`;
  try {
    writeFileSync(target, readFileSync('src/builds-poe2/minion-army-spirit-walker.json'), { flag: 'wx' });
    run('import', 'poe2', fixture, code('poe2', 85, '1,2') + '\n');
    const output = run('pack', 'poe2', fixture);
    assert.match(output, new RegExp(`Review packet: \\.cache/evidence/poe2/${fixture}/review-packet\\.md`));
    const packet = readFileSync(`${local}/review-packet.md`, 'utf8');
    assert.match(packet, new RegExp(`# Review packet: poe2/${fixture}`));
    assert.match(packet, /## Changed files \/ working tree/);
    assert.match(packet, /## Guide change summary/);
    assert.match(packet, /New guide: not present in the comparison base/);
    assert.match(packet, /## Evidence summary/);
    assert.match(packet, /Samples: \*\*1\*\*/);
    assert.match(packet, /Checkpoint comparison/);
    assert.match(packet, /## Generator preflight/);
    assert.match(packet, /builds:verify:poe2/);
    assert.match(packet, /## Reviewer focus/);
    rmSync(`${local}/review-packet.md`, { force: true });
    const stdoutPacket = run('pack', 'poe2', fixture, '', ['--stdout']);
    assert.match(stdoutPacket, /## Evidence summary/);
    assert.match(stdoutPacket, /## Generator preflight/);
    assert.equal(existsSync(`${local}/review-packet.md`), false);
  } finally {
    rmSync(target, { force: true });
    rmSync(local, { recursive: true, force: true });
  }
});
test('repository PoB exports decode with active character level and gear coverage', async () => {
  for (const [game, code, expectedLevel] of [
    ['poe1', (await generatePob1(readEnrichedGuide('src/builds-poe1/absolution-guardian.json'))).code, 1],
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
test('startup confirms pinned context once, allows overrides, and file input needs no snapshot', () => {
  const r = spawnSync('python3', ['-c', `
import io, sys
from contextlib import redirect_stdout
from unittest.mock import patch
from argparse import Namespace
sys.path.insert(0, 'scripts/evidence')
from cli import confirm_context
args = Namespace(game='poe2', patch=None, league=None, mode=None, file=None)
out = io.StringIO()
with redirect_stdout(out), patch('builtins.input', return_value='y') as prompt:
    assert confirm_context(args, True) is True
assert prompt.call_count == 1
assert args.patch == '1.0.0'
assert args.league == 'conquerors-of-wraeclast'
assert args.mode == 'unknown'
assert 'Version: 1.0.0' in out.getvalue()
assert 'League:  conquerors-of-wraeclast' in out.getvalue()
assert 'Mode:    unknown' in out.getvalue()
args_override = Namespace(game='poe2', patch='1.0.0', league='historical-league', mode='ssf', file=None)
with redirect_stdout(io.StringIO()), patch('builtins.input', return_value='y'):
    assert confirm_context(args_override, True) is True
assert args_override.league == 'historical-league'
assert args_override.mode == 'ssf'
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
    assert.equal(report.cohorts[0].identity.mode, 'trade');
    assert.deepEqual(report.cohorts[0].levels.map(x => x.level), [17, 100]);
    assert.equal(report.cohorts[0].levels[0].provenance[0].metadata.snapshot, 'unknown');
  } finally { rmSync(file, { force: true }); rmSync(local, { recursive: true, force: true }); }
});

test('nearby comparisons retain exact precedence and legacy evidence without fabricating links or sets', () => {
  const r = spawnSync('python3', ['-c', `
import sys, tempfile, json, zlib, base64
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0, 'scripts/evidence')
import cli
for game, tag in [('poe1', 'PathOfBuilding'), ('poe2', 'PathOfBuilding2')]:
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp)
        folder = root / 'evidence'
        guide_dir = root / ('src/builds-poe2' if game == 'poe2' else 'src/builds-poe1')
        guide_dir.mkdir(parents=True)
        guide = {'className': 'Huntress', 'ascendancy': 'Spirit Walker', 'season': 'test-league',
                 'tree': {'checkpoints': {'near': [1], 'exact': [1,2], 'far': []}},
                 'steps': {'maps': {'sub': [{'id': key, 'level': level, 'main': 'Wild Protector',
                     'gems': [{'slot': 'main', 'weaponSets': [1], 'gems': [{'name': 'Wild Protector'}, 'Support A', 'Support B']}]}
                     for key, level in [('near', 85), ('exact', 88), ('far', 40)]]}}}
        (guide_dir / 'fixture.json').write_text(json.dumps(guide))
        for level, variant, class_name in [(88, 'test', 'Huntress'), (90, 'test', 'Huntress'), (85, 'other', 'Witch')]:
            xml = f'<{tag}><Build level="{level}" className="{class_name}" ascendClassName="Spirit Walker"/><Tree><Spec nodes="1,2" treeVersion="1_0"/></Tree><Skills><Skill set1="true" set2="false"><Gem nameSpec="Wild Protector"/><Gem nameSpec="Support A" gemId="SupportGemA"/></Skill><Skill><Gem nameSpec="Other"/><Gem nameSpec="Support B" gemId="SupportGemB"/></Skill></Skills><Items><Item id="1">Rarity: RARE&#10;Name&#10;Base</Item><ItemSet id="1"><Slot name="Weapon 1" itemId="1"/></ItemSet></Items></{tag}>'
            code = base64.urlsafe_b64encode(zlib.compress(xml.encode())).decode()
            record = cli.decode(code, game)
            # Old records do not contain attributes or weaponSets.
            for group in record['skills']:
                group.pop('weaponSets', None)
            record.update(id=str(level), code=code, metadata=dict.fromkeys(cli.META, 'unknown'))
            record['metadata'].update(league='test-league', patch='1.0', mode='trade', variant=variant)
            cli.write_json(folder / 'profiles' / f'{level}.json', record)
        before = (folder / 'profiles/88.json').read_bytes()
        with patch.object(cli, 'ROOT', root), patch.object(cli, 'context_defaults', return_value={'league': 'test-league', 'patch': '1.0'}):
            analysis = cli.analyze(folder, game, 'fixture')
            cli.compare(folder, game, 'fixture', analysis)
            report = json.loads((folder / 'comparison.json').read_text())
            near, exact, far = report['checkpoints']
            assert near['matches'][0]['referenceLevel'] == 88
            assert near['matches'][0]['levelDelta'] == 3
            assert near['matches'][0]['comparisonKind'] == 'nearby'
            assert near['matches'][1]['compatibility'] == 'incompatible'
            assert exact['matches'][0]['referenceLevel'] == 88
            assert exact['matches'][0]['comparisonKind'] == 'exact'
            assert not far['matches']
            match = near['matches'][0]
            assert match['linkedSkillComparison'][0]['samples'][0]['matches'][0]['missingAuthoredLinks'] == ['Support B']
            assert match['observations'][0]['groups'][0]['weaponSets'] == [1]
            assert match['observations'][0]['groups'][1]['weaponSets'] is None
            assert match['observations'][0]['weaponSets']['2']['Weapon 1 Swap'] is None
            cli.compare(folder, game, 'fixture', analysis, 0)
            assert all(m['levelDelta'] == 0 for row in json.loads((folder / 'comparison.json').read_text())['checkpoints'] for m in row['matches'])
        assert (folder / 'profiles/88.json').read_bytes() == before
`], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});
