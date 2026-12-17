import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import path from 'node:path';

const directory = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(directory, '../..');
process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(directory, '.runtime/browsers');
const require = createRequire(path.join(directory, '.runtime', 'runner.cjs'));
const { chromium } = require('playwright');
// Run against the built site, so the lazy metadata chunk and browser-only
// compression path are exercised, not just the same serializer in Node.
const server = spawn(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'),
  'preview', '--host', '127.0.0.1', '--port', '4187', '--strictPort'],
  { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] });
let browser;
try {
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Preview did not start')), 15_000);
    server.stdout.on('data', data => {
      if (String(data).includes('http://127.0.0.1:4187')) {
        clearTimeout(timeout);
        resolve();
      }
    });
    server.once('exit', code => { clearTimeout(timeout); reject(new Error(`Preview exited ${code}`)); });
  });
  browser = await chromium.launch({ headless: true, args: ['--no-sandbox'],
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  for (const viewport of [{ width: 1365, height: 900 }, { width: 375, height: 812 }]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    let exporterRequests = 0;
    page.on('request', request => { if (/\/assets\/pob1-export-/.test(request.url())) exporterRequests++; });
    await page.goto('http://127.0.0.1:4187/build/poe1/absolution-guardian.html#build=absolution-guardian&step=maps-red');
    const generate = page.getByRole('button', { name: 'Generate PoB code', exact: true });
    await generate.waitFor();
    assert.equal(exporterRequests, 0, 'Metadata must not load before export is requested');
    await generate.click();
    const copy = page.getByRole('button', { name: 'Copy full PoB code', exact: true });
    await copy.waitFor();
    assert.equal(exporterRequests, 1, 'Expected one lazy exporter request');
    await page.getByText('show the code', { exact: true }).click();
    const code = await page.getByLabel('Path of Building code').inputValue();
    const xml = inflateSync(Buffer.from(code, 'base64url')).toString('utf8');
    assert.match(xml, /<Build [^>]*level="1"/);
    assert.match(xml, /<Items activeItemSet="1">/);
    assert.match(xml, /<Skills activeSkillSet="1">/);
    assert.match(xml, /<Tree activeSpec="1">/);
    assert.match(xml, /Level 1/i);
    assert.match(xml, /<Item [^>]*id="\d+"/);
    await copy.click();
    await page.getByRole('button', { name: 'Copied', exact: true }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), code);
    await page.getByRole('button', { name: 'Regenerate PoB code', exact: true }).click();
    await copy.waitFor();
    assert.equal(await page.getByLabel('Path of Building code').inputValue(), code);
    if (process.env.POB_SCREENSHOT_DIR) {
      await page.locator('#pob').scrollIntoViewIfNeeded();
      await page.locator('#pob').screenshot({path: path.join(process.env.POB_SCREENSHOT_DIR, `after-${viewport.width}.png`)});
    }
    console.log(`PoB browser export, copy, regenerate at ${viewport.width}px: PASS`);
    await context.close();
  }
} finally {
  await browser?.close();
  server.kill();
}
