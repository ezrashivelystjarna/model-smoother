// SPDX-License-Identifier: Apache-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { request as httpRequest } from 'node:http';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startAdmin } from '../../scripts/admin-server.mjs';
import { startServer } from '../../scripts/serve.mjs';
import { makeSite } from '../../scripts/make-site.mjs';
import { clampDrawerWidth, widthFromPointer, widthFromKey, DRAWER_DEFAULT, DRAWER_MIN } from '../../admin/drawer.js';
import { createAdapter, parseLookJson, lookCssText } from '../../admin/look-store.js';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const scratch = () => mkdtempSync(join(tmpdir(), 'smoother-'));

async function withAdmin(fn) {
  const root = scratch(); writeFileSync(join(root, 'look.css'), 'old');
  const { server, url } = await startAdmin(0, { root });
  try { await fn({ url, root, origin: url.replace(/\/$/, '') }); } finally { server.close(); rmSync(root, { recursive: true, force: true }); }
}
const save = (url, name, body, headers) => fetch(`${url}__save?name=${name}`, { method: 'POST', body, headers });

test('the admin server writes only look.css and look.json', async () => {
  await withAdmin(async ({ url, root, origin }) => {
    let r = await save(url, 'look.css', ':root{--fr-bg:#fff}', { origin });
    assert.equal(r.status, 200); assert.equal(readFileSync(join(root, 'look.css'), 'utf8'), ':root{--fr-bg:#fff}');
    r = await save(url, 'look.json', '{"a":"b"}', { origin });
    assert.equal(r.status, 200); assert.equal(readFileSync(join(root, 'look.json'), 'utf8'), '{"a":"b"}');
    for (const name of ['index.html', '../package.json', 'look.css/../x', 'app.js', 'look.css.saving', '', 'LOOK.CSS']) {
      r = await save(url, encodeURIComponent(name), 'x', { origin });
      assert.equal(r.status, 400, name);
    }
    assert.equal(existsSync(join(root, 'index.html')), false);
    assert.deepEqual(readdirSync(root).sort(), ['look.css', 'look.json']);
  });
});

test('the admin server refuses requests that do not come from its own page', async () => {
  await withAdmin(async ({ url, root, origin }) => {
    for (const o of ['http://evil.example', 'http://localhost:' + new URL(url).port, 'http://127.0.0.1:1', 'null', 'https://127.0.0.1:' + new URL(url).port]) {
      assert.equal((await save(url, 'look.css', 'pwned', { origin: o })).status, 403, o);
    }
    assert.equal((await save(url, 'look.css', 'pwned', {})).status, 403, 'no Origin header');
    const wrongHost = await new Promise((ok, bad) => {
      const u = new URL(url), req = httpRequest({ host: '127.0.0.1', port: u.port, path: '/__save?name=look.css', method: 'POST', headers: { host: 'evil.example', origin: 'http://evil.example' } }, res => { res.resume(); ok(res.statusCode); });
      req.on('error', bad); req.end('pwned');
    });
    assert.equal(wrongHost, 403, 'wrong Host (DNS rebinding)');
    const rebound = await new Promise((ok, bad) => {
      const u = new URL(url), req = httpRequest({ host: '127.0.0.1', port: u.port, path: '/__save?name=look.css', method: 'POST', headers: { host: 'evil.example:' + u.port, origin } }, res => { res.resume(); ok(res.statusCode); });
      req.on('error', bad); req.end('pwned');
    });
    assert.equal(rebound, 403, 'right Origin, wrong Host');
    assert.equal((await fetch(`${url}__save?name=look.css`, { headers: { origin } })).status, 405, 'GET');
    assert.equal(readFileSync(join(root, 'look.css'), 'utf8'), 'old');
  });
});

test('the admin server refuses a broken look.json and an oversized body', async () => {
  await withAdmin(async ({ url, root, origin }) => {
    assert.equal((await save(url, 'look.json', '{nope', { origin })).status, 400);
    assert.equal((await save(url, 'look.css', 'x'.repeat(3 * 1024 * 1024), { origin })).status, 413);
    assert.equal(readFileSync(join(root, 'look.css'), 'utf8'), 'old');
  });
});

test('/admin/ is served by the admin server only, and with the editor policy', async () => {
  await withAdmin(async ({ url, root }) => {
    mkdirSync(join(root, 'admin')); writeFileSync(join(root, 'admin', 'index.html'), '<p>x</p>');
    const r = await fetch(url + 'admin/');
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-security-policy'), /connect-src 'self'/);
    assert.doesNotMatch(r.headers.get('content-security-policy'), /https?:|\*/);
  });
  const { server, url } = await startServer(0);
  try {
    assert.equal((await fetch(url + 'admin/')).status, 404);
    assert.equal((await fetch(url + 'admin/index.html')).status, 404);
    assert.equal((await fetch(url + 'admin/admin.js')).status, 404);
    assert.equal((await fetch(url + '__save?name=look.css', { method: 'POST', body: 'x', headers: { origin: url.replace(/\/$/, '') } })).status, 404, 'the public server has no write endpoint');
  } finally { server.close(); }
});

