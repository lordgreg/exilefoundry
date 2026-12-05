import assert from 'node:assert/strict';
import { mkdir, readFile, readdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { inflateSync } from 'node:zlib';

const directory = path.dirname(fileURLToPath(import.meta.url));
const repository = path.resolve(directory, '../..');
const screenshotDirectory = path.join(repository, 'docs/review/spark-guide');
const playwrightRoot = path.join(directory, '.runtime');
process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(playwrightRoot, 'browsers');
const require = createRequire(path.join(playwrightRoot, 'runner.cjs'));
const { chromium } = require('playwright');
const viteCli = path.join(repository, 'node_modules/vite/bin/vite.js');
const server = spawn(process.execPath, [
  viteCli,
  '--config',
  path.join(directory, 'vite.config.mjs'),
], {
  cwd: repository,
  env: { ...process.env, VITE_POE2_BETA_CANDIDATE: '1' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
let serverOutput = '';
server.stdout.setEncoding('utf8');
server.stdout.on('data', (chunk) => { serverOutput += chunk; });

function waitForServer() {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (error, address) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      server.stdout.off('data', onOutput);
      server.off('error', onError);
      server.off('exit', onExit);
      if (error) reject(error);
      else resolve(address);
    };
    const findAddress = () => /Local:\s+(http:\/\/127\.0\.0\.1:\d+\/)/.exec(serverOutput);
    const onOutput = () => {
      const match = findAddress();
      if (match) finish(null, match[1]);
    };
    const onError = (error) => finish(error);
    const onExit = (code, signal) =>
      finish(new Error(`Vite exited before startup (code ${code}, signal ${signal ?? 'none'})`));
    const timeout = setTimeout(() => finish(new Error('Timed out waiting for Vite startup')), 15_000);
    server.stdout.on('data', onOutput);
    server.once('error', onError);
    server.once('exit', onExit);
    onOutput();
  });
}

function waitForServerExit() {
  if (server.exitCode !== null || server.signalCode !== null) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      server.kill('SIGKILL');
      reject(new Error('Vite did not stop within 5 seconds after SIGTERM'));
    }, 5_000);
    server.once('exit', (...args) => {
      clearTimeout(timeout);
      resolve(args);
    });
  });
}

const browserErrors = [];
const browserRequests = [];
const filterBorders = { poe2: null, poe1: null };
const buildId = 'spark-sorceress-chronomancer-guide-draft';
const readJson = async (relativePath) =>
  JSON.parse(await readFile(path.join(repository, relativePath), 'utf8'));
const [seed, report, inputs, draftCompilation] = await Promise.all([
  readJson('src/poe2/builds/seeds/spark-sorceress-chronomancer-guide-draft.json'),
  readJson('src/poe2/builds/verification/spark-sorceress-chronomancer-guide-draft.json'),
  readJson('src/poe2/builds/verification-inputs/spark-sorceress-chronomancer-guide-draft.json'),
  readJson('.cache/poe2-builds/drafts/spark-sorceress-chronomancer-guide-draft.json'),
]);
const geometry = await readJson('src/generated/poe2/tree-geometry.json');
const geometryById = new Map(geometry.nodes.map((node) => [String(node.id), node]));
const ascendancyStartId = String(geometry.nodes.find((node) =>
  node.name === seed.ascendancy && !node.notable && node.stats.length === 0)?.id ?? '');

