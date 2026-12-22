// SPDX-License-Identifier: Apache-2.0
// Copy Fournee's built files into vendor/fournee/ and record the version and commit in vendor/FOURNEE-VERSION.txt.
//   dist/    colour roles, type roles and the base font faces (the public page uses these)
//   fonts/   the whole font library, each folder with its licence (the look picker and the published look need them)
//   panel/   the four-step settings panel, copied by Fournee's own delivery/scripts/vendor-panel.mjs from the list
//            Fournee owns (delivery/panel-files.json), with FOURNEE_VERSION and panel-files.json beside the files.
//            The admin page loads it with FourneePanel.load (load-panel.js), so a new Fournee file needs no edit here.
//            ONLY the private admin page loads panel/. It is never part of the deployed site (scripts/make-site.mjs).
// Usage: node scripts/vendor-fournee.mjs [path-to-fournee]   (default $FOURNEE_DIR, else C:/dev/GitHub/fournee)
// Never edit the copies: change Fournee, then run this again.
import { cpSync, mkdirSync, writeFileSync, rmSync, copyFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DIST = [['frosting/dist/frosting.css', 'frosting.css'], ['fontdant/dist/fontdant.css', 'fontdant.css'], ['fontdant/dist/fontdant-fonts.css', 'fontdant-fonts.css']];

if (process.argv[1] && join(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const src = resolve(process.argv[2] || process.env.FOURNEE_DIR || 'C:/dev/GitHub/fournee');
  const git = (...a) => execFileSync('git', ['-C', src, ...a], { encoding: 'utf8', windowsHide: true }).trim();
  const sha = git('rev-parse', 'HEAD');
  const panel = await import(pathToFileURL(join(src, 'delivery/scripts/vendor-panel.mjs')).href);
  const used = [...DIST, ...panel.ALL].map(([p]) => p).concat('delivery/panel-files.json', 'fontdant/fonts', 'LICENSE', 'NOTICE');
  const dirty = git('status', '--porcelain', '--', ...used);
  if (dirty) throw new Error('Fournee files used here have uncommitted changes; commit them first:\n' + dirty);

  const out = join(root, 'vendor', 'fournee');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'dist'), { recursive: true });
  for (const [from, to] of DIST) copyFileSync(join(src, from), join(out, 'dist', to));
  const r = panel.vendor(join(out, 'panel'));
  cpSync(join(src, 'fontdant/fonts'), join(out, 'fonts'), { recursive: true });
  copyFileSync(join(src, 'LICENSE'), join(out, 'LICENSE'));
  copyFileSync(join(src, 'NOTICE'), join(out, 'NOTICE'));
  const stamp = readFileSync(join(out, 'panel', 'FOURNEE_VERSION'), 'utf8').trim();
  const m = panel.MANIFEST;
  writeFileSync(join(root, 'vendor', 'FOURNEE-VERSION.txt'),
    `Fournee ${stamp} · copied from commit ${sha.slice(0, 7)} (${sha}) on ${new Date().toISOString().slice(0, 10)}\n` +
    `Source: ${src.replace(/\\/g, '/')} (fournee/fournee)\n` +
    `Files: dist/ (frosting.css, fontdant.css, fontdant-fonts.css), fonts/ (the whole font library, each folder with its licence), panel/ (${m.scripts.length} scripts in load order, ${m.styles.length} stylesheets, ${m.extras.length} extras, from Fournee's delivery/panel-files.json), LICENSE and NOTICE (Apache-2.0)\n` +
    `Fonts: SIL Open Font Licence 1.1 and similar open licences, one LICENSE.txt per folder under fonts/ (see NOTICE). Do not edit these files; re-run this script.\n` +
    `Deploy: dist/ and the whole fonts/ library go to the public site (a look saved in the tools admin may use any face); panel/ stays in the repo (scripts/make-site.mjs).\n`);
  console.log(`Fournee ${stamp} vendored (${r.files} panel files)`);
}
