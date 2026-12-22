// SPDX-License-Identifier: Apache-2.0
// Build the folder that gets deployed: the public page and what it needs, and nothing else.
//   Left out on purpose: admin/ (the private look editor), the settings panel (vendor/fournee/panel), tests, tools,
//   scripts, functions/ and edge/ (wrangler deploys those as Pages Functions from the repo folder) and node_modules.
//   The whole font library goes out (about 7 MB, each folder with its licence): a look saved later in the tools admin
//   may use any face in it, and the page must be able to load that face without a new deploy.
// Usage: node scripts/make-site.mjs [output-folder]   (default dist/site; it is emptied first, so give it a folder of its own)
import { cpSync, mkdirSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');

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
  put('vendor/fournee/dist'); put('vendor/fournee/LICENSE'); put('vendor/fournee/NOTICE');

  // the whole font library, each folder with its licence and source note
  put('vendor/fournee/fonts');
  const fontDirs = existsSync(join(out, 'vendor/fournee/fonts'))
    ? readdirSync(join(out, 'vendor/fournee/fonts'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => 'vendor/fournee/fonts/' + d.name) : [];
  return { out, fontDirs: [...fontDirs] };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = makeSite(process.argv[2] || join(repo, 'dist', 'site'));
  console.log(`Site folder ready at ${r.out} (${r.fontDirs.length} font folders)`);
}