function decodePobCode(code) {
  assert.match(code, /^[A-Za-z0-9_-]+={0,2}$/, 'PoB2 code must use base64url');
  assert.notEqual(code.length % 4, 1, 'PoB2 code has invalid base64url length');
  const base64 = code.replaceAll('-', '+').replaceAll('_', '/');
  return inflateSync(Buffer.from(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='), 'base64'))
    .toString('utf8');
}

function formatDps(value) {
  return value >= 1_000_000
    ? `${(value / 1_000_000).toFixed(2)}M`
    : value >= 1_000
      ? `${(value / 1_000).toFixed(1)}k`
      : String(value);
}

const stages = report.checkpoints.map((checkpoint) => {
  const step = seed.progression.find(({ id }) => id === checkpoint.id);
  const code = inputs.checkpoints.find(({ id }) => id === checkpoint.id)?.pobCode;
  assert(step && code === step.pobCode, `No matching authored PoB2 input for ${checkpoint.id}`);
  assert.equal(checkpoint.pobCode, code, `Report code differs from inputs at ${checkpoint.id}`);
  const xml = decodePobCode(code);
  const skillsMatch = xml.match(/<Skills\b([^>]*)>([\s\S]*?)<\/Skills>/);
  assert(skillsMatch, `PoB2 code has no complete skill section for ${checkpoint.id}`);
  const activeSkillSetId = /\bactiveSkillSet="([^"]+)"/.exec(skillsMatch[1])?.[1];
  const activeSkillSet = [...skillsMatch[2].matchAll(/<SkillSet\b([^>]*)>([\s\S]*?)<\/SkillSet>/g)]
    .find(([, attributes]) => /\bid="([^"]+)"/.exec(attributes)?.[1] === activeSkillSetId);
  assert(activeSkillSet, `PoB2 code has no active skill set for ${checkpoint.id}`);
   const gems = [...activeSkillSet[2].matchAll(/<Skill\b([^>]*)>([\s\S]*?)<\/Skill>/g)]
     .flatMap(([, skillAttributes, skillXml], groupIndex) => {
       if (/\benabled="false"/.test(skillAttributes)) return [];
       const gemTags = [...skillXml.matchAll(/<Gem\b([^>]*?)\/?>/g)];
       const mainIndex = Number(/\bmainActiveSkill="(\d+)"/.exec(skillAttributes)?.[1] ?? '1');
       return gemTags.flatMap(([, attributes], index) => {
         const name = /\bnameSpec="([^"]+)"/.exec(attributes)?.[1];
         const level = /\blevel="(\d+)"/.exec(attributes)?.[1];
         const enabled = /\benabled="([^"]+)"/.exec(attributes)?.[1];
         return name && level && enabled !== 'false'
           ? [{ name, level, role: index + 1 === mainIndex ? 'main' : 'support', group: groupIndex + 1 }]
           : [];
       });
     });
  assert(gems.length > 0, `PoB2 code has no enabled gems for ${checkpoint.id}`);
  const itemXml = xml.match(/<Items\b[^>]*>([\s\S]*?)<\/Items>/)?.[0] ?? '';
  assert(itemXml, `PoB2 code has no item set for ${checkpoint.id}`);
  const itemLines = [...itemXml.matchAll(/<Item\b[^>]*>([\s\S]*?)<\/Item>/g)]
    .map(([, item]) => item.split('\n').map((line) => line.trim()).filter(Boolean));
  const equipment = itemLines.map((lines) => {
    const levelIndex = lines.findIndex((line) => /^Item Level:/i.test(line));
    const rarity = lines.find((line) => /^Rarity:/i.test(line))?.replace(/^Rarity:\s*/i, '');
    const requirements = lines.find((line) => /^Requirements:/i.test(line))
      ?.replace(/^Requirements:\s*/i, '');
    const base = lines.slice(1, levelIndex < 0 ? undefined : levelIndex).at(-1);
    const modifierStart = levelIndex < 0 ? lines.length : levelIndex + 1;
    return {
      base,
      rarity,
      itemLevel: levelIndex < 0 ? undefined : Number(lines[levelIndex].replace(/^Item Level:\s*/i, '')),
      requirements,
      modifiers: lines.slice(modifierStart).filter((line) => !/^Requirements:/i.test(line)),
    };
  }).filter(({ base }) => base);
  const spark = gems.find(({ name }) => name === 'Spark');
  assert(spark && Number.isFinite(checkpoint.measurements.hitDps),
    `Incomplete checkpoint data for ${checkpoint.id}`);
  const presentation = seed.presentation?.steps?.[checkpoint.id] ?? {};
  const root = step.phase === 'leveling'
    ? 'Leveling / Campaign'
    : step.phase === 'maps' ? 'Maps' : 'Endgame';
  return {
    id: checkpoint.id,
    trigger: step.trigger,
    kind: step.kind,
    phase: step.phase,
    root,
    description: step.description,
    presentation,
    label: presentation.label ?? step.trigger.replace(/^Level (\d+) modeled checkpoint$/i, 'Lv $1'),
    characterLevel: step.state.fields.characterLevel,
    skillLevel: Number(spark.level),
     mainGems: gems.filter(({ role }) => role === 'main'),
     supports: gems.filter(({ role }) => role === 'support'),
    equipment,
    nodeIds: checkpoint.allocatedNodeIds.map(String).sort(),
    ordinaryPoints: checkpoint.pointAccounting.counts.ordinary,
    ascendancyPoints: checkpoint.pointAccounting.counts.ascendancy,
    ordinaryNodeIds: checkpoint.allocatedNodeIds.map(String)
      .filter((id) => !geometryById.get(id)?.ascendancyName).sort(),
    ascendancyNodeIds: checkpoint.allocatedNodeIds.map(String)
      .filter((id) => geometryById.get(id)?.ascendancyName === seed.ascendancy &&
        id !== ascendancyStartId).sort(),
    measurements: checkpoint.measurements,
    transitions: seed.transitions.filter(({ from, to }) => from === checkpoint.id || to === checkpoint.id),
    code,
  };
});

assert.equal(seed.id, buildId);
assert.equal(stages.length, 10, 'The browser proof covers all ten authored checkpoints.');
assert.deepEqual(
  stages.map(({ id }) => id),
  seed.progression.map(({ id }) => id),
  'Every progression checkpoint has measured browser evidence.',
);
assert.equal(draftCompilation.id, buildId);
assert.equal(draftCompilation.progression.length, 10);
  assert.equal(draftCompilation.evidence?.status, 'draft');
