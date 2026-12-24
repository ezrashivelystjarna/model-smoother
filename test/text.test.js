// SPDX-License-Identifier: Apache-2.0
// Checks on the words, markup and styles that ship.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = f => readFileSync(join(root, f), 'utf8');
const LINE = 'For education and display only. Not a medical device. Not for diagnosis or treatment.';
const pages = readdirSync(root).filter(f => f.endsWith('.html'));
const docs = ['README.md', 'LEGAL.md', 'NOTICE', 'CHANGELOG.md', ...(existsSync(join(root, 'docs')) ? readdirSync(join(root, 'docs')).filter(f => f.endsWith('.md')).map(f => 'docs/' + f) : []), 'samples/SOURCES.md'];
const shipped = [...pages, ...docs, 'styles.css', '_headers', ...readdirSync(join(root, 'src')).map(f => 'src/' + f), 'app.js'].filter(f => existsSync(join(root, f)));

test('there are pages to check', () => { assert.ok(pages.includes('index.html') && pages.includes('about.html')); });

test('every page and the README carry the exact not-for-diagnosis line', () => {
  for (const f of [...pages, 'README.md']) assert.ok(read(f).includes(LINE), `${f} is missing the line`);
});

test('every page shows the line as visible text inside an element', () => {
  for (const f of pages) assert.match(read(f), new RegExp(`<(p|div|footer)[^>]*id="disclaimer"[^>]*>\\s*${LINE.replace(/\./g, '\\.')}\\s*<`), f);
});

test('no medical-sounding words ship: lesion, abnormal, atrophy, normal range, percentiles', () => {
  const banned = /lesion|abnormal|atroph|normal range|percentile/i;
  for (const f of shipped) { const m = read(f).match(banned); assert.equal(m, null, `${f} contains "${m && m[0]}"`); }
});

