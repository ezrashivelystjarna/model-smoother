// SPDX-License-Identifier: Apache-2.0
// Build the folder that gets deployed: the public page and what it needs, and nothing else.
//   Left out on purpose: admin/ (the private look editor), the settings panel (vendor/fournee/panel), the font library
//   except the faces the page and the published look (look.css) actually use, tests, tools, scripts and node_modules.
// Usage: node scripts/make-site.mjs [output-folder]   (default dist/site; it is emptied first, so give it a folder of its own)
import { cpSync, mkdirSync, rmSync, readFileSync, existsSync, readdirSync, statSync, copyFileSync } from 'node:fs';
import { join, dirname, resolve, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
// stylesheets whose url(...) font files are followed
const STYLESHEETS = ['vendor/fournee/dist/fontdant-fonts.css', 'look.css'];

export function makeSite(out, root = repo) {
  out = resolve(out);
  if (out === root || root.startsWith(out + sep)) throw new Error('the output folder must not be the repo or a folder above it');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const put = (rel, filter) => { const from = join(root, rel); if (existsSync(from)) { mkdirSync(dirname(join(out, rel)), { recursive: true }); cpSync(from, join(out, rel), { recursive: true, filter }); } };

  for (const f of readdirSync(root)) if (/\.html$/.test(f)) put(f);        // index.html, about.html (admin/ is a folder, not a root page)
  for (const f of ['app.js', 'app.js.LEGAL.txt', 'styles.css', 'look.css', '_headers', 'LICENSE', 'NOTICE', 'LEGAL.md']) put(f);
  put('samples');
  for (const f of ['FOURNEE-VERSION.txt', 'LIBS-VERSION.txt']) put('vendor/' + f);
  for (const lib of ['smoothing-core', 'three', 'three-mesh-bvh']) put('vendor/' + lib, p => !/node_modules/.test(p));
  put('vendor/fournee/dist'); put('vendor/fournee/LICENSE');

  // only the font files that the shipped stylesheets name, plus each folder's licence and source note
  const fontDirs = new Set();
  for (const css of STYLESHEETS) {
    const file = join(root, css); if (!existsSync(file)) continue;
    for (const m of readFileSync(file, 'utf8').matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
      if (/^(https?:|data:|blob:|\/\/)/.test(m[1])) continue;
      const rel = relative(root, resolve(dirname(file), m[1].split(/[?#]/)[0])).split(sep).join('/');
      if (!rel.startsWith('vendor/fournee/fonts/') || !existsSync(join(root, rel))) continue;
      put(rel); fontDirs.add(dirname(rel));
    }
  }
  for (const d of fontDirs) for (const f of readdirSync(join(root, d))) if (/^(LICENSE|source\.json)/i.test(f)) copyFileSync(join(root, d, f), join(out, d, f));
  return { out, fontDirs: [...fontDirs] };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = makeSite(process.argv[2] || join(repo, 'dist', 'site'));
  console.log(`Site folder ready at ${r.out} (font folders: ${r.fontDirs.map(d => d.split('/').pop()).join(', ')})`);
}
