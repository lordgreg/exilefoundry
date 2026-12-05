#!/usr/bin/env node
/**
 * Manual editor for the poe.ninja league snapshots.
 *
 * The builds API is closed to third parties, so capture is human work:
 * read the public builds pages, then add the skills here.
 *
 *   npm run meta:add -- --league covens --skill "Lightning Arrow" \
 *     --family bow --classes Ranger,Duelist,Scion \
 *     --ascendancies deadeye,pathfinder --share 12
 *
 * Options:
 *   --league <id>          league file to edit (required)
 *   --skill <name>         gem display name, checked against RePoE
 *   --family <id>          caster | minion | bow | melee | hybrid
 *   --classes <a,b>        playable classes
 *   --ascendancies <a,b>   preferred ascendancies, in order
 *   --shares <id:pct,...>  ascendancy shares from the snapshot
 *   --share <number>       approximate play share
 *   --weapon <itemClass>   skill weapon override
 *   --two-handed           drop the offhand
 *   --offhand <itemClass>  offhand override
 *   --no-leveling          mark as endgame-only
 *   --list-skills          print the valid gem names and exit
 */
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parse, stringify } from 'yaml';
import { supportedSkillNames } from './meta-skill-catalog.mjs';
import { snapshotProvenance, updateSnapshotSkill } from './meta-snapshot-entry.mjs';

const ROOT = new URL('../', import.meta.url);
const CATALOG = new URL('src/meta/skill-names.json', ROOT);
const EXTRA_CATALOG = new URL('src/meta/skill-names-extra.json', ROOT);
const LEAGUES = new URL('src/presets/leagues/', ROOT);
const LEAGUE_INDEX = new URL('src/presets/leagues/index.yaml', ROOT);
const BUILD = new URL('scripts/build-presets.mjs', ROOT);

const FAMILIES = ['caster', 'minion', 'bow', 'melee', 'hybrid'];
const CLASSES = [
  'Scion',
  'Marauder',
  'Ranger',
  'Duelist',
  'Witch',
  'Templar',
  'Shadow',
];
// Keep in sync with src/meta/ascendancies.ts.
const ASCENDANCY_CLASS = {
  ascendant: 'Scion',
  luminary: 'Scion',
  reliquarian: 'Scion',
  juggernaut: 'Marauder',
  berserker: 'Marauder',
  chieftain: 'Marauder',
  deadeye: 'Ranger',
  warden: 'Ranger',
  pathfinder: 'Ranger',
  slayer: 'Duelist',
  gladiator: 'Duelist',
  champion: 'Duelist',
  necromancer: 'Witch',
  elementalist: 'Witch',
  occultist: 'Witch',
  inquisitor: 'Templar',
  hierophant: 'Templar',
  guardian: 'Templar',
  assassin: 'Shadow',
  trickster: 'Shadow',
  saboteur: 'Shadow',
};

