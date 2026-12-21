// SPDX-License-Identifier: Apache-2.0
// Real-browser checks for the look: the public page has no settings button and paints look.css; the private editor
// (admin/) has the button, the right-hand drawer and the four steps, previews live, restores on close, and Publish writes look.css.
// Usage: node test/admin.e2e.mjs [chromium|firefox|webkit ...]
import { chromium, firefox, webkit } from 'playwright-core';
import { cpSync, mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../scripts/serve.mjs';
import { startAdmin } from '../scripts/admin-server.mjs';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const CSP = "default-src 'self'; connect-src 'self'";
const which = process.argv.slice(2).length ? process.argv.slice(2) : ['chromium', 'firefox', 'webkit'];
const engines = { chromium, firefox, webkit };
let failures = 0;
const check = (ok, msg, extra) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg + (!ok && extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!ok) failures++; };
const NEW_BG = '#EDEAE3', NEW_RGB = 'rgb(237, 234, 227)';

// the editor writes into a scratch copy of the repo, never into the real look.css
const scratch = mkdtempSync(join(tmpdir(), 'smoother-admin-'));
cpSync(repo, scratch, { recursive: true, filter: p => !/[\\/](node_modules|\.git|tmp|dist|samples)([\\/]|$)/.test(p.slice(repo.length)) && !/fonts[\\/](?!inter|jetbrains-mono)[^\\/]+[\\/]/.test(p.slice(repo.length)) });
rmSync(join(scratch, 'look.json'), { force: true });
const pub = await startServer(0), adm = await startAdmin(0, { root: scratch }), scratchPub = await startServer(0, { root: scratch });
const stop = () => { pub.server.close(); adm.server.close(); scratchPub.server.close(); rmSync(scratch, { recursive: true, force: true }); };
const bg = page => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