assert.deepEqual(draftCompilation.evidence?.checkpoints, [],
  'Draft compilation must not promote or synthesize checkpoint evidence.');
assert.equal(report.status, 'draft');
assert.equal(report.checkpoints.length, 10);
for (const [index, stage] of stages.entries()) {
  const expected = seed.progression[index].state.fields;
  assert.equal(stage.ordinaryPoints, expected.ordinaryPassivePoints,
    `Ordinary point count differs from the authored level budget at ${stage.id}`);
  assert.equal(stage.ordinaryPoints, stage.characterLevel - 1,
    `Ordinary point allocation does not use the confirmed level budget at ${stage.id}`);
  assert.equal(stage.ascendancyPoints, expected.chronomancerPoints,
    `Ascendancy point count differs from the authored trial event at ${stage.id}`);
}

const expectedRequestFragments = [
  '/src/poe2/builds/seeds/spark-sorceress-chronomancer-guide-draft.json',
  '/src/poe2/builds/verification/spark-sorceress-chronomancer-guide-draft.json',
  '/src/poe2/builds/verification-inputs/spark-sorceress-chronomancer-guide-draft.json',
];

const metricFormatters = {
  hitDps: formatDps,
  ehp: (value) => String(Math.round(value)),
  physicalMaxHit: (value) => String(Math.round(value)),
  life: (value) => String(Math.round(value)),
  energyShield: (value) => String(Math.round(value)),
  manaRegen: (value) => value.toFixed(1),
  manaSpendRate: (value) => value.toFixed(1),
  manaUnreserved: (value) => String(Math.round(value)),
  manaCost: (value) => value.toFixed(1),
  fireResist: (value) => `${Math.round(value)}%`,
  coldResist: (value) => `${Math.round(value)}%`,
  lightningResist: (value) => `${Math.round(value)}%`,
  chaosResist: (value) => `${Math.round(value)}%`,
  strength: (value) => String(Math.round(value)),
  dexterity: (value) => String(Math.round(value)),
  intelligence: (value) => String(Math.round(value)),
  spirit: (value) => String(Math.round(value)),
  unreservedSpirit: (value) => String(Math.round(value)),
  speed: (value) => value.toFixed(2),
};

async function assertProductionExcludesDraft() {
  const assetDirectory = path.join(repository, 'dist/assets');
  let assets;
  try {
    assets = await readdir(assetDirectory);
  } catch {
    throw new Error('Production dist/assets is missing. Run `npm run build` before this browser regression.');
  }
  const content = await Promise.all(assets
    .filter((name) => name.endsWith('.js'))
    .map((name) => readFile(path.join(assetDirectory, name), 'utf8')));
  const forbidden = [
    'spark-sorceress-chronomancer-guide-draft',
    'spark-sorceress-chronomancer-draft',
    'character-level-1',
    'campaign-level-42',
    'Spark Sorceress · Chronomancer (Guide Draft)',
    'Spark Sorceress · Chronomancer (Uncalibrated Draft)',
  ];
  for (const identifier of forbidden) {
    assert(!content.some((chunk) => chunk.includes(identifier)),
      `Production JavaScript contains local draft identifier: ${identifier}`);
  }
}

