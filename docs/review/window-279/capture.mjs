import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const repo = path.resolve(process.env.REPO_ROOT ?? process.cwd());
const phase = process.env.EVIDENCE_PHASE;
const expectedSha = process.env.SOURCE_SHA;
assert(['before', 'after'].includes(phase), 'Set EVIDENCE_PHASE=before|after');
assert(expectedSha, 'Set SOURCE_SHA to the exact source revision');
const actualSha = execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
assert.equal(actualSha, expectedSha, 'Source worktree revision does not match the evidence manifest');

const outputDirectory = path.resolve(process.cwd(), 'docs/review/window-279', phase);
await mkdir(outputDirectory, { recursive: true });
const browserModule = '/home/gregor/.cache/opencode/runtimes/browser/node_modules/playwright/index.mjs';
const { chromium } = await import(pathToFileURL(browserModule));
const viteCli = path.join(repo, 'node_modules/vite/bin/vite.js');
const server = spawn(process.execPath, [
  viteCli, '--host', '127.0.0.1', '--port', '5279', '--strictPort',
], {
  cwd: repo,
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
server.stdout.setEncoding('utf8');
server.stderr.setEncoding('utf8');
server.stdout.on('data', (chunk) => { serverLog += chunk; });
server.stderr.on('data', (chunk) => { serverLog += chunk; });

async function waitForServer() {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`Vite exited early:\n${serverLog}`);
    if (/127\.0\.0\.1:5279/.test(serverLog)) return 'http://127.0.0.1:5279/';
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out starting Vite on 5279:\n${serverLog}`);
}

const targets = [
  { id: 'arc-elementalist', page: 'build.html', kind: 'poe1' },
  { id: 'boneshatter-juggernaut', page: 'build.html', kind: 'poe1' },
  { id: 'spark-sorceress-chronomancer-guide-draft', page: 'poe2-builds.html', kind: 'poe2' },
];
const viewports = [
  { name: 'desktop', width: 1365, height: 900 },
  { name: 'mobile', width: 375, height: 812 },
];
const results = [];
const browserErrors = [];

function installErrorCapture(page, buildId, viewport) {
  page.on('pageerror', (error) => browserErrors.push(`${buildId}/${viewport.name}: pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') browserErrors.push(`${buildId}/${viewport.name}: console: ${message.text()}`);
  });
  page.on('requestfailed', (request) =>
    browserErrors.push(`${buildId}/${viewport.name}: request failed: ${request.url()} (${request.failure()?.errorText})`));
  page.on('response', (response) => {
    if (response.status() >= 400) browserErrors.push(`${buildId}/${viewport.name}: HTTP ${response.status()}: ${response.url()}`);
  });
}

async function loadGuide(page, target, baseUrl, viewport) {
  const url = new URL(`${target.page}#build=${encodeURIComponent(target.id)}`, baseUrl).href;
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: `
    img, svg, canvas, video { visibility: hidden !important; }
    *, *::before, *::after { background-image: none !important; }
  ` });
  const heading = target.kind === 'poe1'
    ? page.getByRole('heading', { name: target.id === 'arc-elementalist' ? 'Arc Elementalist' : 'Boneshatter Juggernaut', exact: true })
    : page.getByRole('heading', { name: /Spark Sorceress/i });
  await heading.waitFor({ state: 'visible' });
  if (target.kind === 'poe2') {
    await page.getByText(/Draft · local review only · not in the verified catalogue/i).waitFor();
  }
  await page.evaluate(() => document.fonts.ready);
  const pageSize = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  assert(pageSize.scrollWidth <= pageSize.width,
    `${target.id} ${viewport.name}: horizontal overflow ${pageSize.scrollWidth} > ${pageSize.width}`);
  return url;
}

function pickerFor(page, target) {
  return target.kind === 'poe2'
    ? page.locator('nav[aria-label="Contents"]')
    : page.locator('nav[aria-label="Contents"]');
}

function rootButton(picker, phaseName) {
  return picker.getByRole('button').filter({ hasText: new RegExp(`^${phaseName}`, 'i') }).first();
}

async function selectRootLastStep(page, target, phaseName) {
  const picker = pickerFor(page, target);
  const phase = rootButton(picker, phaseName);
  await phase.scrollIntoViewIfNeeded();
  await phase.click();
  await assert.equal(await phase.getAttribute('aria-expanded'), 'true');
  const group = phase.locator('xpath=..');
  const buttons = group.getByRole('button');
  const count = await buttons.count();
  assert(count >= 2, `${target.id}: ${phaseName} has no child steps`);
  const last = buttons.nth(count - 1);
  const label = (await last.innerText()).trim();
  await last.click();
  await assertSelected(page, target, label);
  return label;
}

async function activeStepButtons(page) {
  return page.locator('button[aria-current="step"]').evaluateAll((buttons) =>
    buttons.map((button) => button.textContent?.trim().replace(/\s+/g, ' ')));
}

