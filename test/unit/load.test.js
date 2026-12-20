// SPDX-License-Identifier: Apache-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { toMesh } from '../../src/load.js';
import { isWatertight } from '../../vendor/smoothing-core/index.js';

const buf = f => { const b = readFileSync(new URL('../../samples/' + f, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

test('sample brain: loading keeps every triangle and stays watertight (no near-duplicate points collapsed)', () => {
  const { verts, tris } = toMesh(buf('sample-brain.stl'), 'stl');
  assert.equal(tris.length / 3, 361774);
  assert.equal(verts.length / 3, 180771);
  assert.equal(isWatertight(tris), true);
});

test('sample stone: loads watertight', () => {
  const { tris } = toMesh(buf('sample-stone.stl'), 'stl');
  assert.equal(tris.length / 3, 81920);
  assert.equal(isWatertight(tris), true);
});

test('a triangle with a repeated point is dropped, not kept', () => {
  const obj = 'v 0 0 0\nv 1 0 0\nv 0 1 0\nv 0 0 1\nf 1 2 3\nf 1 2 2\nf 1 3 4\n';
  const { tris } = toMesh(new TextEncoder().encode(obj).buffer, 'obj');
  assert.equal(tris.length / 3, 2);
});

test('an OBJ with no faces is refused', () => {
  assert.throws(() => toMesh(new TextEncoder().encode('v 0 0 0\n').buffer, 'obj'));
});
