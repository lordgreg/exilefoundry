import { readdir, readFile } from 'node:fs/promises';
import os from 'node:os';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const directory = path.dirname(fileURLToPath(import.meta.url));
const repository = path.resolve(directory, '../..');
const output = path.join(repository, 'dist');
const runtime = path.join(directory, '.runtime');
process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(runtime, 'browsers');
const require = createRequire(path.join(runtime, 'runner.cjs'));
const { chromium } = require('playwright');
const iterations = Number(process.env.PERF_ITERATIONS ?? 5);
if (!Number.isInteger(iterations) || iterations < 1) {
  throw new Error('PERF_ITERATIONS must be a positive integer');
}

const buildEnvironment = { ...process.env, DEPLOY_ENV: 'production' };
delete buildEnvironment.VITE_POE2_BETA_CANDIDATE;
const npmArgs = process.env.npm_execpath
  ? [process.env.npm_execpath, 'run', 'build']
  : ['run', 'build'];
const build = spawnSync(process.env.npm_execpath ? process.execPath : 'npm', npmArgs, {
  cwd: repository,
  env: buildEnvironment,
  stdio: 'inherit',
});
if (build.error) throw build.error;
if (build.status !== 0) throw new Error(`Production build failed with status ${build.status}`);

async function unusedPort() {
  const server = createServer();
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function javascriptAssets(directoryPath) {
  const files = [];
  for (const entry of await readdir(directoryPath, { withFileTypes: true })) {
    const file = path.join(directoryPath, entry.name);
    if (entry.isDirectory()) files.push(...await javascriptAssets(file));
    else if (entry.name.endsWith('.js')) {
      const bytes = await readFile(file);
      files.push({
        file: path.relative(output, file).split(path.sep).join('/'),
        bytes: bytes.length,
        gzipBytes: gzipSync(bytes).length,
        brotliBytes: brotliCompressSync(bytes).length,
      });
    }
  }
  return files.sort((a, b) => a.file.localeCompare(b.file));
}

const port = await unusedPort();
const previewEnvironment = { ...process.env, DEPLOY_ENV: 'production' };
delete previewEnvironment.VITE_POE2_BETA_CANDIDATE;
const preview = spawn(process.execPath, [
  path.join(repository, 'node_modules/vite/bin/vite.js'),
  'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort',
], { cwd: repository, env: previewEnvironment, stdio: ['ignore', 'pipe', 'inherit'] });
let previewOutput = '';
preview.stdout.setEncoding('utf8');
preview.stdout.on('data', (chunk) => { previewOutput += chunk; });
let browser;
try {
  const baseUrl = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 15_000;
  let previewReady = false;
  while (Date.now() < deadline) {
    if (preview.exitCode !== null) throw new Error(`Vite preview exited: ${previewOutput}`);
    try {
      const response = await fetch(`${baseUrl}/filter.html`);
      if (response.ok) {
        previewReady = true;
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (!previewReady) throw new Error(`Vite preview did not become ready: ${previewOutput}`);
  browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const routes = [
    { name: 'poe1-builder', path: '/filter.html', expectedHeading: 'Filter' },
    { name: 'poe2-production-guides-route', path: '/builds.html?game=poe2', expectedHeading: 'Builds' },
    {
      name: 'poe1-guide-absolution-guardian',
      path: '/build/poe1/absolution-guardian.html#build=absolution-guardian&step=endgame-pinnacle',
      canonicalPath: '/build/poe1/absolution-guardian.html',
      expectedHeading: 'Absolution Guardian',
      passiveTree: true,
    },
  ];
  const measurements = [];
  for (const route of routes) {
    for (let iteration = 1; iteration <= iterations; iteration += 1) {
      const context = await browser.newContext({ viewport: { width: 1365, height: 900 } });
      const page = await context.newPage();
      const failures = [];
      page.on('pageerror', (error) => failures.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') failures.push(`console: ${message.text()}`);
      });
      page.on('requestfailed', (request) => {
        failures.push(`request failed: ${request.method()} ${request.url()} (${request.failure()?.errorText ?? 'unknown'})`);
      });
      let response;
      let measurement;
      try {
        response = await page.goto(`${baseUrl}${route.path}`, { waitUntil: 'load' });
        let passiveTree;
        if (route.passiveTree) {
          await page.waitForFunction(() => {
            const tree = [...document.querySelectorAll('svg[role="group"]')]
              .find((element) => element.getAttribute('aria-label')?.startsWith('Passive tree at '));
            return tree && tree.querySelectorAll('circle').length > 0 && tree.querySelectorAll('line').length > 0;
          }, { timeout: 30_000 });
          passiveTree = await page.evaluate(() => {
            const nav = performance.getEntriesByType('navigation')[0];
            const tree = [...document.querySelectorAll('svg[role="group"]')]
              .find((element) => element.getAttribute('aria-label')?.startsWith('Passive tree at '));
            if (!nav || !tree) throw new Error('Passive tree became unavailable before measurement');
            const resources = performance.getEntriesByType('resource')
              .filter((entry) => entry.initiatorType === 'script' && /tree-geometry/i.test(entry.name));
            return {
              ariaLabel: tree.getAttribute('aria-label'),
              readyMsFromNavigationStart: Math.round(performance.now() - nav.startTime),
              renderedNodeElements: tree.querySelectorAll('circle').length,
              renderedEdgeElements: tree.querySelectorAll('line').length,
              geometryChunkTransferBytes: resources.length
                ? resources.reduce((sum, entry) => sum + entry.transferSize, 0)
                : null,
              geometryChunkResources: resources.map((entry) => ({
                file: new URL(entry.name).pathname.split('/').at(-1),
                transferBytes: entry.transferSize,
                decodedBytes: entry.decodedBodySize,
              })),
            };
          });
        } else {
          await page.waitForTimeout(500);
        }
        const data = await page.evaluate(() => {
          const nav = performance.getEntriesByType('navigation')[0];
          const main = document.querySelector('main');
          if (!nav || !main) throw new Error('Route did not render a main landmark and navigation timing entry');
          const headings = [...document.querySelectorAll('h1')].map((heading) => heading.textContent?.trim() ?? '');
          const resources = performance.getEntriesByType('resource')
            .filter((entry) => entry.initiatorType === 'script' && entry.name.endsWith('.js'));
          return {
            title: document.title,
            headings,
            canonicalUrl: document.querySelector('link[rel="canonical"]')?.href ?? null,
            robots: document.querySelector('meta[name="robots"]')?.content ?? null,
            visibleMainText: main.innerText.trim().replace(/\s+/g, ' ').slice(0, 400),
            documentReadyState: document.readyState,
            domInteractiveMs: Math.round(nav.domInteractive),
            domCompleteMs: Math.round(nav.domComplete),
            loadEventEndMs: Math.round(nav.loadEventEnd),
            scriptResourceCount: resources.length,
            scriptTransferBytes: resources.reduce((sum, entry) => sum + entry.transferSize, 0),
            scripts: resources.map((entry) => ({
              file: new URL(entry.name).pathname.split('/').at(-1),
              transferBytes: entry.transferSize,
              decodedBytes: entry.decodedBodySize,
            })),
          };
        });
        if (route.passiveTree) data.passiveTree = passiveTree;
        const canonical = data.canonicalUrl ? new URL(data.canonicalUrl) : null;
        const robotsDirectives = (data.robots ?? '')
          .split(/[,\s]+/)
          .map((directive) => directive.trim().toLowerCase())
          .filter(Boolean);
        const invalidState = [];
        if (response?.status() !== 200) invalidState.push(`HTTP ${response?.status() ?? 'no response'}`);
        if (data.documentReadyState !== 'complete') invalidState.push(`readyState ${data.documentReadyState}`);
        if (!data.headings.includes(route.expectedHeading)) {
          invalidState.push(`headings ${JSON.stringify(data.headings)}`);
        }
        if (route.passiveTree) {
          if (!data.passiveTree?.ariaLabel) invalidState.push('passive tree did not render');
          if (data.passiveTree?.renderedNodeElements < 1) invalidState.push('passive tree has no rendered node elements');
          if (data.passiveTree?.renderedEdgeElements < 1) invalidState.push('passive tree has no rendered edge elements');
          if (!data.passiveTree?.readyMsFromNavigationStart) invalidState.push('passive tree readiness time is missing');
        }
        if (
          canonical?.origin !== 'https://exilefoundry.app' ||
          canonical.pathname !== (route.canonicalPath ?? route.path)
        ) {
          invalidState.push(`canonical ${data.canonicalUrl ?? 'missing or invalid'}`);
        }
        if (robotsDirectives.includes('noindex')) invalidState.push(`robots ${data.robots}`);
        if (failures.length) invalidState.push(`browser/request errors ${failures.join('; ')}`);
        if (invalidState.length) throw new Error(invalidState.join('; '));

        measurement = {
          route: route.name,
          url: route.path,
          iteration,
          httpStatus: response.status(),
          ...data,
          pageErrors: failures,
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(
          `${route.name} sample ${iteration} failed: ${message}; ` +
          `captured browser/request errors: ${failures.join('; ') || 'none'}`,
        );
      } finally {
        await context.close();
      }
      if (failures.length) {
        throw new Error(
          `${route.name} sample ${iteration} failed during browser cleanup: ` +
          `${failures.join('; ')}`,
        );
      }
      measurements.push(measurement);
    }
  }
  const files = await javascriptAssets(path.join(output, 'assets'));
  const totals = files.reduce((result, file) => ({
    bytes: result.bytes + file.bytes,
    gzipBytes: result.gzipBytes + file.gzipBytes,
    brotliBytes: result.brotliBytes + file.brotliBytes,
  }), { bytes: 0, gzipBytes: 0, brotliBytes: 0 });
  console.log(JSON.stringify({
    generatedAt: new Date().toISOString(),
    environment: {
      node: process.version,
      platform: process.platform,
      architecture: process.arch,
      osRelease: os.release(),
      cpuModel: os.cpus()[0]?.model ?? 'unknown',
      logicalCpuCount: os.cpus().length,
      totalMemoryBytes: os.totalmem(),
      browser: browser.version(),
      viewport: '1365x900',
      iterations,
      deployEnv: 'production',
      candidateMode: 'disabled',
      browserMode: 'headless, fresh context per sample',
      baseUrl,
    },
    routes: measurements,
    productionJavascript: { totals, files },
  }, null, 2));
} finally {
  await browser?.close();
  if (preview.exitCode === null) {
    preview.kill('SIGTERM');
    await new Promise((resolve) => preview.once('exit', resolve));
  }
}
