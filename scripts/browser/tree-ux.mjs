import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const directory = path.dirname(fileURLToPath(import.meta.url));
const repository = path.resolve(directory, '../..');
const runtime = path.join(directory, '.runtime');
process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(runtime, 'browsers');
const require = createRequire(path.join(runtime, 'runner.cjs'));
const { chromium } = require('playwright');

async function unusedPort() {
  const { createServer } = await import('node:net');
  const server = createServer();
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function startServer(args, env) {
  const port = await unusedPort();
  const process = spawn(globalThis.process.execPath, args(port), {
    cwd: repository,
    env,
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  let output = '';
  process.stdout.setEncoding('utf8');
  process.stdout.on('data', (chunk) => { output += chunk; });
  const url = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    if (process.exitCode !== null) throw new Error(`Tree browser server exited: ${output}`);
    try {
      if ((await fetch(`${url}/`)).ok) return { process, url };
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  process.kill('SIGTERM');
  throw new Error(`Tree browser server did not start: ${output}`);
}

async function stopServer(server) {
  if (!server || server.process.exitCode !== null) return;
  server.process.kill('SIGTERM');
  await Promise.race([
    new Promise((resolve) => server.process.once('exit', resolve)),
    new Promise((resolve) => setTimeout(resolve, 5_000)),
  ]);
  if (server.process.exitCode === null) server.process.kill('SIGKILL');
}

async function sample(page, game, viewport, outputDirectory, urls) {
  await page.setViewportSize(viewport);
  const url = game === 'poe1'
    ? '/build.html#build=absolution-guardian&step=endgame-pinnacle'
    : '/poe2-builds.html#build=spark-sorceress-chronomancer-guide-draft&step=endgame-level-90';
  await page.goto(`${game === 'poe1' ? urls.poe1 : urls.poe2}${url}`, {
    waitUntil: 'load',
  });
  const tree = game === 'poe1'
    ? page.locator('svg[aria-label^="Passive tree at "]')
    : page.locator('svg[aria-label*="allocated passive nodes"]');
  await tree.waitFor({ state: 'visible', timeout: 30_000 });
  await page.waitForFunction((selector) => {
    const element = document.querySelector(selector);
    return element && element.querySelectorAll('circle').length > 100;
  }, await tree.evaluate((element) => `svg[aria-label="${element.getAttribute('aria-label')}"]`));
  const pageWidth = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  assert(pageWidth.content <= pageWidth.viewport,
    `${game} page overflows at ${viewport.width}px (${pageWidth.content}px)`);
  const label = await tree.getAttribute('aria-label');
  const before = await tree.evaluate((svg) => ({
    bounds: (() => {
      const { x, y, width, height } = svg.getBoundingClientRect();
      return { x, y, width, height };
    })(),
    viewBox: svg.getAttribute('viewBox'),
    circles: svg.querySelectorAll('circle').length,
    lines: svg.querySelectorAll('line').length,
    groups: svg.querySelectorAll('g').length,
  }));
  const viewportName = `${viewport.width}x${viewport.height}`;
  await mkdir(outputDirectory, { recursive: true });
  await tree.screenshot({ path: path.join(outputDirectory, `${game}-${viewportName}-before.png`) });
  const fitButton = page.getByRole('button', { name: /^fit$/i });
  await fitButton.click();
  const fittedViewBox = await tree.getAttribute('viewBox');
  await tree.screenshot({ path: path.join(outputDirectory, `${game}-${viewportName}-fit.png`) });
  await page.locator('button').filter({ hasText: /^all$/i }).click();

  const startFrameSampling = async () => tree.evaluate((svg) => {
    const samples = [];
    let previous = performance.now();
    window.__treeFrameSamples = samples;
    window.__treeFrameSampling = true;
    const frame = (now) => {
      if (!window.__treeFrameSampling) return;
      samples.push(now - previous);
      previous = now;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    const { x, y, width, height } = svg.getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2 };
  });
  const stopFrameSampling = async () => tree.evaluate((svg) => {
    window.__treeFrameSampling = false;
    const frames = window.__treeFrameSamples.slice(1);
    const sorted = [...frames].sort((a, b) => a - b);
    return {
      frameSamples: frames.length,
      medianFrameMs: sorted[Math.floor(sorted.length / 2)] ?? null,
      p95FrameMs: sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? null,
      maxFrameMs: Math.max(...frames),
      framesOver16ms: frames.filter((duration) => duration > 16.7).length,
      framesOver33ms: frames.filter((duration) => duration > 33.3).length,
      finalViewBox: svg.getAttribute('viewBox'),
    };
  });
  const center = await startFrameSampling();
  await page.mouse.move(center.x, center.y);
  for (let index = 0; index < 12; index += 1) {
    await page.mouse.wheel(0, index % 2 ? -120 : 120);
    await page.waitForTimeout(80);
  }
  const zoomPerformance = await stopFrameSampling();

  await fitButton.click();
  const panStartViewBox = await tree.getAttribute('viewBox');
  const panCenter = await tree.boundingBox();
  if (!panCenter) throw new Error(`${game} tree has no browser bounding box`);
  const start = await startFrameSampling();
  const deltaX = Math.min(75, panCenter.width / 4);
  if (viewport.width < 500) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ id: 1, x: start.x, y: start.y }],
    });
    for (let step = 1; step <= 12; step += 1) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ id: 1, x: start.x + deltaX * step / 12, y: start.y + 24 * step / 12 }],
      });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  } else {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + deltaX, start.y + 24, { steps: 12 });
    await page.mouse.up();
  }
  const panPerformance = await stopFrameSampling();
  const panEndViewBox = await tree.getAttribute('viewBox');
  assert.notEqual(panEndViewBox, panStartViewBox, `${game} pan did not move the tree at ${viewportName}`);
  await tree.screenshot({ path: path.join(outputDirectory, `${game}-${viewportName}-after-pan.png`) });
  const controls = await page.getByRole('button', { name: 'Zoom in' }).count();
  assert.equal(controls, 1, `${game} tree zoom controls are unavailable at ${viewportName}`);
  return {
    game,
    viewport: viewportName,
    label,
    before,
    fittedViewBox,
    performance: {
      zoom: zoomPerformance,
      pan: { ...panPerformance, startViewBox: panStartViewBox, endViewBox: panEndViewBox },
    },
  };
}