for (const name of which) {
  console.log(`\n=== ${name}`);
  let browser;
  try { browser = await engines[name].launch(); } catch (e) { check(false, `${name}: browser could not start`, String(e).split('\n')[0]); continue; }
  const track = async (url, mk) => {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, colorScheme: 'light' });
    const urls = [], off = [], origin = new URL(url).origin;
    await ctx.route('**/*', r => { const u = r.request().url(); urls.push(u); if (u.startsWith(origin) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); off.push(u); return r.abort(); });
    const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(String(e)));
    return { ctx, page, urls, off, errors };
  };

  // ---- the public page
  {
    const t = await track(pub.url), { page } = t;
    const resp = await page.goto(pub.url);
    await page.waitForSelector('#view canvas');
    check(resp.headers()['content-security-policy'] === CSP, `${name}: public page keeps the exact CSP`, resp.headers()['content-security-policy']);
    check(await page.locator('[title="Fournee settings"], .fk-btn, .fk-drawer, #fk-open').count() === 0, `${name}: public page has no settings button or drawer`);
    check(!t.urls.some(u => /\/admin\/|vendor\/fournee\/panel|__save/.test(u)), `${name}: public page loads no panel or admin files`);
    check(t.urls.some(u => /\/look\.css(\?|$)/.test(u)), `${name}: public page asks for look.css`);
    const defaultBg = await bg(page);
    check(t.off.length === 0 && t.errors.length === 0, `${name}: public page: no off-origin requests, no script errors`, { off: t.off, errors: t.errors });
    await t.ctx.close();

    const painted = await track(pub.url);
    await painted.ctx.route('**/look.css', r => r.fulfill({ status: 200, contentType: 'text/css', body: ':root:root:root { --fr-bg: #336699; }' }));
    await painted.page.goto(pub.url);
    check(await bg(painted.page) === 'rgb(51, 102, 153)', `${name}: public page paints what look.css says`, await bg(painted.page));
    await painted.ctx.close();

    const missing = await track(pub.url);
    await missing.ctx.route('**/look.css', r => r.fulfill({ status: 404, contentType: 'text/plain', body: 'not found' }));
    await missing.page.goto(pub.url); await missing.page.waitForSelector('#view canvas');
    check(await bg(missing.page) === defaultBg && defaultBg !== 'rgba(0, 0, 0, 0)', `${name}: a missing look.css falls back to the Fournee defaults`, { got: await bg(missing.page), defaultBg });
    await missing.ctx.close();
  }

  // ---- the private editor
  {
    const t = await track(adm.url), { page } = t, f = page.frameLocator('#page');
    await page.goto(adm.url + 'admin/');
    await f.locator('#fk-open').waitFor();
    const published = await page.frame({ url: /index\.html/ }).evaluate(() => getComputedStyle(document.body).backgroundColor);
    check(await f.locator('#fk-open').getAttribute('title') === 'Fournee settings', `${name}: admin has the Fournee settings button`);
    check(!(await f.locator('.fk-drawer').isVisible()), `${name}: the drawer starts closed`);
    check(!t.urls.some(u => /vendor\/fournee\/panel/.test(u)), `${name}: the panel is not loaded until the drawer opens`);
    await f.locator('#fk-open').click();
    await f.locator('.mise-shell__tabs').waitFor({ timeout: 30000 });
    check(await f.locator('.fk-drawer').isVisible() && await f.locator('.fk-drawer').getAttribute('aria-label') === 'Fournee settings', `${name}: the button opens the drawer`);
    const box = await f.locator('.fk-drawer').boundingBox();
    check(Math.abs(box.width - 840) <= 1 && Math.abs(box.x + box.width - 1400) <= 1, `${name}: the drawer is on the right and 840px wide`, box);
    const tabs = await f.locator('.mise-shell__tab').allInnerTexts();
    check(tabs.length === 4 && ['Frosting', 'Fontdant', 'Spec', 'Expo'].every((n, i) => tabs[i].includes(n)), `${name}: the four steps are there, in order`, tabs);
    check(await f.locator('.fk-body h3', { hasText: /^Look$/ }).count() === 1, `${name}: the panel sits in a section called Look`);
    check(t.urls.some(u => /vendor\/fournee\/panel\/steps\.js/.test(u)), `${name}: the panel loaded when the drawer opened`);

    // change a colour: the page behind changes live
    await f.locator('[data-hex="bg"]').fill(NEW_BG); await f.locator('[data-hex="bg"]').press('Enter');
    await page.waitForFunction(rgb => getComputedStyle(document.getElementById('page').contentDocument.body).backgroundColor === rgb, NEW_RGB, { timeout: 10000 }).catch(() => {});
    const live = await page.frame({ url: /index\.html/ }).evaluate(() => getComputedStyle(document.body).backgroundColor);
    check(live === NEW_RGB && live !== published, `${name}: changing a colour changes the page live`, { live, published });

    // close without Publish: the published look comes back
    await f.locator('.fk-close').click();
    const back = await page.frame({ url: /index\.html/ }).evaluate(() => getComputedStyle(document.body).backgroundColor);
    check(back === published && !(await f.locator('.fk-drawer').isVisible()), `${name}: closing without Publish restores the published look`, { back, published });
    check(!existsSync(join(scratch, 'look.json')) && !/EDEAE3/i.test(readFileSync(join(scratch, 'look.css'), 'utf8')), `${name}: nothing was written without Publish`);

    // Publish: look.css is written and the look survives a reload
    await f.locator('#fk-open').click(); await f.locator('.mise-shell__tabs').waitFor();
    await f.locator('[data-hex="bg"]').fill(NEW_BG); await f.locator('[data-hex="bg"]').press('Enter');
    await f.locator('[data-tab="expo"]').click();
    await f.locator('[data-pub]').click();
    await f.locator('.fk-status', { hasText: /^Published|^Not saved/ }).waitFor({ timeout: 20000 });
    const said = await f.locator('.fk-status').innerText();
    const css = readFileSync(join(scratch, 'look.css'), 'utf8');
    check(/^Published/.test(said) && /--fr-bg:\s*#EDEAE3/i.test(css), `${name}: Publish writes look.css`, { said, css: css.slice(0, 200) });
    check(existsSync(join(scratch, 'look.json')), `${name}: Publish also writes look.json to carry on editing`);
    check(t.off.length === 0, `${name}: no off-origin requests with the panel open`, t.off);
    check(t.errors.length === 0, `${name}: no script errors in the editor`, t.errors);
    await f.locator('.fk-close').click();
    check(await page.frame({ url: /index\.html/ }).evaluate(() => getComputedStyle(document.body).backgroundColor) === NEW_RGB, `${name}: after closing, the page keeps the published look`);

    await page.reload();
    await f.locator('#fk-open').waitFor();
    await page.waitForFunction(rgb => getComputedStyle(document.getElementById('page').contentDocument.body).backgroundColor === rgb, NEW_RGB, { timeout: 10000 }).catch(() => {});
    check(await page.frame({ url: /index\.html/ }).evaluate(() => getComputedStyle(document.body).backgroundColor) === NEW_RGB, `${name}: the published look persists across a reload`);
    await f.locator('#fk-open').click(); await f.locator('.mise-shell__tabs').waitFor();
    check((await f.locator('[data-hex="bg"]').inputValue()).toUpperCase() === NEW_BG, `${name}: the panel starts from the published look after a reload`);
    await t.ctx.close();

    // the public page, served from the same folder, now paints it and still has no button
    const after = await track(scratchPub.url);
    await after.page.goto(scratchPub.url); await after.page.waitForSelector('#view canvas');
    check(await bg(after.page) === NEW_RGB && await after.page.locator('.fk-btn').count() === 0, `${name}: the public page paints the published look.css, still without a button`);
    await after.ctx.close();
  }
  await browser.close();
  rmSync(join(scratch, 'look.json'), { force: true }); cpSync(join(repo, 'look.css'), join(scratch, 'look.css'));
}
stop();
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall admin and public-look checks passed');
process.exit(failures ? 1 : 0);
