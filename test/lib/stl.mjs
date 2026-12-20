// SPDX-License-Identifier: Apache-2.0
// Read a binary STL in Node, weld identical points, and measure it (watertight, bounding box, volume).
import { readFileSync } from 'node:fs';
import { createMesh, isWatertight, volumeArea } from '../../vendor/smoothing-core/index.js';

export function parseStl(buf) {
  const b = Buffer.from(buf), n = b.readUInt32LE(80);
  if (b.length !== 84 + n * 50) throw new Error(`not a binary STL: ${b.length} bytes for ${n} triangles`);
  const key = new Map(), verts = [], faces = new Uint32Array(n * 3);
  let o = 84;
  for (let t = 0; t < n; t++) {
    o += 12;
    for (let k = 0; k < 3; k++) {
      const x = b.readFloatLE(o), y = b.readFloatLE(o + 4), z = b.readFloatLE(o + 8); o += 12;
      const id = `${x},${y},${z}`;
      let i = key.get(id);
      if (i === undefined) { i = verts.length / 3; key.set(id, i); verts.push(x, y, z); }
      faces[3 * t + k] = i;
    }
    o += 2;
  }
  return { header: b.subarray(0, 80), verts: new Float32Array(verts), faces };
}

export function measure(model) {
  const { verts, faces } = model;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < verts.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], verts[i + k]); max[k] = Math.max(max[k], verts[i + k]); }
  const { v } = volumeArea(createMesh(verts, faces), verts);
  return { watertight: isWatertight(faces), min, max, volume: Math.abs(v), triangles: faces.length / 3 };
}

export const measureFile = path => measure(parseStl(readFileSync(path)));
export const maxBoxDelta = (a, b) => Math.max(...[0, 1, 2].flatMap(k => [Math.abs(a.min[k] - b.min[k]), Math.abs(a.max[k] - b.max[k])]));

// How many points of `b` are not exactly a point of `a` (proves the export was really edited).
export function changedPoints(a, b) {
  const set = new Set(); for (let i = 0; i < a.verts.length; i += 3) set.add(`${a.verts[i]},${a.verts[i + 1]},${a.verts[i + 2]}`);
  let n = 0; for (let i = 0; i < b.verts.length; i += 3) if (!set.has(`${b.verts[i]},${b.verts[i + 1]},${b.verts[i + 2]}`)) n++;
  return n;
}
