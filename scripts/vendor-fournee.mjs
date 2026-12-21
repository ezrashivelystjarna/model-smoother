// SPDX-License-Identifier: Apache-2.0
// Copy Fournee's built files into vendor/fournee/ and record the commit in vendor/FOURNEE-VERSION.txt.
//   dist/    colour roles, type roles and the base font faces (the public page uses these)
//   fonts/   the whole font library, each folder with its licence (the look picker and the published look need them)
//   panel/   the four-step settings panel: scripts in load order, four stylesheets, the font reader and apply.js.
//            ONLY the private admin page loads panel/. It is never part of the deployed site (scripts/make-site.mjs).
// Usage: node scripts/vendor-fournee.mjs [path-to-fournee]   (default C:/dev/GitHub/fournee)
// Never edit the copies: change Fournee, then run this again.
import { cpSync, mkdirSync, writeFileSync, rmSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** [path in Fournee, name in vendor/fournee/panel]. Script order matters: it is the order the admin page loads them. */
export const PANEL_SCRIPTS = [
  ['frosting/dist/tokens.js', 'tokens.js'],
  ['frosting/src/readability.js', 'readability.js'],
  ['frosting/src/gallery.js', 'gallery.js'],
  ['frosting/src/fills.js', 'fills.js'],
  ['frosting/dist/store.js', 'store.js'],
  ['frosting/src/panel.js', 'panel.js'],
  ['fontdant/dist/type-tokens.js', 'type-tokens.js'],
  ['fontdant/dist/library.js', 'library.js'],
  ['fontdant/src/fontface.js', 'fontface.js'],
  ['fontdant/src/typecheck.js', 'typecheck.js'],
  ['fontdant/src/licence.js', 'licence.js'],
  ['fontdant/src/gallery.js', 'fd-gallery.js'],
  ['fontdant/src/emit.js', 'emit.js'],
  ['kitchen/src/recipe.js', 'recipe.js'],
  ['fontdant/src/panel.js', 'fd-panel.js'],
  ['kitchen/src/sprinkles.js', 'sprinkles.js'],
  ['kitchen/src/standards.js', 'standards.js'],
  ['kitchen/src/pass.js', 'pass.js'],
  ['kitchen/src/passview.js', 'passview.js'],
  ['kitchen/src/shell.js', 'shell.js'],
  ['kitchen/src/steps.js', 'steps.js'],
  ['delivery/src/apply.js', 'apply.js'],
];
export const PANEL_STYLES = [
  ['frosting/src/panel.css', 'panel.css'],
  ['fontdant/src/panel.css', 'fd-panel.css'],
  ['kitchen/src/shell.css', 'shell.css'],
  ['kitchen/src/passview.css', 'passview.css'],
];
/** Loaded on demand by the type step (its metricsUrl). */
export const PANEL_EXTRAS = [['fontdant/dist/metrics.js', 'metrics.js']];
const DIST = [['frosting/dist/frosting.css', 'frosting.css'], ['fontdant/dist/fontdant.css', 'fontdant.css'], ['fontdant/dist/fontdant-fonts.css', 'fontdant-fonts.css']];

if (process.argv[1] && join(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const src = process.argv[2] || 'C:/dev/GitHub/fournee';
  const git = (...a) => execFileSync('git', ['-C', src, ...a], { encoding: 'utf8', windowsHide: true }).trim();
  const sha = git('rev-parse', 'HEAD');
  const used = [...DIST, ...PANEL_SCRIPTS, ...PANEL_STYLES, ...PANEL_EXTRAS].map(([p]) => p).concat('fontdant/fonts', 'LICENSE');
  const dirty = git('status', '--porcelain', '--', ...used);
  if (dirty) throw new Error('Fournee files used here have uncommitted changes; commit them first:\n' + dirty);

  const out = join(root, 'vendor', 'fournee');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'dist'), { recursive: true });
  mkdirSync(join(out, 'panel'), { recursive: true });
  for (const [from, to] of DIST) copyFileSync(join(src, from), join(out, 'dist', to));
  for (const [from, to] of [...PANEL_SCRIPTS, ...PANEL_STYLES, ...PANEL_EXTRAS]) copyFileSync(join(src, from), join(out, 'panel', to));
  cpSync(join(src, 'fontdant/fonts'), join(out, 'fonts'), { recursive: true });
  copyFileSync(join(src, 'LICENSE'), join(out, 'LICENSE'));
  writeFileSync(join(root, 'vendor', 'FOURNEE-VERSION.txt'),
    `Fournee copied from commit ${sha.slice(0, 7)} (${sha}) on ${new Date().toISOString().slice(0, 10)}\n` +
    `Source: ${src} (fournee/fournee)\n` +
    `Files: dist/ (frosting.css, fontdant.css, fontdant-fonts.css), fonts/ (the whole font library, each folder with its licence), panel/ (${PANEL_SCRIPTS.length} scripts in load order, ${PANEL_STYLES.length} stylesheets, metrics.js), LICENSE\n` +
    `Fonts: SIL Open Font Licence 1.1 and similar open licences, one LICENSE.txt per folder under fonts/ (see NOTICE). Do not edit these files; re-run this script.\n` +
    `Deploy: dist/ and the whole fonts/ library go to the public site (a look saved in the tools admin may use any face); panel/ stays in the repo (scripts/make-site.mjs).\n`);
  console.log('Fournee vendored from', sha.slice(0, 7));
}
