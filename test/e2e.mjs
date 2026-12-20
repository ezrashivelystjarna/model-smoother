// SPDX-License-Identifier: Apache-2.0
// End-to-end checks in real browsers against the local static server (with the same headers as the deployed site).
// Usage: node test/e2e.mjs [chromium|firefox|webkit ...]    Evidence is written to tmp/evidence/.
import { chromium, firefox, webkit } from 'playwright-core';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../scripts/serve.mjs';
import { parseStl, measure, measureFile, maxBoxDelta, changedPoints } from './lib/stl.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const evid = join(root, 'tmp', 'evidence'); mkdirSync(evid, { recursive: true });
const LINE = 'For education and display only. Not a medical device. Not for diagnosis or treatment.';
const CSP = "default-src 'self'; connect-src 'self'";
const which = process.argv.slice(2).length ? process.argv.slice(2) : ['chromium', 'firefox', 'webkit'];
const engines = { chromium, firefox, webkit };
const results = [];
let failures = 0;
const check = (ok, msg, extra) => { results.push({ ok: !!ok, msg, extra }); console.log((ok ? 'PASS ' : 'FAIL ') + msg + (extra ? '  ' + JSON.stringify(extra) : '')); if (!ok) failures++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const { server, url } = await startServer(0);
const origin = new URL(url).origin;
const samples = { stone: measureFile(join(root, 'samples/sample-stone.stl')), brain: measureFile(join(root, 'samples/sample-brain.stl')) };
console.log('inputs', JSON.stringify({ stoneWatertight: samples.stone.watertight, brainWatertight: samples.brain.watertight }));

async function loadSample(page, which) {
  await page.click(which === 'brain' ? '#sampleBrain' : '#sampleStone');
  await page.waitForFunction(() => !document.getElementById('save').disabled, null, { timeout: 120000, polling: 250 });
  await sleep(1500);
}

// Paint a short stroke on the model, offset from the middle so it does not sit on an extreme edge of the model.
async function paintStroke(page, fx, fy) {
  const bb = await page.locator('#view canvas').boundingBox();
  const x = bb.x + bb.width * fx, y = bb.y + bb.height * fy;
  await page.mouse.move(x, y); await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(x + i * 6, y + i * 2, { steps: 2 });
  await page.mouse.up();
}

async function exportStl(page) {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#save')]);
  const path = await dl.path();
  return { name: dl.suggestedFilename(), bytes: readFileSync(path) };
}

for (const name of which) {
  console.log(`\n=== ${name}`);
  let browser;
  try { browser = await engines[name].launch(); } catch (e) { check(false, `${name}: browser could not start`, String(e).split('\n')[0]); continue; }
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  const offOrigin = [], allUrls = [];
  await ctx.route('**/*', route => {
    const u = route.request().url(); allUrls.push(u);
    if (u.startsWith(origin) || u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
    offOrigin.push(u); return route.abort();
  });
  const page = await ctx.newPage();
  const problems = [];
  page.on('pageerror', e => problems.push(String(e)));
  await page.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push({ directive: e.effectiveDirective, blocked: e.blockedURI })); });
  const resp = await page.goto(url);
  check(resp.headers()['content-security-policy'] === CSP, `${name}: page is served with the exact CSP`, resp.headers()['content-security-policy']);
  check((await page.locator('#disclaimer').innerText()).trim() === LINE && await page.locator('#disclaimer').isVisible(), `${name}: not-for-diagnosis line visible on the page`);

  // --- the main flow, on the stone sample (all browsers)
  await loadSample(page, 'stone');
  const info = await page.locator('#info').innerText();
  check(/sample-stone/.test(info) && /81,920|81920/.test(info), `${name}: stone sample loaded`, info);
  await page.click('#brush');
  await paintStroke(page, 0.55, 0.42);
  check(!(await page.locator('#shave').isDisabled()), `${name}: painting enables Shave`);
  check(await page.locator('#onlyPaint').isChecked(), `${name}: "Smooth only where I painted" turned on by painting`);
  const colourBefore = await page.evaluate(() => document.querySelector('#view canvas').width);
  await page.click('#apply');
  await page.waitForFunction(() => /^Done/.test(document.getElementById('status').textContent), null, { timeout: 120000 });
  await page.click('#shave');
  await page.waitForFunction(() => /^(Shaved|Nothing)/.test(document.getElementById('status').textContent), null, { timeout: 30000 });
  const shaveMsg = await page.locator('#status').innerText();
  check(/^Shaved/.test(shaveMsg), `${name}: shave moved points`, shaveMsg);
  check(!(await page.locator('#undo').isDisabled()), `${name}: Undo is available after edits`);
  const out = await exportStl(page);
  writeFileSync(join(evid, `${name}-stone-export.stl`), out.bytes);
  const m = parseStl(out.bytes), after = measure(m), before = samples.stone;
  const hdr = Buffer.from(m.header).toString('latin1').replace(/\0+$/, '');
  check(hdr === 'model-smoother export', `${name}: 80-byte header is exactly "model-smoother export"`, hdr);
  check(!Buffer.from(m.header).toString('latin1').includes('sample-stone') && !Buffer.from(m.header).toString('latin1').includes('sample'), `${name}: original file name is not in the header`);
  check(before.watertight && after.watertight, `${name}: stone export is watertight (input watertight=${before.watertight})`);
  const dBox = maxBoxDelta(before, after), dVol = Math.abs(after.volume - before.volume) / before.volume * 100;
  check(dBox <= 0.1, `${name}: stone bounding box within 0.1 mm`, { maxDeltaMm: +dBox.toFixed(4) });
  check(dVol <= 1, `${name}: stone volume within 1%`, { percent: +dVol.toFixed(3), before: +(before.volume / 1000).toFixed(2), after: +(after.volume / 1000).toFixed(2) });
  const changed = changedPoints(parseStl(readFileSync(join(root, 'samples/sample-stone.stl'))), m);
  check(changed > 100, `${name}: the export really differs from the input`, { pointsChanged: changed });
  check(after.triangles === before.triangles, `${name}: same triangle count`, { n: after.triangles });
  check(out.name === 'sample-stone-smoothed.stl', `${name}: download is named after the model`, out.name);

  // --- whole-model smooth with a larger bump removal, to show volume keeping
  await page.click('#brush');   // brush off
  await page.click('#clearPaint');
  await page.click('#reset');
  await page.click('#apply');
  await page.waitForFunction(() => /^Done/.test(document.getElementById('status').textContent), null, { timeout: 120000 });
  const whole = measure(parseStl((await exportStl(page)).bytes));
  const wVol = Math.abs(whole.volume - before.volume) / before.volume * 100;
  check(whole.watertight && wVol <= 1, `${name}: whole-model smooth keeps watertight and volume within 1%`, { volPct: +wVol.toFixed(3), boxDeltaMm: +maxBoxDelta(before, whole).toFixed(3) });

  // --- CSP: a deliberate off-origin request is blocked, and the violation is reported
  const probe = await page.evaluate(async () => {
    const r = {};
    try { await fetch('https://example.com/probe.txt'); r.fetch = 'allowed'; } catch (e) { r.fetch = 'blocked'; }
    const img = new Image(); img.src = 'https://example.com/probe.png';
    const s = document.createElement('script'); s.textContent = 'window.__inlineRan = true'; document.head.appendChild(s);
    await new Promise(res => setTimeout(res, 800));
    r.inlineRan = !!window.__inlineRan; r.violations = window.__csp.slice();
    return r;
  });
  check(probe.fetch === 'blocked', `${name}: off-origin fetch is blocked`);
  check(probe.violations.some(v => v.directive === 'connect-src' && /example\.com/.test(v.blocked)), `${name}: CSP violation reported for the off-origin fetch (connect-src)`, probe.violations);
  check(probe.violations.some(v => v.directive === 'img-src' || v.directive === 'default-src') && !probe.inlineRan, `${name}: off-origin image and inline script are blocked too`, { inlineRan: probe.inlineRan });
  check(offOrigin.length === 0, `${name}: no request left the page's own origin (network log)`, { total: allUrls.length, offOrigin });
  check(problems.length === 0, `${name}: no page errors`, problems);
  writeFileSync(join(evid, `${name}-network-log.txt`), allUrls.join('\n') + '\n');

  // --- brain sample, chromium only for speed: the acceptance flow on the Phase 0 brain
  if (name === 'chromium') {
    await page.goto(url);
    await loadSample(page, 'brain');
    await page.click('#brush'); await paintStroke(page, 0.6, 0.38);
    await page.click('#apply');
    await page.waitForFunction(() => /^Done/.test(document.getElementById('status').textContent), null, { timeout: 180000 });
    await page.click('#shave');
    await page.waitForFunction(() => /^(Shaved|Nothing)/.test(document.getElementById('status').textContent), null, { timeout: 60000 });
    const bo = await exportStl(page);
    writeFileSync(join(evid, 'chromium-brain-export.stl'), bo.bytes);
    const bm = measure(parseStl(bo.bytes)), bb = samples.brain;
    const bvol = Math.abs(bm.volume - bb.volume) / bb.volume * 100, bbox = maxBoxDelta(bb, bm);
    check(changedPoints(parseStl(readFileSync(join(root, 'samples/sample-brain.stl'))), parseStl(bo.bytes)) > 100, 'chromium: brain export really differs from the input');
    check(bb.watertight && bm.watertight, 'chromium: brain export is watertight (input watertight)', { triangles: bm.triangles });
    check(bbox <= 0.1, 'chromium: brain bounding box within 0.1 mm', { maxDeltaMm: +bbox.toFixed(4) });
    check(bvol <= 1, 'chromium: brain volume within 1%', { percent: +bvol.toFixed(4) });
    await page.click('#brush'); await page.click('#clearPaint'); await page.click('#reset');
    await page.click('#apply');
    await page.waitForFunction(() => /^Done/.test(document.getElementById('status').textContent), null, { timeout: 180000 });
    const bw = measure(parseStl((await exportStl(page)).bytes));
    check(bw.watertight && Math.abs(bw.volume - bb.volume) / bb.volume <= 0.01, 'chromium: whole-brain smooth stays watertight, volume within 1%',
      { volPct: +(Math.abs(bw.volume - bb.volume) / bb.volume * 100).toFixed(4), boxDeltaMm: +maxBoxDelta(bb, bw).toFixed(3) });
  }
  await browser.close();
}

server.close();
writeFileSync(join(evid, 'e2e-results.json'), JSON.stringify({ when: new Date().toISOString(), engines: which, results }, null, 1));
console.log(`\n${results.length - failures} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
