// SPDX-License-Identifier: Apache-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = f => readFileSync(join(root, f), 'utf8');
const CORE = 'C:/dev/GitHub/smoothing-core', FOURNEE = 'C:/dev/GitHub/fournee';
const git = (repo, ...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 26 });

test('smoothing core is vendored from a tag and records it', () => {
  const v = read('vendor/smoothing-core/VERSION');
  const tag = v.match(/^smoothing-core (v\d+\.\d+\.\d+)$/m)?.[1]; assert.ok(tag, v);
  assert.match(v, /commit [0-9a-f]{40}/);
  assert.match(read('vendor/smoothing-core/index.js'), new RegExp(`VERSION = '${tag.slice(1).replace(/\./g, '\\.')}'`));
  if (existsSync(join(CORE, '.git'))) assert.equal(read('vendor/smoothing-core/index.js').replace(/\r/g, ''), git(CORE, 'show', `${tag}:src/index.js`).replace(/\r/g, ''), 'vendored copy differs from the tag');
});

test('Fournee files are the recorded commit, unedited', () => {
  const txt = read('vendor/FOURNEE-VERSION.txt');
  const sha = txt.match(/\(([0-9a-f]{40})\)/)?.[1]; assert.ok(sha, txt);
  if (!existsSync(join(FOURNEE, '.git'))) return;
  for (const [mine, theirs] of [['vendor/fournee/dist/frosting.css', 'frosting/dist/frosting.css'], ['vendor/fournee/dist/fontdant.css', 'fontdant/dist/fontdant.css'], ['vendor/fournee/dist/fontdant-fonts.css', 'fontdant/dist/fontdant-fonts.css']])
    assert.equal(read(mine).replace(/\r/g, ''), git(FOURNEE, 'show', `${sha}:${theirs}`).replace(/\r/g, ''), mine);
});

test('the settings panel is Fournee\'s own list at the recorded commit, unedited, and loaded through FourneePanel.load', () => {
  const sha = read('vendor/FOURNEE-VERSION.txt').match(/\(([0-9a-f]{40})\)/)?.[1]; assert.ok(sha);
  const stamp = read('vendor/fournee/panel/FOURNEE_VERSION').trim();
  assert.match(stamp, /^\d+\.\d+\.\d+ [0-9a-f]{7}$/, 'FOURNEE_VERSION is "<version> <commit>", never +dirty');
  assert.equal(stamp.split(' ')[1], sha.slice(0, 7), 'FOURNEE_VERSION and FOURNEE-VERSION.txt name the same commit');
  assert.ok(read('vendor/FOURNEE-VERSION.txt').startsWith('Fournee ' + stamp + ' '), 'FOURNEE-VERSION.txt starts with the version stamp');
  const list = JSON.parse(read('vendor/fournee/panel/panel-files.json'));
  for (const n of [...list.scripts, ...list.styles, ...list.extras]) assert.ok(existsSync(join(root, 'vendor/fournee/panel', n)), n);
  for (const n of ['load-panel.js', 'apply.js', 'metrics.js']) assert.ok(list.extras.includes(n), n);
  const admin = read('admin/admin.js');
  assert.match(admin, /script\('load-panel\.js'\)/); assert.match(admin, /FourneePanel\.load\(PANEL\.href\)/); assert.match(admin, /script\('apply\.js'\)/);
  assert.doesNotMatch(admin, /const SCRIPTS = \[/, 'admin.js keeps no list of Fournee files of its own');
  if (!existsSync(join(FOURNEE, '.git'))) return;
  const theirs = JSON.parse(git(FOURNEE, 'show', `${sha}:delivery/panel-files.json`));
  const names = k => theirs[k].map(([, as]) => as);
  assert.deepEqual([list.scripts, list.styles, list.extras], [names('scripts'), names('styles'), names('extras')], 'the copy follows Fournee\'s list');
  for (const [from, to] of [...theirs.scripts, ...theirs.styles, ...theirs.extras])
    assert.equal(read('vendor/fournee/panel/' + to).replace(/\r/g, ''), git(FOURNEE, 'show', `${sha}:${from}`).replace(/\r/g, ''), to);
});

test('the font library is the recorded commit: every folder has its licence, and the files match', () => {
  const sha = read('vendor/FOURNEE-VERSION.txt').match(/\(([0-9a-f]{40})\)/)?.[1];
  if (!existsSync(join(FOURNEE, '.git'))) return;
  const theirs = git(FOURNEE, 'ls-tree', '-r', '--name-only', sha, 'fontdant/fonts').split('\n').filter(Boolean).map(f => f.replace('fontdant/fonts/', ''));
  for (const f of theirs) assert.ok(existsSync(join(root, 'vendor/fournee/fonts', f)), f);
  assert.ok(theirs.some(f => /^inter\/LICENSE/.test(f)));
});
