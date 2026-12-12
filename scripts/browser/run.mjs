import { mkdtemp, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const directory = path.dirname(fileURLToPath(import.meta.url));
const repository = path.resolve(directory, '../..');
const treeScreenshotSha256 = 'e60b62d86daa7122cf361e05126136661b1d6f8b1b541aef55faa8a2d8aafc09';
process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(directory, '.runtime/browsers');
const require = createRequire(path.join(directory, '.runtime', 'runner.cjs'));
const { chromium } = require('playwright');
const temporaryRoot = process.env.TMPDIR?.startsWith('/tmp/opencode/')
  ? process.env.TMPDIR
  : '/tmp/opencode';
const profile = await mkdtemp(path.join(temporaryRoot, 'buildpath-chromium-'));
const viteCli = path.join(repository, 'node_modules/vite/bin/vite.js');
const server = spawn(process.execPath, [viteCli, '--config', path.join(directory, 'vite.config.mjs')], {
  cwd: repository,
  env: { ...process.env, VITE_POE2_BETA_CANDIDATE: '1' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
let serverOutput = '';
server.stdout.setEncoding('utf8');
server.stdout.on('data', (chunk) => {
  serverOutput += chunk;
});

function bounded(promise, milliseconds, message) {
  let timeout;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timeout = setTimeout(() => reject(new Error(message)), milliseconds);
    }),
  ]).finally(() => clearTimeout(timeout));
}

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
  return new Promise((resolve) => server.once('exit', resolve));
}