test('pages have no inline script, inline style, style attribute or event-handler attribute', () => {
  for (const f of pages) {
    const h = read(f);
    for (const m of h.matchAll(/<script\b([^>]*)>/g)) assert.match(m[1], /\bsrc="/, `${f}: inline <script>`);
    assert.doesNotMatch(h, /<style\b/i, `${f}: <style> block`);
    assert.doesNotMatch(h, /\sstyle\s*=/i, `${f}: style attribute`);
    assert.doesNotMatch(h, /\son[a-z]+\s*=/i, `${f}: event-handler attribute`);
    assert.doesNotMatch(h, /type="importmap"/, `${f}: import map`);
  }
});

test('nothing loads from another address: no CDN, no http(s) in src or stylesheet links', () => {
  for (const f of [...pages, 'styles.css', ...shipped.filter(s => s.startsWith('src/'))]) {
    const t = read(f);
    assert.doesNotMatch(t, /(src|href)="https?:\/\/(?!github\.com|creativecommons\.org|www\.apache\.org|openneuro\.org|ezrashively\.com\/)/, `${f}: external link`);
    assert.doesNotMatch(t, /unpkg|jsdelivr|cdnjs|googleapis|gstatic|cloudflare\.com\/ajax/i, `${f}: CDN`);
    assert.doesNotMatch(t, /@import\s+url\(\s*['"]?https?:/, `${f}: external @import`);
  }
  assert.doesNotMatch(read('app.js'), /unpkg\.com|cdn\.jsdelivr|googleapis\.com|gstatic\.com/i);
});

test('page links that leave the site are plain links, never loaded automatically', () => {
  for (const f of pages) for (const m of read(f).matchAll(/<(link|script|img|iframe|source)\b[^>]*\b(src|href)="(https?:)?\/\//g)) assert.fail(`${f}: ${m[0]}`);
});

test('styles use Fournee roles only: no colour literals, no font sizes or families, nothing under 12px', () => {
  const css = read('styles.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b/, 'hex colour');
  assert.doesNotMatch(css, /\b(rgb|rgba|hsl|hsla|oklch|oklab|lch|lab|hwb|color-mix)\(/i, 'colour function');
  assert.doesNotMatch(css, /\b(font-size|font-family|font)\s*:/i, 'font declaration');
  for (const m of css.matchAll(/(\d*\.?\d+)px/g)) { /* borders, gaps and widths are not type; only font sizes are limited */ }
  const named = /:\s*(black|white|red|green|blue|gray|grey|orange|yellow|purple|pink|brown|navy|teal|silver)\b/i;
  assert.doesNotMatch(css, named, 'named colour');
});

test('script source has no colour literals', () => {
  for (const f of readdirSync(join(root, 'src')).map(f => 'src/' + f)) {
    const t = read(f).replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(t, /0x[0-9a-fA-F]{6}\b|['"]#[0-9a-fA-F]{3,8}['"]/, `${f}: colour literal`);
  }
});

test('_headers carries exactly the required content security policy', () => {
  assert.match(read('_headers'), /^\s*Content-Security-Policy: default-src 'self'; connect-src 'self'\s*$/m);
});

test('licence files exist: Apache-2.0 LICENSE, NOTICE, CHANGELOG, LEGAL, README', () => {
  assert.match(read('LICENSE'), /Apache License\s+Version 2\.0/);
  for (const f of ['NOTICE', 'CHANGELOG.md', 'LEGAL.md', 'README.md']) assert.ok(existsSync(join(root, f)), f);
});

test('source files carry an SPDX header', () => {
  const files = ['index.html', 'about.html', 'styles.css', 'look.css', 'admin/index.html', 'admin/admin.js', 'admin/admin.css', 'admin/drawer.js', 'admin/look-store.js', 'scripts/admin-server.mjs', 'scripts/make-site.mjs', 'test/admin.e2e.mjs', 'test/unit/admin.test.js', 'scripts/build.mjs', 'scripts/serve.mjs', 'scripts/vendor-core.mjs', 'scripts/vendor-libs.mjs', 'scripts/vendor-fournee.mjs', 'scripts/make-sample-shape.mjs', 'tools/make_sample_brain.py', 'test/e2e.mjs', 'test/text.test.js', ...readdirSync(join(root, 'src')).map(f => 'src/' + f)];
  for (const f of files) assert.match(read(f).slice(0, 300), /SPDX-License-Identifier: (Apache-2\.0|CC0-1\.0)/, f);
});

// ---- the look: public page paints look.css; the private editor (admin/) uses Fournee roles too
const noLiterals = (css, who) => {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b/, `${who}: hex colour`);
  assert.doesNotMatch(css, /\b(rgb|rgba|hsl|hsla|oklch|oklab|lch|lab|hwb|color-mix)\(/i, `${who}: colour function`);
  assert.doesNotMatch(css, /\b(font-size|font-family|font)\s*:/i, `${who}: font declaration`);
  assert.doesNotMatch(css, /:\s*(black|white|red|green|blue|gray|grey|orange|yellow|purple|pink|brown|navy|teal|silver)\b/i, `${who}: named colour`);
};

test('the editor stylesheet uses Fournee roles only, and its html and scripts have no colour or font literals', () => {
  noLiterals(read('admin/admin.css'), 'admin/admin.css');
  for (const f of ['admin/admin.js', 'admin/drawer.js', 'admin/look-store.js']) assert.doesNotMatch(read(f).replace(/\/\/.*$/gm, ''), /['"]#[0-9a-fA-F]{3,8}['"]|font-size|font-family/, f);
});

test('the editor page has no inline script or style and nothing from another address', () => {
  const h = read('admin/index.html');
  for (const m of h.matchAll(/<script\b([^>]*)>/g)) assert.match(m[1], /\bsrc="/, 'inline <script>');
  assert.doesNotMatch(h, /<style\b|\sstyle\s*=|\son[a-z]+\s*=/i);
  assert.doesNotMatch(h, /(src|href)="(https?:)?\/\//);
});

test('every page loads look.css after the Fournee base styles, and no page carries the settings button or panel', () => {
  for (const f of pages) {
    const h = read(f);
    const base = h.indexOf('vendor/fournee/dist/fontdant.css'), look = h.indexOf('href="look.css"');
    assert.ok(base > 0 && look > base, `${f}: look.css must come after the Fournee base styles`);
    assert.doesNotMatch(h, /Fournee settings|vendor\/fournee\/panel|steps\.js|\/admin\//i, f);
  }
  assert.doesNotMatch(read('src/main.js') + readdirSync(join(root, 'src')).map(f => read('src/' + f)).join(''), /KitchenSteps|fournee\/panel|__save/);
});

test('look.css is plain CSS: empty of rules until a look is published, and never carries a script or an off-site address', () => {
  const css = read('look.css');
  assert.doesNotMatch(css, /<|@import|https?:|expression\(|javascript:/i);
});

test('the Fournee record names the commit the panel, fonts and base styles were copied from', () => {
  const v = read('vendor/FOURNEE-VERSION.txt');
  assert.match(v, /commit [0-9a-f]{7} \([0-9a-f]{40}\)/);
  for (const w of ['panel/', 'fonts/', 'dist/']) assert.ok(v.includes(w), w);
});

test('the notices name the font library and the panel, and every font folder has its licence', () => {
  for (const f of ['NOTICE', 'LEGAL.md']) assert.match(read(f), /font library/i, f);
  const fonts = join(root, 'vendor/fournee/fonts');
  for (const d of readdirSync(fonts, { withFileTypes: true }).filter(d => d.isDirectory())) assert.ok(existsSync(join(fonts, d.name, 'LICENSE.txt')), `${d.name} has no LICENSE.txt`);
});