async function assertStage(page, stage, index) {
  const steps = page.getByLabel('Guide steps');
  let selector = steps.getByRole('button', { name: stage.label, exact: true });
  if (!(await selector.isVisible())) {
    await steps.getByRole('button', { name: new RegExp(`^${stage.root}`) }).click();
    selector = steps.getByRole('button', { name: stage.label, exact: true });
  }
  await selector.click();
  await selector.waitFor({ state: 'visible' });
  assert.equal(await selector.getAttribute('aria-current'), 'step');
  const stagePanel = page.locator('[aria-labelledby="stage-content-heading"]');
  const goal = stage.presentation.goal ?? stage.description;
  await stagePanel.getByText(goal, { exact: true }).waitFor({ state: 'visible' });
  const skillSection = stagePanel.getByRole('heading', {
    name: `Gems at level ${stage.characterLevel}`,
    exact: true,
  }).locator('xpath=..');
  await skillSection.waitFor({ state: 'visible' });
  const mainGem = stage.mainGems[0];
  assert(mainGem, `No main gem expectation for ${stage.id}`);
  const mainEntry = skillSection.getByText(mainGem.name, { exact: true }).first();
  await mainEntry.waitFor({ state: 'visible' });
   assert((await mainEntry.locator('xpath=..').innerText()).includes(`Main skill · L${mainGem.level}`),
     `Main gem level/role differs from PoB2 code at ${stage.id}`);
   for (const utility of stage.mainGems.filter(({ name }) => name !== mainGem.name)) {
     const utilityEntry = skillSection.getByText(utility.name, { exact: true }).first();
     await utilityEntry.waitFor({ state: 'visible' });
     assert((await utilityEntry.locator('xpath=..').innerText()).includes(`Main skill · L${utility.level}`),
       `${utility.name} role/level differs from PoB2 code at ${stage.id}`);
   }
  for (const support of stage.supports) {
    const supportName = skillSection.getByText(support.name, { exact: true }).first();
    await supportName.waitFor({ state: 'visible' });
    assert((await supportName.locator('xpath=..').innerText()).includes(`Support · L${support.level}`),
      `${support.name} role/level differs from PoB2 code at ${stage.id}`);
  }
  const attributePanel = stagePanel.getByRole('heading', {
    name: 'Attributes to look for',
    exact: true,
  }).locator('xpath=..');
  const applicableRequirements = seed.requirements.attributes.filter((requirement) => {
    const match = /^(.+?)\s+level\s*[:#]?\s*(\d+)\b/i.exec(requirement.appliesTo.trim());
    return match && stage.mainGems.some((gem) =>
      gem.name.toLocaleLowerCase() === match[1].toLocaleLowerCase() &&
      Number(gem.level) === Number(match[2]),
    );
  });
  for (const requirement of applicableRequirements) {
    const measured = stage.measurements[requirement.attribute];
    assert(Number.isFinite(measured), `Missing measured ${requirement.attribute} at ${stage.id}`);
    await attributePanel.getByText(
      `${requirement.amount} required · ${Math.round(measured)} measured`,
      { exact: true },
    ).waitFor({ state: 'visible' });
  }
  const gearSection = stagePanel.getByRole('heading', {
    name: `Gear at level ${stage.characterLevel}`,
    exact: true,
  });
  if (stage.equipment.length) {
    await gearSection.waitFor({ state: 'visible' });
    const gearContent = gearSection.locator('xpath=..');
    for (const item of stage.equipment) {
      await gearContent.getByText(item.base, { exact: true }).first().waitFor({ state: 'visible' });
      if (item.modifiers.length) {
        await gearContent.getByText(item.modifiers[0], { exact: true }).first().waitFor({ state: 'visible' });
      }
      await gearContent.getByText(item.base, { exact: true }).first().hover();
      const rarityLabel = item.rarity?.toLocaleLowerCase();
      assert(rarityLabel, `PoB2 item rarity is missing for ${item.base} at ${stage.id}`);
      await page.getByText(`${rarityLabel[0].toLocaleUpperCase()}${rarityLabel.slice(1)} item`, {
        exact: true,
      }).first().waitFor({ state: 'visible' });
      if (item.requirements) {
        await page.getByText(`requires ${item.requirements}`, { exact: false })
          .first().waitFor({ state: 'visible' });
      }
    }
    await page.mouse.move(0, 0);
  } else if (await gearSection.count()) {
    const gearContent = gearSection.locator('xpath=..');
    assert((await gearContent.innerText()).includes('No equipment is modeled for this saved state'),
      `Empty start displays modeled equipment at ${stage.id}`);
  }
  const measurementReport = page.locator('#measurements');
  if (await measurementReport.getAttribute('open') === null) {
    await measurementReport.locator('summary').click();
  }
  const measurements = measurementReport.locator('[data-testid="poe2-measured-values"]');
  await measurements.waitFor({ state: 'visible' });
  for (const [key, value] of Object.entries(stage.measurements)) {
    const displayed = metricFormatters[key]?.(value) ?? String(Math.round(value * 100) / 100);
    const row = measurements.locator(`tr[data-metric="${key}"]`);
    await row.waitFor({ state: 'visible' });
    assert.equal((await row.locator('td').nth(1).innerText()).trim(), displayed,
      `${key} does not match the selected checkpoint report at ${stage.id}`);
  }

  const counters = page.getByLabel('Passive point counters');
  await counters.waitFor({ state: 'visible' });
  const counterText = (await counters.innerText()).toLowerCase();
  assert(counterText.includes(`ordinary\n${stage.ordinaryPoints} / ${stage.characterLevel - 1}`),
    `Ordinary point counter does not match the level budget at ${stage.id}`);
  assert(counterText.includes(`ascendancy\n${stage.ascendancyPoints} / 8`),
    `Ascendancy counter does not match the report at ${stage.id}`);
  assert(counterText.includes('weapon set 1\n0 / 24') && counterText.includes('weapon set 2\n0 / 24'),
    `Weapon set counters do not show the unspent budget at ${stage.id}`);

  const previous = index > 0 ? stages[index - 1] : undefined;
  const addedOrdinary = previous
    ? stage.ordinaryNodeIds.filter((id) => !previous.ordinaryNodeIds.includes(id))
    : [];
  if (addedOrdinary.length > 0) {
    const routeMarkers = page.locator('[data-route-rank]');
    assert(await routeMarkers.count() > 0, `No numbered allocation markers at ${stage.id}`);
    const routeList = page.getByText('spend them in this order', { exact: false });
    await routeList.first().waitFor({ state: 'visible' });
    const markerLabels = await routeMarkers.evaluateAll((markers) =>
      markers.map((marker) => marker.getAttribute('aria-label')).filter(Boolean));
    assert(markerLabels.every((label) => /Allocation order \d+: .+, \d+ points to reach/.test(label)),
      `Numbered allocation markers are missing node names or point costs at ${stage.id}`);
    assert((await stagePanel.innerText()).includes('needs no passive refund'),
      `Nested allocation is not described as refund-free at ${stage.id}`);
  }

  const tree = page.locator(`svg[aria-label*="${stage.label} passive tree"]`).first();
  await tree.waitFor({ state: 'visible' });
  assert((await tree.getAttribute('aria-label')).includes(`${stage.nodeIds.length} allocated passive nodes`),
    `Passive allocation count does not match report evidence for ${stage.id}`);
  await page.getByText(`${stage.ordinaryPoints} ordinary points`, { exact: false })
    .first().waitFor({ state: 'visible' });
  const selectedPassiveIds = await tree.locator('g[data-node-id]').evaluateAll((groups) =>
    groups.filter((group) => ['#f59e0b', '#34d399'].includes(
      group.querySelector('circle, rect')?.getAttribute('fill'),
    )).map((group) => group.getAttribute('data-node-id')).sort(),
  );
  assert.deepEqual(selectedPassiveIds, stage.ordinaryNodeIds,
    `Highlighted passive node IDs do not match report evidence for ${stage.id}`);
  const selectedAscendancyIds = await page.locator(
    '[data-ascendancy="Chronomancer"] li[data-node-id][data-selected="true"]',
  ).evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-node-id')).sort());
  assert.deepEqual(selectedAscendancyIds, stage.ascendancyNodeIds,
    `Highlighted ascendancy nodes do not match report evidence for ${stage.id}`);
  const awardOrder = seed.presentation.ascendancyOrder;
  for (let point = 0; point < stage.ascendancyPoints; point += 2) {
    const majorId = awardOrder[point + 1];
    assert(geometryById.get(majorId)?.notable,
      `Ascendancy pair at ${point + 2} points does not end on a major notable`);
    const card = page.locator(
      `[data-ascendancy="Chronomancer"] li[data-node-id="${majorId}"][data-selected="true"]`,
    );
    await card.waitFor({ state: 'visible' });
    assert((await card.innerText()).includes('NOTABLE'),
      `Ascendancy display does not mark ${majorId} as the notable at ${stage.id}`);
  }

  const thisStep = page.locator('#this-step');
  for (const change of stage.presentation.changes ?? []) {
    await thisStep.getByText(change, { exact: true }).waitFor({ state: 'visible' });
  }
  if (stage.presentation.trial) {
    await thisStep.getByText(stage.presentation.trial, { exact: false }).waitFor({ state: 'visible' });
  }
  const incoming = stage.transitions.find((transition) => transition.to === stage.id);
  if (incoming) {
    assert.equal(await thisStep.getAttribute('data-transition-id'), incoming.id,
      `This step does not bind its incoming transition at ${stage.id}`);
    await thisStep.getByText('Availability of the gems, items or trial points in this step is unverified', {
      exact: false,
    }).waitFor({ state: 'visible' });
  }
  for (const priority of stage.presentation.gearPriorities ?? []) {
    await page.locator('#gear').getByText(priority, { exact: true }).waitFor({ state: 'visible' });
  }

  assert.equal(await page.getByText('Developer diagnostics', { exact: true }).count(), 0,
    `Developer diagnostics leaked into the reader flow at ${stage.id}`);
  const copyButton = page.getByRole('button', { name: 'Copy PoB2 code', exact: true });
  await copyButton.waitFor({ state: 'visible' });
  const shownCode = await page.locator('textarea[aria-label="PoB2 build code"]').inputValue();
  assert.equal(shownCode, stage.code,
    `Rendered PoB2 code does not match ${stage.id} report evidence`);
  const openEvidence = page.locator('details[open]');
  assert.equal(await openEvidence.count(), 1, 'Only the explicitly opened gate report should be expanded');
  const pageSize = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  assert(pageSize.scrollWidth <= pageSize.width,
    `Horizontal page overflow at ${pageSize.width}px: scrollWidth=${pageSize.scrollWidth}`);
}

async function captureStage(page, viewport, stage, index) {
  await page.setViewportSize(viewport);
  await assertStage(page, stage, index);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.scrollTo(0, 0));
  await mkdir(screenshotDirectory, { recursive: true });
  const filename = `${stage.id}-${viewport.width}x${viewport.height}.png`;
  await page.screenshot({
    path: path.join(screenshotDirectory, filename),
    fullPage: true,
    animations: 'disabled',
  });
  console.log(`Captured ${filename}`);
}