async function assertSelected(page, target, label) {
  await page.waitForFunction((wanted) =>
    [...document.querySelectorAll('button[aria-current="step"]')]
      .some((button) => button.textContent?.trim().replace(/\s+/g, ' ') === wanted), label);
  const active = await activeStepButtons(page);
  assert(active.length >= (target.kind === 'poe1' ? 2 : 2),
    `${target.id}: picker and sidebar did not synchronize (${active.length} active controls)`);
  assert(active.every((entry) => entry === label),
    `${target.id}: picker/sidebar mismatch: ${active.join(' | ')} vs ${label}`);
  const params = new URLSearchParams(new URL(page.url()).hash.slice(1));
  assert.equal(params.get('build'), target.id);
  assert(params.get('step'), `${target.id}: selected step did not update URL`);
  const modeledLevel = /\b(?:Lv|Level)\s*(\d+)/i.exec(label)?.[1];
  if (target.kind === 'poe1') {
    const levelHeading = page.locator('#gear h3');
    if (await levelHeading.count()) {
      assert.equal((await levelHeading.first().textContent()).trim(),
        `Gear at level ${modeledLevel}`,
      `${target.id}: selected gear snapshot level differs from ${label}`);
    }
  } else {
    assert(await page.locator('[aria-labelledby="stage-content-heading"]').count());
    assert((await page.locator('body').innerText()).includes(label),
      `${target.id}: selected snapshot label did not update`);
    const levelHeading = page.locator('#gear h3');
    if (await levelHeading.count()) {
      assert.equal((await levelHeading.first().textContent()).trim(),
        `Gear at level ${modeledLevel}`,
      `${target.id}: selected gear snapshot level differs from ${label}`);
    }
  }
}

async function phaseSwitchChecks(page, target) {
  const picker = pickerFor(page, target);
  const roots = ['Leveling', 'Maps', 'Endgame'];
  for (const rootName of roots) {
    const button = rootButton(picker, rootName);
    await button.scrollIntoViewIfNeeded();
    assert(await button.isVisible(), `${target.id}: ${rootName} root is inaccessible`);
  }

  const firstLevel = rootButton(picker, 'Leveling');
  await firstLevel.click();
  const levelGroup = firstLevel.locator('xpath=..');
  const firstStep = (await levelGroup.getByRole('button').nth(1).innerText()).trim();
  await assertSelected(page, target, firstStep);
  assert.equal(await firstLevel.getAttribute('aria-expanded'), 'true');
  assert((await firstLevel.getAttribute('class')).includes('text-zinc-300'),
    `${target.id}: selected Leveling root is not highlighted`);

  const maps = rootButton(picker, 'Maps');
  await maps.click();
  const mapsGroup = maps.locator('xpath=..');
  const mapFirst = (await mapsGroup.getByRole('button').nth(1).innerText()).trim();
  await assertSelected(page, target, mapFirst);
  assert((await maps.getAttribute('class')).includes('text-zinc-300'),
    `${target.id}: selected Maps root is not highlighted`);

  const endgame = rootButton(picker, 'Endgame');
  await endgame.click();
  const endgameGroup = endgame.locator('xpath=..');
  const endgameFirst = (await endgameGroup.getByRole('button').nth(1).innerText()).trim();
  await assertSelected(page, target, endgameFirst);
  assert((await endgame.getAttribute('class')).includes('text-zinc-300'),
    `${target.id}: selected Endgame root is not highlighted`);
}

async function checkStickyAndHeader(page, target, viewport) {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(100);
  const geometry = await page.evaluate(() => {
    const header = document.querySelector('header');
    const aside = document.querySelector('aside');
    const nav = document.querySelector('nav[aria-label="Contents"]');
    return {
      headerBottom: header?.getBoundingClientRect().bottom ?? -1,
      navTop: nav?.getBoundingClientRect().top ?? -1,
      navBottom: nav?.getBoundingClientRect().bottom ?? -1,
      viewportHeight: window.innerHeight,
      navHeight: nav?.getBoundingClientRect().height ?? 0,
      navPosition: nav ? getComputedStyle(nav).position : 'missing',
      navTopStyle: nav ? getComputedStyle(nav).top : 'missing',
      navClass: nav?.className ?? 'missing',
      asideTop: aside?.getBoundingClientRect().top ?? -1,
      asideBottom: aside?.getBoundingClientRect().bottom ?? -1,
      asidePosition: aside ? getComputedStyle(aside).position : 'missing',
      asideTopStyle: aside ? getComputedStyle(aside).top : 'missing',
      asideClass: aside?.className ?? 'missing',
      parentTop: aside?.parentElement?.getBoundingClientRect().top ?? -1,
      parentBottom: aside?.parentElement?.getBoundingClientRect().bottom ?? -1,
      scrollY: window.scrollY,
      scrollHeight: document.documentElement.scrollHeight,
    };
  });
  const problems = [];
  if (geometry.headerBottom < 0 || geometry.asideTop < geometry.headerBottom - 2) {
    problems.push(`sticky navigation overlaps header (${JSON.stringify(geometry)})`);
  }
  if (geometry.asideTop >= geometry.viewportHeight || geometry.asideBottom <= geometry.asideTop) {
    problems.push(`navigation is not visible at the page bottom (${JSON.stringify(geometry)})`);
  }
  if (phase === 'after') assert.deepEqual(problems, [], `${target.id} ${viewport.name}: ${problems.join('; ')}`);
  else if (problems.length) console.log(`Baseline navigation finding ${target.id}/${viewport.name}: ${problems.join('; ')}`);
}