const outputDirectory = path.join(repository, 'docs/review/tree-135');
const prod = await startServer(
  (port) => [
    path.join(repository, 'node_modules/vite/bin/vite.js'),
    'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort',
  ],
  { ...process.env, DEPLOY_ENV: 'production' },
);
const candidate = await startServer(
  (port) => [
    path.join(repository, 'node_modules/vite/bin/vite.js'),
    '--config', path.join(directory, 'vite.config.mjs'), '--host', '127.0.0.1', '--port', String(port), '--strictPort',
  ],
  { ...process.env, VITE_POE2_BETA_CANDIDATE: '1' },
);
let browser;
try {
  browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const results = [];
  for (const viewport of [{ width: 1365, height: 900 }, { width: 375, height: 812 }]) {
    const mobile = viewport.width < 500;
    const context = await browser.newContext({
      viewport,
      isMobile: mobile,
      hasTouch: mobile,
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    for (const game of ['poe1', 'poe2']) {
      results.push(await sample(page, game, viewport, outputDirectory, { poe1: prod.url, poe2: candidate.url }));
    }
    assert.deepEqual(errors, [], `Browser errors at ${viewport.width}px`);
    await context.close();
  }
  console.log(JSON.stringify({ browser: browser.version(), results }, null, 2));
} finally {
  await browser?.close();
  await Promise.all([stopServer(prod), stopServer(candidate)]);
}