try {
  const address = await waitForServer();

  const browser = await chromium.launchPersistentContext(profile, {
    headless: true,
    args: ['--no-sandbox'],
  });
  try {
    const page = await browser.newPage();
    const pageErrors = [];
    const watchPage = (target, errors) => {
      let rejectFailure;
      const failure = new Promise((_, reject) => { rejectFailure = reject; });
      failure.catch(() => {});
      const record = (message) => {
        errors.push(message);
        rejectFailure(new Error(message));
      };
      target.on('pageerror', (error) => record(`uncaught: ${error.message}`));
      target.on('console', (message) => {
        if (message.type() === 'error') record(`console: ${message.text()}`);
      });
      return { failure };
    };
    const failOnBrowserError = (watch, operation) => Promise.race([operation, watch.failure]);
    const pageWatch = watchPage(page, pageErrors);
    const assertNoBrowserErrors = (label, errors) => {
      if (errors.length) throw new Error(`${label} browser error(s): ${errors.join('; ')}`);
    };
    await failOnBrowserError(pageWatch, page.goto(new URL('scripts/browser/test.html', address).href));
    await failOnBrowserError(pageWatch, page.waitForFunction(() => {
        const status = document.querySelector('#result')?.getAttribute('data-status');
        return status === 'pass' || status === 'fail';
      }, null, { timeout: 20_000 }));
    const result = await page.locator('#result').textContent();
    assertNoBrowserErrors('Persistence page', pageErrors);
    if (result !== 'PASS') throw new Error(result ?? 'Browser assertion failed');
    console.log(`Chromium persistence proof: ${result}`);
    pageErrors.length = 0;

    await page.goto(new URL('filter.html', address).href);
    await page.getByRole('heading', { name: 'Filter', exact: true }).waitFor();
    if (await page.getByRole('button', { name: 'Path of Exile 1' }).getAttribute('aria-pressed') !== 'true') {
      throw new Error('The public builder did not select PoE 1 by default');
    }
    await page.getByRole('button', { name: 'Path of Exile 2' }).click();
    await page.getByText('beta', { exact: true }).waitFor();
    const candidateUrl = new URL(page.url());
    if (!candidateUrl.hash.includes('game=poe2')) {
      throw new Error('Switching games did not navigate to the local PoE 2 candidate route');
    }
    await page.reload();
    await page.getByText('beta', { exact: true }).waitFor();
    const restoredUrl = new URL(page.url());
    if (restoredUrl.hash !== candidateUrl.hash) {
      throw new Error(`Reload changed the PoE 2 candidate route hash (${restoredUrl.hash} vs ${candidateUrl.hash})`);
    }
    if (await page.getByRole('button', { name: 'Path of Exile 2' }).getAttribute('aria-pressed') !== 'true') {
      throw new Error('Reload did not restore the PoE 2 game selection');
    }
    const expected = await page.evaluate(async (hash) => {
      const [{ compileLocalPoe2Filter, POE2_LOCAL_CATALOGUE }, { defaultPoe2State }] =
        await Promise.all([
          import('/src/ui/poe2/local-candidate.ts'),
          import('/src/ui/poe2/catalogue.ts'),
        ]);
      const params = new URLSearchParams(hash.slice(1));
      const state = params.has('mode')
        ? {
            mode: params.get('mode'),
            ...(params.has('family') ? { familyId: params.get('family') } : {}),
            ...(params.has('ascendancy') ? { ascendancyId: params.get('ascendancy') } : {}),
            phase: params.get('phase'),
            strictness: params.get('strictness'),
          }
        : defaultPoe2State(POE2_LOCAL_CATALOGUE);
      const result = compileLocalPoe2Filter({ state, rules: [] });
      if (!result.ok) {
        throw new Error(`Could not compile expected PoE 2 artifact: ${result.diagnostics.map(({ message }) => message).join('; ')}`);
      }
      return { fileName: result.artifact.fileName, text: result.artifact.text };
    }, candidateUrl.hash);
    await page.getByRole('tab', { name: /From scratch/ }).click();
    await page.getByRole('button', { name: 'Download .filter', exact: true }).waitFor();

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download .filter' }).click();
    const download = await downloadPromise;
    if (download.suggestedFilename() !== expected.fileName) {
      throw new Error(`Unexpected PoE 2 download filename: ${download.suggestedFilename()} (expected ${expected.fileName})`);
    }
    const downloadPath = path.join(profile, download.suggestedFilename());
    await download.saveAs(downloadPath);
    const { readFile } = await import('node:fs/promises');
    const filterBytes = await readFile(downloadPath);
    const expectedBytes = Buffer.from(expected.text, 'utf8');
    if (!filterBytes.equals(expectedBytes)) {
      throw new Error(`Downloaded PoE 2 candidate filter differs from expected bytes (downloaded ${filterBytes.length} bytes, expected ${expectedBytes.length})`);
    }
    assertNoBrowserErrors('Cross-game route/export page', pageErrors);
    console.log('Chromium cross-game route/export proof: PASS');
    pageErrors.length = 0;

    const keyboardPage = await browser.newPage({ acceptDownloads: true });
    const keyboardErrors = [];
    const keyboardWatch = watchPage(keyboardPage, keyboardErrors);
    await failOnBrowserError(keyboardWatch, keyboardPage.goto(candidateUrl.href));
    await failOnBrowserError(
      keyboardWatch,
      keyboardPage.getByRole('heading', { name: 'Filter builder', exact: true }).waitFor(),
    );
    if (!(await failOnBrowserError(
      keyboardWatch,
      keyboardPage.getByText('beta', { exact: true }).isVisible(),
    ))) {
      throw new Error('Keyboard candidate route did not show the local PoE 2 beta notice');
    }

    async function tabTo(name) {
      for (let index = 0; index < 120; index += 1) {
        await failOnBrowserError(keyboardWatch, keyboardPage.keyboard.press('Tab'));
        const label = await failOnBrowserError(keyboardWatch, keyboardPage.evaluate(() => {
          const element = document.activeElement;
          return element?.getAttribute('aria-label') ||
            element?.textContent?.trim().replace(/\s+/g, ' ') ||
            element?.getAttribute('title') || '';
        }));
        if (label.includes(name)) return;
      }
      throw new Error(`Keyboard focus did not reach "${name}"`);
    }

    await tabTo('From scratch');
    await failOnBrowserError(keyboardWatch, keyboardPage.keyboard.press('Enter'));
    await failOnBrowserError(
      keyboardWatch,
      keyboardPage.getByRole('button', { name: 'Download .filter', exact: true }).waitFor(),
    );
    await tabTo('Download .filter');
    const keyboardDownloadPromise = failOnBrowserError(
      keyboardWatch,
      keyboardPage.waitForEvent('download'),
    );
    await failOnBrowserError(keyboardWatch, keyboardPage.keyboard.press('Enter'));
    const keyboardDownload = await keyboardDownloadPromise;
    if (keyboardDownload.suggestedFilename() !== expected.fileName) {
      throw new Error(`Keyboard export used unexpected filename: ${keyboardDownload.suggestedFilename()} (expected ${expected.fileName})`);
    }
    const keyboardDownloadPath = path.join(profile, `keyboard-${keyboardDownload.suggestedFilename()}`);
    await keyboardDownload.saveAs(keyboardDownloadPath);
    const keyboardBytes = await readFile(keyboardDownloadPath);
    if (!keyboardBytes.equals(expectedBytes)) {
      throw new Error(`Keyboard-exported PoE 2 filter differs from expected bytes (downloaded ${keyboardBytes.length} bytes, expected ${expectedBytes.length})`);
    }
    assertNoBrowserErrors('Keyboard candidate page', keyboardErrors);
    console.log('Chromium keyboard compile/export proof: PASS');

    await failOnBrowserError(
      pageWatch,
      page.goto(new URL('scripts/browser/tree.html', address).href),
    );
    await failOnBrowserError(pageWatch, page.waitForFunction(() => {
      const status = document.querySelector('#result')?.getAttribute('data-status');
      return status === 'pass' || status === 'fail';
    }, null, { timeout: 20_000 }));
    const treeResult = await failOnBrowserError(pageWatch, page.locator('#result').evaluate((element) => ({
      status: element.getAttribute('data-status'),
      renderMs: element.getAttribute('data-render-ms'),
      elements: element.getAttribute('data-elements'),
      nodes: element.getAttribute('data-nodes'),
      rectangles: element.getAttribute('data-rectangles'),
      svgNodes: element.getAttribute('data-svg-nodes'),
      edges: element.getAttribute('data-edges'),
      currentAllocations: element.getAttribute('data-current-allocations'),
      previousAllocations: element.getAttribute('data-previous-allocations'),
      keyboardUnion: element.getAttribute('data-keyboard-union'),
      viewport: element.getAttribute('data-viewport'),
      devicePixelRatio: element.getAttribute('data-device-pixel-ratio'),
      text: element.textContent,
    })));
    if (treeResult.status !== 'pass') throw new Error(treeResult.text ?? 'Tree browser evidence failed');
    const accessibleTree = page.getByRole('group', {
      name: `Synthetic checkpoint comparison; ${treeResult.currentAllocations} allocated passive nodes. Use arrow keys to inspect allocations. Drag to pan and use the mouse wheel to zoom.`,
    });
    const poe2TreeControls = page.locator('#tree-host [aria-label="Passive tree view controls"]');
    if (await failOnBrowserError(pageWatch, accessibleTree.count()) !== 1) {
      throw new Error('Passive tree is not exposed as an accessible group with keyboard instructions');
    }
    await failOnBrowserError(pageWatch, accessibleTree.evaluate((svg) => svg.blur()));

    const fullView = await accessibleTree.getAttribute('viewBox');
    const viewWidth = (value) => Number(value?.trim().split(/\s+/)[2]);
    await failOnBrowserError(pageWatch, poe2TreeControls.getByRole('button', { name: 'Zoom in' }).click());
    const zoomedView = await accessibleTree.getAttribute('viewBox');
    if (!(viewWidth(zoomedView) < viewWidth(fullView))) {
      throw new Error('PoE 2 Zoom in control did not narrow the tree viewport');
    }
    await failOnBrowserError(pageWatch, poe2TreeControls.getByRole('button', { name: 'Fit', exact: true }).click());
    const fittedView = await accessibleTree.getAttribute('viewBox');
    if (!fittedView || fittedView.trim().split(/\s+/).length !== 4 ||
        fittedView.trim().split(/\s+/).some((value) => !Number.isFinite(Number(value)))) {
      throw new Error('PoE 2 Fit control produced an invalid tree viewport');
    }
    await failOnBrowserError(pageWatch, poe2TreeControls.getByRole('button', { name: 'All', exact: true }).click());
    if (await accessibleTree.getAttribute('viewBox') !== fullView) {
      throw new Error('PoE 2 All control did not restore the full-tree viewport');
    }

    await failOnBrowserError(pageWatch, poe2TreeControls.getByRole('button', { name: 'Zoom in' }).click());
    const treeBox = await failOnBrowserError(pageWatch, accessibleTree.boundingBox());
    if (!treeBox) throw new Error('PoE 2 tree has no browser bounds for pan interaction');
    const panStart = { x: treeBox.x + treeBox.width / 2, y: treeBox.y + treeBox.height / 2 };
    const beforePan = await accessibleTree.getAttribute('viewBox');
    await failOnBrowserError(pageWatch, page.mouse.move(panStart.x, panStart.y));
    await failOnBrowserError(pageWatch, page.mouse.down());
    await failOnBrowserError(pageWatch, page.mouse.move(panStart.x + 45, panStart.y + 25, { steps: 4 }));
    await failOnBrowserError(pageWatch, page.mouse.up());
    const pannedView = await accessibleTree.getAttribute('viewBox');
    if (pannedView === beforePan) throw new Error('Dragging the PoE 2 tree did not pan its viewport');
    await failOnBrowserError(pageWatch, page.mouse.wheel(0, -160));
    if (await accessibleTree.getAttribute('viewBox') === pannedView) {
      throw new Error('Mouse-wheel interaction did not zoom the PoE 2 tree');
    }
    await failOnBrowserError(pageWatch, poe2TreeControls.getByRole('button', { name: 'All', exact: true }).click());
    if (await accessibleTree.getAttribute('viewBox') !== fullView) {
      throw new Error('PoE 2 view controls could not return to the full tree after pan and zoom');
    }

    await failOnBrowserError(pageWatch, page.mouse.move(0, 0));
    await failOnBrowserError(pageWatch, page.waitForTimeout(150));
    if (await failOnBrowserError(pageWatch, page.locator('[role="tooltip"]').count()) !== 0) {
      throw new Error('Passive tree screenshot still has a transient interaction tooltip');
    }
    const screenshot = await failOnBrowserError(
      pageWatch,
      page.locator('#tree-host').screenshot({ animations: 'disabled' }),
    );
    const screenshotSha256 = createHash('sha256').update(screenshot).digest('hex');
    if (screenshotSha256 !== treeScreenshotSha256) {
      throw new Error(
        `Passive tree visual baseline changed: expected ${treeScreenshotSha256}, got ${screenshotSha256}`,
      );
    }
    assertNoBrowserErrors('Tree rendering page', pageErrors);
    console.log(`PoE 2 Chromium tree: ${JSON.stringify({ ...treeResult, screenshotSha256 })}`);
  } finally {
    await bounded(browser.close(), 5_000, 'Timed out closing Chromium context');
  }
} catch (error) {
  console.error('Chromium browser proof failed.');
  console.error(error);
  if (serverOutput) console.error(serverOutput);
  process.exitCode = 1;
} finally {
  try {
    if (server.exitCode === null && server.signalCode === null) {
      server.kill('SIGTERM');
      try {
        await bounded(waitForServerExit(), 2_000, 'Vite did not stop after SIGTERM');
      } catch {
        server.kill('SIGKILL');
        await bounded(waitForServerExit(), 2_000, 'Vite did not stop after SIGKILL');
      }
    }
  } catch (error) {
    console.error('Vite cleanup failed:', error);
    process.exitCode = 1;
  } finally {
    await bounded(rm(profile, { recursive: true, force: true }), 3_000, 'Timed out removing Chromium profile')
      .catch((error) => {
        console.error('Chromium profile cleanup failed:', error);
        process.exitCode = 1;
      });
  }
}