async function captureElement(page, viewport, name, selector) {
  const locator = page.locator(selector).first();
  await locator.waitFor({ state: 'visible' });
  await locator.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const header = document.querySelector('header');
    if (header instanceof HTMLElement) {
      header.dataset.previousVisibility = header.style.visibility;
      header.style.visibility = 'hidden';
    }
  });
  await page.evaluate(() => document.fonts.ready);
  const filename = `${name}-${viewport.width}x${viewport.height}.png`;
  try {
    await locator.screenshot({
      path: path.join(screenshotDirectory, filename),
      animations: 'disabled',
    });
  } finally {
    await page.evaluate(() => {
      const header = document.querySelector('header');
      if (header instanceof HTMLElement) {
        header.style.visibility = header.dataset.previousVisibility ?? '';
        delete header.dataset.previousVisibility;
      }
    });
  }
  console.log(`Captured ${filename}`);
}

async function assertGuideSurfaces(page) {
  const cover = page.locator('figure[aria-label="Cover art placeholder"]');
  await cover.waitFor({ state: 'visible' });
  assert.equal(await cover.getAttribute('aria-label'), 'Cover art placeholder',
    'Cover placeholder is missing its label');
  const phaseSummary = page.locator('[data-testid="poe2-stage-dps"] [data-stage-id]');
  assert.equal(await phaseSummary.count(), 2,
    'The guide header must show two phase metrics, not one per checkpoint');
  const phaseLabels = await phaseSummary.evaluateAll((nodes) =>
    nodes.map((node) => node.textContent?.toLowerCase() ?? ''));
  assert(phaseLabels.some((label) => label.includes('campaign')) &&
    phaseLabels.some((label) => label.includes('endgame')),
  'Phase metrics do not cover campaign and endgame');
  const tags = (await page.getByLabel('Build tags').first().innerText()).toLowerCase();
  for (const tag of seed.presentation.tags) {
    assert(tags.includes(tag.label.toLowerCase()), `Authored build tag is missing: ${tag.label}`);
  }
  const changelog = page.locator('#changelog');
  await changelog.waitFor({ state: 'attached' });
  assert.equal(await changelog.getAttribute('open'), null, 'Changelog should start collapsed');
  assert((await changelog.locator('summary').innerText()).includes(
    `${seed.presentation.changelog.length} update`),
  'Changelog summary does not count the authored entries');
  const contents = page.locator('nav[aria-label="Contents"]');
  assert((await contents.getAttribute('class')).includes('lg:sticky'),
    'Contents navigation is not sticky on desktop');
  const guideHeader = page.locator('main header').first();
  assert(!(await guideHeader.innerText()).includes('character-level-1'),
    'Internal checkpoint ids leaked into the guide header');
}

