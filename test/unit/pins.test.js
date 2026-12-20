// SPDX-License-Identifier: Apache-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

test('every dependency is pinned to one exact version', () => {
  for (const [n, v] of Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })) assert.match(v, /^\d+\.\d+\.\d+$/, `${n}@${v}`);
  assert.ok(existsSync(join(root, 'package-lock.json')));
});

test('vendored libraries are the pinned versions', () => {
  const txt = readFileSync(join(root, 'vendor/LIBS-VERSION.txt'), 'utf8');
  assert.ok(txt.includes(`three ${pkg.devDependencies.three} `));
  assert.ok(txt.includes(`three-mesh-bvh ${pkg.devDependencies['three-mesh-bvh']} `));
  assert.equal(pkg.devDependencies.three, '0.170.0'); assert.equal(pkg.devDependencies['three-mesh-bvh'], '0.8.3');
});

test('python helper requirements are pinned with ==', () => {
  for (const l of readFileSync(join(root, 'tools/requirements-sample.txt'), 'utf8').split('\n').filter(Boolean)) assert.match(l, /^[\w.-]+==\d/, l);
});