async function keyboardCheck(page, target) {
  const picker = pickerFor(page, target);
  const before = new URL(page.url()).hash;
  const maps = rootButton(picker, 'Maps');
  await maps.focus();
  assert.equal(await page.evaluate(() => document.activeElement?.tagName), 'BUTTON',
    `${target.id}: phase control did not accept keyboard focus`);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() =>
    document.querySelectorAll('button[aria-current="step"]').length >= 2,
  null, { timeout: 5000 });
  const selected = await activeStepButtons(page);
  assert(selected.length >= 2 && selected.every((label) => /^Lv \d+/.test(label ?? '')),
    `${target.id}: Enter did not select and synchronize a playable step (${JSON.stringify(selected)}, ${page.url()})`);
  assert.notEqual(new URL(page.url()).hash, before,
    `${target.id}: keyboard activation did not update the selected-step URL`);
}

try {
  const baseUrl = await waitForServer();
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    for (const viewport of viewports) {
      for (const target of targets) {
        const context = await browser.newContext({
          viewport: { width: viewport.width, height: viewport.height },
          colorScheme: 'dark',
          reducedMotion: 'reduce',
        });
        const page = await context.newPage();
        installErrorCapture(page, target.id, viewport);
        const url = await loadGuide(page, target, baseUrl, viewport);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
          path: path.join(outputDirectory, `${target.id}-${viewport.name}-top.png`),
          animations: 'disabled',
        });
        const firstStepLabels = await activeStepButtons(page);

        const endgameLabel = await selectRootLastStep(page, target, 'Endgame');
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await checkStickyAndHeader(page, target, viewport);
        await page.screenshot({
          path: path.join(outputDirectory, `${target.id}-${viewport.name}-endgame-bottom.png`),
          animations: 'disabled',
        });
        const bottomUrl = page.url();
        let finalEndgameLabel = endgameLabel;
        if (phase === 'after') {
        await phaseSwitchChecks(page, target);
        const pageWidth = await page.evaluate(() => ({
          width: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
        }));
        assert(pageWidth.scrollWidth <= pageWidth.width,
          `${target.id} ${viewport.name}: phase navigation caused horizontal overflow`);
        await keyboardCheck(page, target);
          finalEndgameLabel = await selectRootLastStep(page, target, 'Endgame');

          const finalUrl = page.url();
          const deepLinkContext = await browser.newContext({
            viewport: { width: viewport.width, height: viewport.height },
            colorScheme: 'dark',
            reducedMotion: 'reduce',
          });
          const deepLinkPage = await deepLinkContext.newPage();
          installErrorCapture(deepLinkPage, target.id, viewport);
          await deepLinkPage.goto(finalUrl, { waitUntil: 'networkidle' });
          const selected = await activeStepButtons(deepLinkPage);
          assert(selected.length >= 2 && selected.every((entry) => entry === finalEndgameLabel),
            `${target.id}: deep link did not restore ${finalEndgameLabel}`);
          const backPage = await deepLinkContext.newPage();
          installErrorCapture(backPage, target.id, viewport);
          await backPage.goto(new URL(target.kind === 'poe1' ? 'builds.html' : 'poe2-builds.html', baseUrl).href);
          await backPage.goto(finalUrl, { waitUntil: 'networkidle' });
          await backPage.goBack();
          await backPage.waitForLoadState('domcontentloaded');
          assert(!new URL(backPage.url()).hash.includes(`build=${target.id}`),
            `${target.id}: browser Back did not leave the guide`);
          await deepLinkContext.close();
        }
        await context.close();
        results.push({
          id: target.id,
          viewport: `${viewport.width}x${viewport.height}`,
          theme: 'dark',
          initialUrl: url,
          endgameBottomUrl: bottomUrl,
          firstStepLabels,
          endgameLabel: finalEndgameLabel,
          checks: ['phase-switch', 'picker-sync', 'snapshot-sync', 'hash', 'deep-link', 'back', 'keyboard', 'overflow', 'sticky-header'],
        });
      }
    }
    assert.deepEqual(browserErrors, [], browserErrors.join('\n'));
  } finally {
    await browser.close();
  }
  console.log(JSON.stringify({ phase, sourceSha: actualSha, baseUrl, results }, null, 2));
} finally {
  if (server.exitCode === null && server.signalCode === null) {
    server.kill('SIGTERM');
    await new Promise((resolve) => server.once('exit', resolve));
  }
}