/** A contents link must leave the heading below the sticky site header. */
async function assertAnchorOffset(page) {
  await page.locator('nav[aria-label="Contents"] a', { hasText: 'Passive Tree' }).first().click();
  await page.waitForFunction(() => {
    const header = document.querySelector('header');
    const target = document.getElementById('tree');
    if (!header || !target) return false;
    return target.getBoundingClientRect().top >= header.getBoundingClientRect().bottom - 2;
  }, null, { timeout: 5000 });
}

try {
  await assertProductionExcludesDraft();
  const address = await waitForServer();
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const viewport of [{ width: 1365, height: 900 }, { width: 375, height: 812 }]) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      const requestStart = browserRequests.length;
      page.on('request', (request) => browserRequests.push({ url: request.url() }));
      page.on('response', (response) => {
        const request = browserRequests.findLast((entry) => entry.url === response.url() && entry.status === undefined);
        if (request) request.status = response.status();
        if (response.status() >= 400) {
          browserErrors.push(`HTTP ${response.status()}: ${response.url()}`);
        }
      });
      page.on('requestfailed', (request) =>
        browserErrors.push(`request failed: ${request.url()} (${request.failure()?.errorText})`));
      page.on('pageerror', (error) => browserErrors.push(`uncaught: ${error.message}`));
      page.on('console', (message) => {
        if (message.type() === 'error') browserErrors.push(`console: ${message.text()}`);
      });
      await page.goto(new URL(`poe2-builds.html#build=${encodeURIComponent(buildId)}`, address).href);
      await page.getByRole('heading', { name: /Spark Sorceress/i }).waitFor({ state: 'visible' });
      await page.getByText(/Draft · local review only · not in the verified catalogue/i)
        .waitFor({ state: 'visible' });
      assert.equal(await page.getByRole('heading', { name: /Spark Sorceress/i }).count(), 1);
      assert.equal(await page.getByText('Loading draft evidence...', { exact: true }).count(), 0);
      for (const fragment of expectedRequestFragments) {
        assert(browserRequests.some(({ url }) => url.includes(fragment)),
          `Browser did not request committed draft evidence ${fragment}`);
      }
      await assertGuideSurfaces(page);
      await assertAnchorOffset(page);
      for (const [index, stage] of stages.entries()) {
        await captureStage(page, viewport, stage, index);
      }

      await captureElement(page, viewport, 'acceptance-cover-title-intro', 'main header');
      await captureElement(page, viewport, 'acceptance-sidebar', 'nav[aria-label="Contents"]');
      await captureElement(page, viewport, 'acceptance-this-step', '#this-step');
      await captureElement(page, viewport, 'acceptance-equipment', '#gear');
      await captureElement(page, viewport, 'acceptance-passive-tree', '#tree');
      await captureElement(page, viewport, 'acceptance-ascendancy', '#ascendancy');
      await captureElement(page, viewport, 'acceptance-gems', '#gems');
      await captureElement(page, viewport, 'acceptance-pob-changelog', '#pob');
      await captureElement(page, viewport, 'acceptance-changelog', '#changelog');

      // The tree viewport must survive step switches, as it does in PoE 1.
      const treeFor = (label) => page.locator(`svg[aria-label*="${label} passive tree"]`).first();
      const viewBoxOf = async (locator) => (await locator.getAttribute('viewBox'))?.trim();
      const focusedTreeStage = stages.at(-1);
      const focusedTreeLabel = focusedTreeStage.label;
      const fullViewBox = await viewBoxOf(treeFor(focusedTreeLabel));
      assert(fullViewBox, 'Tree has no initial viewBox at the level-100 step');
      const fullWidth = Number(fullViewBox.split(/\s+/)[2]);
      assert(Number.isFinite(fullWidth) && fullWidth > 0,
        `Tree initial viewBox is invalid: ${fullViewBox}`);
      await page.getByRole('button', { name: 'Zoom in' }).click();
      await page.getByRole('button', { name: 'Zoom in' }).click();
      const zoomed = await viewBoxOf(treeFor(focusedTreeLabel));
      assert(Number(zoomed.split(/\s+/)[2]) < fullWidth, 'Zoom control did not narrow the tree viewBox');
      const box = await treeFor(focusedTreeLabel).boundingBox();
      assert(box, 'Tree has no bounding box for panning');
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 45, box.y + box.height / 2 + 35);
      await page.mouse.up();
      const panned = await viewBoxOf(treeFor(focusedTreeLabel));
      assert.notEqual(panned, zoomed, 'Drag did not pan the tree viewBox');

      const stepsNav = page.getByLabel('Guide steps');
      await stepsNav.getByRole('button', { name: 'Endgame gear', exact: true }).click();
      await treeFor('Endgame gear').waitFor({ state: 'visible' });
      assert.equal(await viewBoxOf(treeFor('Endgame gear')), panned,
        'Tree viewport reset when moving one step back');
      await stepsNav.getByRole('button', { name: /^Maps/ }).click();
      await treeFor('Maps handoff').waitFor({ state: 'visible' });
      assert.equal(await viewBoxOf(treeFor('Maps handoff')), panned,
        'Tree viewport reset when moving two steps back');
      await stepsNav.getByRole('button', { name: /^Endgame/ }).click();
      await treeFor('Endgame gear').waitFor({ state: 'visible' });
      await stepsNav.getByRole('button', { name: focusedTreeLabel, exact: true }).click();
      await treeFor(focusedTreeLabel).waitFor({ state: 'visible' });
      assert.equal(await viewBoxOf(treeFor(focusedTreeLabel)), panned,
        'Tree viewport reset when returning to the endgame step');

      await page.getByRole('button', { name: 'Show the whole passive tree' }).click();
      const resetView = await viewBoxOf(treeFor(focusedTreeLabel));
      assert.equal(Number(resetView.split(/\s+/)[2]), fullWidth,
        'All control did not restore the whole-tree view');
      await page.getByRole('button', { name: 'Zoom in' }).click();
      assert(Number((await viewBoxOf(treeFor(focusedTreeLabel))).split(/\s+/)[2]) < fullWidth,
        'Zoom control stopped working after a step switch');

      await page.getByRole('button', { name: 'Compare passive tree stages', exact: true }).click();
      const treeSelectors = [
        page.getByRole('combobox', { name: 'First tree stage' }),
        page.getByRole('combobox', { name: 'Second tree stage' }),
      ];
      await treeSelectors[0].selectOption(focusedTreeStage.id);
      await treeSelectors[1].selectOption('campaign-level-42');
      const comparison = page.locator('[aria-label*="passive tree comparison"]').first();
      await comparison.waitFor({ state: 'visible' });
      assert((await comparison.getAttribute('aria-label'))
        .includes(`${focusedTreeLabel} to Second trial passive tree comparison`),
      'Tree comparison does not reflect the selected first and second stages');
      assert.equal(
        await page.getByLabel('Guide steps')
          .getByRole('button', { name: stages.at(-1).label, exact: true }).getAttribute('aria-current'),
        'step',
        'Tree comparison changed the selected progression stage',
      );

      await page.goto(new URL('poe2-builds.html', address).href);
      await page.getByRole('heading', { name: 'Builds', exact: true }).waitFor({ state: 'visible' });
      const draftCard = page.locator('[data-testid="poe2-guide-card"]').first();
      await draftCard.waitFor({ state: 'visible' });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: path.join(screenshotDirectory, `acceptance-catalogue-${viewport.width}x${viewport.height}.png`),
        fullPage: true,
        animations: 'disabled',
      });
      console.log(`Captured acceptance-catalogue-${viewport.width}x${viewport.height}.png`);
      await draftCard.screenshot({
        path: path.join(screenshotDirectory, `acceptance-build-card-${viewport.width}x${viewport.height}.png`),
        animations: 'disabled',
      });
      console.log(`Captured acceptance-build-card-${viewport.width}x${viewport.height}.png`);
      assert(await page.getByRole('button', { name: 'Card view' }).count() === 1,
        'Catalogue card/list icon controls are missing');
      assert(await page.getByRole('button', { name: 'List view' }).count() === 1,
        'Catalogue list icon control is missing');
      const tagFilter = page.getByRole('button', { name: 'Spell caster' });
      assert(await tagFilter.count() === 1, 'Authored playstyle tag filter is missing');
      await tagFilter.click();
      filterBorders.poe2 = await tagFilter.evaluate((element) =>
        getComputedStyle(element).borderColor);
      assert.deepEqual(browserErrors, [], `Browser errors at ${viewport.width}px`);
      const viewportRequests = browserRequests.slice(requestStart);
      assert(viewportRequests.every(({ status }) => Number.isInteger(status)),
        `Some browser requests were not completed at ${viewport.width}px`);
      console.log(
        `Browser ${viewport.width}px: ${viewportRequests.length} completed network requests; ` +
        `${browserErrors.length} console/page/network errors.`,
      );
      for (const fragment of expectedRequestFragments) {
        const evidenceRequests = viewportRequests.filter(({ url }) => url.includes(fragment));
        assert(evidenceRequests.length > 0, `No network evidence for ${fragment}`);
        console.log(`  ${evidenceRequests.map(({ status, url }) => `${status} ${new URL(url).pathname}`).join('\n  ')}`);
      }
      await context.close();
    }
    // PoE 1 reference captures for the side-by-side acceptance review.
    for (const viewport of [{ width: 1365, height: 900 }, { width: 375, height: 812 }]) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      await page.goto(new URL('builds.html', address).href);
      await page.getByRole('heading', { name: 'Builds', exact: true }).waitFor({ state: 'visible' });
      await page.evaluate(() => document.fonts.ready);
      const poe1Filter = page.locator('[aria-label="Catalogue controls"] button.rounded-full').first();
      await poe1Filter.click();
      filterBorders.poe1 = await poe1Filter.evaluate((element) =>
        getComputedStyle(element).borderColor);
      await page.screenshot({
        path: path.join(screenshotDirectory, `acceptance-poe1-catalogue-${viewport.width}x${viewport.height}.png`),
        fullPage: true,
        animations: 'disabled',
      });
      const poe1Card = page.locator('article').first();
      if (await poe1Card.count()) {
        await poe1Card.screenshot({
          path: path.join(screenshotDirectory, `acceptance-poe1-build-card-${viewport.width}x${viewport.height}.png`),
          animations: 'disabled',
        });
      }
      await page.goto(new URL('build.html#build=arc-elementalist', address).href);
      await page.locator('nav[aria-label="Contents"]').waitFor({ state: 'visible' });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: path.join(screenshotDirectory, `acceptance-poe1-guide-${viewport.width}x${viewport.height}.png`),
        fullPage: true,
        animations: 'disabled',
      });
      await captureElement(page, viewport, 'acceptance-poe1-cover-title-intro', 'main header');
      await captureElement(page, viewport, 'acceptance-poe1-sidebar', 'nav[aria-label="Contents"]');
      await captureElement(page, viewport, 'acceptance-poe1-passive-tree', 'section[aria-labelledby="tree"]');
      await captureElement(page, viewport, 'acceptance-poe1-ascendancy', 'section[aria-labelledby="ascendancy"]');
      await captureElement(page, viewport, 'acceptance-poe1-gems', 'section[aria-labelledby="gems"]');
      await context.close();
    }
    assert(filterBorders.poe2 && filterBorders.poe1,
      'Could not read the selected catalogue filter border in both games');
    assert.equal(filterBorders.poe2, filterBorders.poe1,
      'Selected catalogue filter border differs between PoE 1 and PoE 2');
  } finally {
    await browser.close();
  }
  console.log('Spark guide browser regression and screenshots passed.');
} finally {
  server.kill('SIGTERM');
  await waitForServerExit();
}