const args = process.argv.slice(2);
function option(name) {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : undefined;
}
function flag(name) {
  return args.includes(`--${name}`);
}
function list(name) {
  return (option(name) ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}
if (flag('help') || args.length === 0) {
  console.log(
    'Usage: npm run meta:add -- --league <id> --skill "<gem>" --family <id> --classes A,B --ascendancies x,y [--shares deadeye:55,pathfinder:30] [--share N] [--weapon Class] [--two-handed] [--no-leveling]',
  );
  process.exit(0);
}

const catalog = JSON.parse(await readFile(fileURLToPath(CATALOG), 'utf8'));
const extraCatalog = JSON.parse(
  await readFile(fileURLToPath(EXTRA_CATALOG), 'utf8'),
);
const supportedSkills = supportedSkillNames(catalog, extraCatalog);

if (flag('list-skills')) {
  console.log([...supportedSkills].sort((a, b) => a.localeCompare(b)).join('\n'));
  process.exit(0);
}

const leagueId = option('league');
const skillName = option('skill');
const family = option('family');
const classes = list('classes');
const topAscendancies = list('ascendancies');
const sharePairs = list('shares').map((pair) => {
  const [id, value] = pair.split(':');
  return [id, Number(value)];
});
const share = option('share');
const weapon = option('weapon');
const offhand = option('offhand');

const errors = [];
if (!leagueId) errors.push('--league is required');
if (!skillName) errors.push('--skill is required');
if (!family) errors.push('--family is required');
if (family && !FAMILIES.includes(family)) {
  errors.push(`--family must be one of ${FAMILIES.join(', ')}`);
}
if (classes.length === 0) errors.push('--classes is required');
for (const className of classes) {
  if (!CLASSES.includes(className)) errors.push(`unknown class "${className}"`);
}
for (const ascendancy of topAscendancies) {
  if (!ASCENDANCY_CLASS[ascendancy]) {
    errors.push(`unknown ascendancy "${ascendancy}"`);
  } else if (!classes.includes(ASCENDANCY_CLASS[ascendancy])) {
    errors.push(`ascendancy "${ascendancy}" belongs to ${ASCENDANCY_CLASS[ascendancy]}, not in --classes`);
  }
}
if (skillName && !supportedSkills.has(skillName)) {
  errors.push(`"${skillName}" is not a released active skill gem`);
}
if (share !== undefined && !Number.isFinite(Number(share))) {
  errors.push('--share must be a number');
}
for (const [id, value] of sharePairs) {
  if (!topAscendancies.includes(id)) {
    errors.push(`--shares ${id} is not in --ascendancies`);
  }
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    errors.push(`--shares ${id} must be a percentage`);
  }
}
if (errors.length > 0) {
  for (const error of errors) console.error(`error: ${error}`);
  process.exit(1);
}

const leagueFile = new URL(`${leagueId}.yaml`, LEAGUES);
let snapshot;
try {
  snapshot = parse(await readFile(fileURLToPath(leagueFile), 'utf8'));
} catch {
  console.error(`error: no snapshot at src/presets/leagues/${leagueId}.yaml`);
  process.exit(1);
}
const indexDoc = parse(await readFile(fileURLToPath(LEAGUE_INDEX), 'utf8'));
const indexEntry = indexDoc.leagues?.find((league) => league.id === leagueId);
if (!indexEntry) {
  console.error(`error: ${leagueId} is not listed in leagues/index.yaml`);
  process.exit(1);
}

const existing = snapshot.skills.find((skill) => skill.name === skillName);
// Only the fields given on the command line change; everything else the entry
// already carries is kept, so an edit cannot silently drop a note, a share or
// a loadout override.
const capturedAt = new Date().toISOString();
const entry = updateSnapshotSkill({
  existing,
  name: skillName,
  family,
  classes,
  topAscendancies,
  sharePairs,
  share,
  leveling: flag('no-leveling') ? false : (existing?.leveling ?? true),
  weapon,
  offhand: flag('two-handed') ? null : offhand,
  capturedAt,
  source: snapshot.source,
});

const existingIndex = snapshot.skills.findIndex(
  (skill) => skill.name === skillName,
);
if (existingIndex >= 0) snapshot.skills[existingIndex] = entry;
else snapshot.skills.push(entry);

snapshot.skills.sort(
  (a, b) => {
    const aRank = a.playShare !== undefined ? 0 : a.seedWeight !== undefined ? 1 : 2;
    const bRank = b.playShare !== undefined ? 0 : b.seedWeight !== undefined ? 1 : 2;
    return (
      aRank - bRank ||
      (aRank === 0
        ? (b.playShare ?? 0) - (a.playShare ?? 0)
        : aRank === 1
          ? (b.seedWeight ?? 0) - (a.seedWeight ?? 0)
          : 0) ||
      a.name.localeCompare(b.name)
    );
  },
);
snapshot.capturedAt = capturedAt;
snapshot.provenance = snapshotProvenance(snapshot.skills);
indexEntry.capturedAt = snapshot.capturedAt;

await writeFile(fileURLToPath(leagueFile), stringify(snapshot));
await writeFile(fileURLToPath(LEAGUE_INDEX), stringify(indexDoc));

execFileSync(process.execPath, [fileURLToPath(BUILD)], { stdio: 'inherit' });

console.log(
  `${existingIndex >= 0 ? 'Updated' : 'Added'} ${skillName} in ${leagueId} (${snapshot.skills.length} skills).`,
);
console.log('Review the diff, then commit and open a PR.');
