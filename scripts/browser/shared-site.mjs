import assert from 'node:assert/strict';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const directory = path.dirname(fileURLToPath(import.meta.url));
const repository = path.resolve(directory, '../..');
process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(directory, '.runtime/browsers');
const require = createRequire(path.join(directory, '.runtime', 'runner.cjs'));
const { chromium } = require('playwright');
const server = spawn(process.execPath, [
  path.join(repository, 'node_modules/vite/bin/vite.js'),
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

async function assertProductionExcludesSpark() {
  const assetDirectory = path.join(repository, 'dist/assets');
  const assets = await readdir(assetDirectory);
  const scripts = await Promise.all(assets
    .filter((name) => name.endsWith('.js'))
    .map((name) => readFile(path.join(assetDirectory, name), 'utf8')));
  assert(!scripts.some((script) => script.includes('spark-sorceress-chronomancer-draft')),
    'Production JavaScript contains the local Spark draft identifier');
}

async function assertNoOverflow(page, width) {
  const size = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    offenders: [...document.querySelectorAll('body *')]
      .map((element) => ({ element, rect: element.getBoundingClientRect() }))
      .filter(({ element, rect }) => rect.right > document.documentElement.clientWidth + 1
        || element.scrollWidth > element.clientWidth + 1)
      .slice(0, 20)
      .map(({ element, rect }) => `${element.tagName}.${element.className?.baseVal ?? element.className} (${Math.round(rect.left)}..${Math.round(rect.right)} sw=${element.scrollWidth}/cw=${element.clientWidth})`),
  }));
  assert(size.scrollWidth <= size.width,
    `Horizontal overflow at ${width}px: scrollWidth=${size.scrollWidth}; ${size.offenders.join(', ')}`);
}

try {
  await assertProductionExcludesSpark();
  const address = await waitForServer();
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  try {
    await mkdir(path.join(repository, '.cache', 'browser'), { recursive: true });
    for (const viewport of [{ width: 1365, height: 900 }, { width: 375, height: 812 }]) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(`uncaught: ${error.message}`));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(`console: ${message.text()}`);
      });

      await page.goto(new URL('builds.html', address).href);
      await page.getByRole('heading', { name: 'Builds', exact: true }).waitFor();
      assert.equal(await page.getByRole('button', { name: 'Path of Exile 1' }).getAttribute('aria-pressed'), 'true');
      const poe1Class = page.locator('section[aria-label="Catalogue controls"] .border-t button').first();
      await poe1Class.click();
      assert.equal(await poe1Class.getAttribute('aria-pressed'), 'true');
      await page.getByRole('button', { name: 'Reset', exact: true }).click();
      await assertNoOverflow(page, viewport.width);

      const poe1Build = page.locator('article a[href^="./build.html#build="]').first();
      const poe1Href = await poe1Build.getAttribute('href');
      assert(poe1Href, 'PoE 1 catalogue has no build details link');
      await poe1Build.click();
      await page.waitForURL((url) => url.pathname.endsWith('/build.html') && !url.search);
      await page.locator('button[aria-current="step"]').first().waitFor();
      assert.equal(await page.getByRole('button', { name: 'Path of Exile 1' }).getAttribute('aria-pressed'), 'true');
      await assertNoOverflow(page, viewport.width);

      await page.getByRole('button', { name: 'Path of Exile 2' }).click();
      await page.waitForURL((url) => url.pathname.endsWith('/builds.html') && url.search === '?game=poe2');
      await page.getByRole('heading', { name: 'Builds', exact: true }).waitFor();
      assert.equal(await page.getByRole('button', { name: 'Path of Exile 2' }).getAttribute('aria-pressed'), 'true');
      const sparkCard = page.getByTestId('poe2-guide-card').filter({
        has: page.getByRole('link', { name: /Spark Sorceress/ }),
      }).first();
      await sparkCard.waitFor({ state: 'visible' });

      const sorceress = page.getByRole('button', { name: 'Sorceress', exact: true });
      await sorceress.click();
      assert.equal(await sorceress.getAttribute('aria-pressed'), 'true');
      await page.getByTestId('poe2-catalogue-count').getByText('1/1 shown').waitFor();
      await sorceress.click();
      await page.getByTestId('poe2-catalogue-count').getByText('1/1 shown').waitFor();
      await sorceress.click();
      await page.getByRole('button', { name: 'Reset', exact: true }).click();
      await sparkCard.waitFor({ state: 'visible' });
      await assertNoOverflow(page, viewport.width);

      const sparkLink = sparkCard.getByRole('link', { name: /Spark Sorceress/ });
      assert((await sparkLink.getAttribute('href'))?.startsWith('./build.html?game=poe2#build='),
        'PoE 2 catalogue does not use the shared build details route');
      await sparkLink.click();
      await page.waitForURL((url) => url.pathname.endsWith('/build.html') && url.search === '?game=poe2');
       await page.getByText('Draft · local review only · not in the verified catalogue').waitFor();
      assert.match(await page.title(), /Spark Sorceress/);

      const steps = page.getByRole('navigation', { name: 'Guide steps' });
      await steps.getByRole('button', { name: 'Second trial', exact: true }).click();
      await page.getByRole('heading', { name: 'Gems at level 42', exact: true }).waitFor();
      await steps.getByRole('button', { name: /^Endgame/ }).click();
      const endgameStep = steps.getByRole('button', { name: 'Level 100 optimization', exact: true });
      await endgameStep.waitFor({ state: 'visible' });
      await endgameStep.click();
      await page.getByRole('heading', { name: 'Gems at level 100', exact: true }).waitFor();
      assert.equal(await endgameStep.getAttribute('aria-current'), 'step');
      await page.locator('[aria-label^="Level 100 optimization passive tree"]').waitFor();
      await assertNoOverflow(page, viewport.width);
      await page.screenshot({
        path: path.join(repository, '.cache', 'browser', `build-v3-spark-${viewport.width}.png`),
        fullPage: true,
      });

      await page.getByLabel('Site').getByRole('link', { name: 'Filter', exact: true }).click();
      await page.waitForURL((url) => url.pathname.endsWith('/poe2-filter.html') && url.hash === '#game=poe2');
      await page.getByRole('heading', { name: 'Filter', exact: true }).waitFor();
      await page.getByRole('tab', { name: /From scratch/ }).click();
      await page.getByRole('button', { name: 'Download .filter', exact: true }).waitFor();
      assert.equal(await page.getByRole('button', { name: 'Path of Exile 2' }).getAttribute('aria-pressed'), 'true');
      await assertNoOverflow(page, viewport.width);

      assert.deepEqual(errors, [], `Browser errors at ${viewport.width}px`);
      console.log(`Shared catalogue, filter, guide and progression at ${viewport.width}px: PASS`);
      await context.close();
    }
  } finally {
    await browser.close();
  }
  console.log('Shared game-aware site browser regression passed.');
} finally {
  server.kill('SIGTERM');
  if (server.exitCode === null && server.signalCode === null) {
    await new Promise((resolve) => server.once('exit', resolve));
  }
}
