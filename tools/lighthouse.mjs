// SPDX-License-Identifier: Apache-2.0
// Lighthouse accessibility score for each page, run against the local server (same headers as the deployed site).
// Writes tmp/evidence/lighthouse-<page>.json and prints the scores. Exit 1 if any page scores under 90.
// Usage: node tools/lighthouse.mjs [url]   (default: the local server)
import lighthouse from 'lighthouse';
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../scripts/serve.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const evid = join(root, 'tmp', 'evidence'); mkdirSync(evid, { recursive: true });
const own = process.argv[2] ? null : await startServer(0);
const base = process.argv[2] || own.url;
const PORT = 9322;
const browser = await chromium.launch({ args: [`--remote-debugging-port=${PORT}`] });
let worst = 100;
for (const p of ['index.html', 'about.html']) {
  const r = await lighthouse(base + p, { port: PORT, output: 'json', onlyCategories: ['accessibility'], logLevel: 'error' });
  const score = Math.round(r.lhr.categories.accessibility.score * 100);
  const failed = Object.values(r.lhr.audits).filter(a => a.score === 0).map(a => a.id);
  writeFileSync(join(evid, `lighthouse-${p.replace('.html', '')}.json`), JSON.stringify({ url: base + p, score, failed, version: r.lhr.lighthouseVersion, userAgent: r.lhr.environment.hostUserAgent, fetchTime: r.lhr.fetchTime }, null, 1));
  console.log(`${p}: accessibility ${score}`, failed.length ? 'failed: ' + failed.join(', ') : '');
  worst = Math.min(worst, score);
}
await browser.close();
if (own) own.server.close();
process.exit(worst >= 90 ? 0 : 1);
