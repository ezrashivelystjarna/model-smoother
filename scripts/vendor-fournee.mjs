// SPDX-License-Identifier: Apache-2.0
// Copy the built Fournee files (colour roles, type roles, two self-hosted fonts) into vendor/ and record the commit.
// Usage: node scripts/vendor-fournee.mjs [path-to-fournee]   (default C:/dev/GitHub/fournee)
import { cpSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = process.argv[2] || 'C:/dev/GitHub/fournee';
const git = (...a) => execFileSync('git', ['-C', src, ...a], { encoding: 'utf8', windowsHide: true }).trim();
const sha = git('rev-parse', 'HEAD');
const dirty = git('status', '--porcelain', '--', 'frosting/dist', 'fontdant/dist', 'fontdant/fonts/inter', 'fontdant/fonts/jetbrains-mono');
if (dirty) throw new Error('Fournee files used here have uncommitted changes; commit them first:\n' + dirty);

const out = join(root, 'vendor', 'fournee');
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'dist'), { recursive: true });
cpSync(join(src, 'frosting/dist/frosting.css'), join(out, 'dist/frosting.css'));
cpSync(join(src, 'fontdant/dist/fontdant.css'), join(out, 'dist/fontdant.css'));
cpSync(join(src, 'fontdant/dist/fontdant-fonts.css'), join(out, 'dist/fontdant-fonts.css'));
for (const f of ['inter', 'jetbrains-mono']) cpSync(join(src, 'fontdant/fonts', f), join(out, 'fonts', f), { recursive: true });
cpSync(join(src, 'LICENSE'), join(out, 'LICENSE'));
writeFileSync(join(root, 'vendor', 'FOURNEE-VERSION.txt'),
  `Fournee copied from commit ${sha.slice(0, 7)} (${sha}) on ${new Date().toISOString().slice(0, 10)}\n` +
  `Source: ${src} (fournee/fournee)\nFiles: frosting/dist/frosting.css, fontdant/dist/fontdant.css, fontdant/dist/fontdant-fonts.css, fontdant/fonts/inter, fontdant/fonts/jetbrains-mono, LICENSE\n` +
  `Fonts: Inter and JetBrains Mono, SIL OFL 1.1, self-hosted (see fonts/*/LICENSE.txt). Do not edit these files; re-run this script.\n`);
console.log('Fournee vendored from', sha.slice(0, 7));
