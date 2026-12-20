// SPDX-License-Identifier: Apache-2.0
// Makes samples/sample-stone.stl: a made-up, watertight, 60 mm lumpy stone with a ledge on it, so the smoother has
// something obvious to round off and shave. Made by this script from nothing (no scan, no third-party mesh); CC0 1.0.
// Usage: node scripts/make-sample-shape.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodeStl } from '../vendor/smoothing-core/index.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const subdiv = 6, R = 30;
const t = (1 + Math.sqrt(5)) / 2;
const norm = v => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
let verts = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
let tris = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
            [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
for (let s = 0; s < subdiv; s++) {
  const cache = new Map(), next = [];
  const mid = (a, b) => {
    const k = a < b ? a * 1e6 + b : b * 1e6 + a;
    if (!cache.has(k)) { cache.set(k, verts.length); verts.push(norm(verts[a].map((x, i) => x + verts[b][i]))); }
    return cache.get(k);
  };
  for (const [a, b, c] of tris) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
  tris = next;
}
// smooth made-up noise from a few fixed waves (deterministic)
const waves = [[3, 1, 2, 1.3, 0.9], [1, 4, 2, 0.4, 0.8], [5, 2, 4, 2.1, 0.5], [2, 6, 1, 4.0, 0.45], [9, 7, 8, 0.7, 0.35], [14, 11, 13, 5.1, 0.22], [21, 17, 19, 2.3, 0.14]];
const noise = ([x, y, z]) => waves.reduce((s, [a, b, c, ph, amp]) => s + amp * Math.sin(a * x + b * y + c * z + ph), 0);
const ledge = ([x, y, z]) => { const d = Math.hypot(x - 0.7, y - 0.5, z - 0.2); const k = Math.max(0, 1 - d / 0.55); return 3.2 * Math.min(1, k * 3) * (k > 0 ? 1 : 0); };
const pos = new Float32Array(verts.length * 3);
verts.forEach((p, i) => {
  const r = R * (1 + 0.05 * noise(p)) + ledge(norm([p[0], p[1], p[2]]));
  pos.set([p[0] * r, p[1] * r * 0.85, p[2] * r * 0.9], 3 * i);
});
const faces = new Uint32Array(tris.flat());
writeFileSync(join(root, 'samples/sample-stone.stl'), Buffer.from(encodeStl(faces, pos)));
console.log('sample-stone.stl', faces.length / 3, 'triangles');
