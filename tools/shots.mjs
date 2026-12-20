// SPDX-License-Identifier: Apache-2.0
// Light-mode README screenshots, taken the real-time way (headless WebGL draws blank if you shoot at once):
// wait on the clock after the model loads and after each edit, then capture. Usage: node tools/shots.mjs
import { chromium } from 'playwright-core';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { startServer } from '../scripts/serve.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'docs'); mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const { server, url } = await startServer(0);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
const page = await ctx.newPage();
const ready = async () => { await page.waitForFunction(() => !document.getElementById('save').disabled, null, { timeout: 120000, polling: 250 }); await sleep(3000); };
const done = async () => { await page.waitForFunction(() => /^(Done|Shaved)/.test(document.getElementById('status').textContent), null, { timeout: 120000 }); await sleep(2500); };
const paint = async (fx, fy) => {
  const bb = await page.locator('#view canvas').boundingBox(), x = bb.x + bb.width * fx, y = bb.y + bb.height * fy;
  await page.mouse.move(x, y); await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(x + i * 7, y + i * 2, { steps: 2 });
  await page.mouse.up(); await sleep(1500);
};
await page.goto(url);
await page.screenshot({ path: join(out, 'screenshot-start.png') });
await page.click('#sampleBrain'); await ready();
await page.screenshot({ path: join(out, 'screenshot-brain.png') });
await page.check('#showMap'); await sleep(3500);
await page.screenshot({ path: join(out, 'screenshot-map.png') });
await page.uncheck('#showMap');
await page.click('#sampleStone'); await ready();
await page.click('#brush'); await paint(0.55, 0.42);
await page.screenshot({ path: join(out, 'screenshot-paint.png') });
await page.click('#apply'); await done();
await page.click('#shave'); await done();
await page.screenshot({ path: join(out, 'screenshot-smoothed.png') });
await browser.close(); server.close();
console.log('screenshots written to docs/');