test('what gets deployed has no admin page, no panel, no server code, and the whole font library', () => {
  const out = join(scratch(), 'site');
  try {
    makeSite(out);
    const all = []; const walk = d => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : all.push(p.slice(out.length + 1).split('\\').join('/')); } }; walk(out);
    assert.ok(all.includes('index.html') && all.includes('look.css') && all.includes('app.js'), 'the public page is there');
    assert.deepEqual(all.filter(f => /^admin(\/|$)/.test(f) || /(^|\/)admin\.(js|css)$/.test(f)), [], 'no admin files');
    assert.deepEqual(all.filter(f => /panel\//.test(f) || /(^|\/)(steps|apply|shell)\.js$/.test(f)), [], 'no panel scripts');
    assert.deepEqual(all.filter(f => /^(look\.json|\.|__save)/.test(f) && f !== '_headers'), [], 'no editor state');
    assert.ok(!all.some(f => /^scripts\/|^test\/|^tools\/|^node_modules\/|^functions\/|^edge\/|^wrangler\.toml$/.test(f)), 'no build, test or function files');
    const fonts = new Set(all.filter(f => f.startsWith('vendor/fournee/fonts/')).map(f => f.split('/')[3]));
    const library = readdirSync(join(repo, 'vendor/fournee/fonts'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
    assert.ok(library.length > 2 && library.every(d => fonts.has(d)), 'every face in the library ships, so a look saved online can use it');
    assert.ok(all.includes('vendor/fournee/fonts/inter/LICENSE.txt'), 'font licence travels with the font');
    for (const f of all.filter(f => /\.html$/.test(f))) assert.doesNotMatch(readFileSync(join(out, f), 'utf8'), /admin|panel\.js|steps\.js/, f);
  } finally { rmSync(dirname(out), { recursive: true, force: true }); }
});

test('the deploy script copies every font folder with its licence, and never admin/', () => {
  const root = scratch(), out = join(scratch(), 'site');
  try {
    for (const [p, t] of [['index.html', '<html></html>'], ['look.css', '@font-face{src:url("vendor/fournee/fonts/lora/lora.woff2")}'], ['vendor/fournee/dist/fontdant-fonts.css', ''],
      ['vendor/fournee/fonts/lora/lora.woff2', 'f'], ['vendor/fournee/fonts/lora/LICENSE.txt', 'OFL'], ['vendor/fournee/fonts/zilla/zilla.woff2', 'f'], ['admin/index.html', 'x']]) {
      mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), t);
    }
    makeSite(out, root);
    assert.ok(existsSync(join(out, 'vendor/fournee/fonts/lora/lora.woff2')) && existsSync(join(out, 'vendor/fournee/fonts/lora/LICENSE.txt')));
    assert.ok(existsSync(join(out, 'vendor/fournee/fonts/zilla/zilla.woff2')) && !existsSync(join(out, 'admin')));
  } finally { rmSync(root, { recursive: true, force: true }); rmSync(dirname(out), { recursive: true, force: true }); }
  assert.throws(() => makeSite(repo), /must not be the repo/);
});

test('drawer width rules: 840 by default, never under 560, a 48px strip of the page stays', () => {
  assert.equal(DRAWER_DEFAULT, 840); assert.equal(DRAWER_MIN, 560);
  assert.equal(clampDrawerWidth(300, 1600), 560);
  assert.equal(clampDrawerWidth(5000, 1600), 1552);
  assert.equal(widthFromPointer(1000, 1600), 600);
  assert.equal(widthFromKey('ArrowLeft', false, 840, 1600), 880);
  assert.equal(widthFromKey('ArrowRight', true, 840, 1600), 680);
  assert.equal(widthFromKey('Home', false, 840, 1600), 560);
  assert.equal(widthFromKey('Enter', false, 600, 1600), 840);
  assert.equal(widthFromKey('x', false, 600, 1600), null);
});

test('look storage: promises, text values only, tolerant of a hand-edited file', async () => {
  const a = createAdapter();
  assert.equal(await a.get('pub'), null);
  await a.set('pub', '{"x":1}');
  assert.equal(await a.get('pub'), '{"x":1}');
  assert.deepEqual(a.bag, { pub: '{"x":1}' });
  assert.deepEqual(parseLookJson('{"a":"b","c":3,"bad key!":"x","__proto__":"y"}'), { a: 'b' });
  assert.deepEqual(parseLookJson('not json'), {}); assert.deepEqual(parseLookJson('[1]'), {});
  assert.match(lookCssText(':root{}'), /^\/\* SPDX[\s\S]*:root\{\}\n$/);
});
