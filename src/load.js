// SPDX-License-Identifier: Apache-2.0
// Turn the bytes of an STL, OBJ or PLY file into one welded triangle mesh (points shared between triangles).
import * as THREE from 'three';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { PLYLoader } from 'three/addons/loaders/PLYLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// Points are welded only when they are the same to within a millionth of a unit. A coarser weld (1e-4) quietly
// collapsed a few real, very close pairs in the sample brain and broke it into a non-watertight mesh on export.
const WELD = 1e-6;

export function toMesh(buf, ext) {
  let g;
  if (ext === 'stl') g = new STLLoader().parse(buf);
  else if (ext === 'ply') g = new PLYLoader().parse(buf);
  else {
    const parts = [];
    new OBJLoader().parse(new TextDecoder().decode(buf)).traverse(o => { if (o.isMesh) parts.push(o.geometry); });
    if (!parts.length) throw new Error('no mesh');
    g = parts.length === 1 ? parts[0] : joinGeos(parts);
  }
  for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
  if (g.index) g = g.toNonIndexed();
  g = mergeVertices(g, WELD);
  const all = g.index.array, keep = [];
  for (let t = 0; t < all.length; t += 3) {            // drop triangles that lost a corner to the weld
    const a = all[t], b = all[t + 1], c = all[t + 2];
    if (a !== b && b !== c && a !== c) keep.push(a, b, c);
  }
  if (!keep.length) throw new Error('no triangles');
  return { verts: new Float32Array(g.attributes.position.array), tris: new Uint32Array(keep) };
}

function joinGeos(list) {
  const arrs = list.map(x => (x.index ? x.toNonIndexed() : x).attributes.position.array);
  const out = new Float32Array(arrs.reduce((n, a) => n + a.length, 0));
  let o = 0; for (const a of arrs) { out.set(a, o); o += a.length; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(out, 3)); return g;
}
