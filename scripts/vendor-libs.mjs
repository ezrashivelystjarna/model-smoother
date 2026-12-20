// SPDX-License-Identifier: Apache-2.0
// Copy the pinned browser libraries (three.js, three-mesh-bvh) from node_modules into vendor/ with their licences.
// Versions come from package.json (exact pins); this script refuses a different installed version.
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const nm = n => join(root, 'node_modules', n);
const ver = n => JSON.parse(readFileSync(join(nm(n), 'package.json'), 'utf8')).version;
for (const n of ['three', 'three-mesh-bvh']) if (ver(n) !== pkg.devDependencies[n]) throw new Error(`${n} ${ver(n)} is not the pinned ${pkg.devDependencies[n]}`);

const ADDONS = ['controls/OrbitControls.js', 'controls/TrackballControls.js', 'loaders/OBJLoader.js', 'loaders/PLYLoader.js', 'loaders/STLLoader.js', 'utils/BufferGeometryUtils.js'];
rmSync(join(root, 'vendor/three'), { recursive: true, force: true });
rmSync(join(root, 'vendor/three-mesh-bvh'), { recursive: true, force: true });
mkdirSync(join(root, 'vendor/three/build'), { recursive: true });
cpSync(join(nm('three'), 'build/three.module.js'), join(root, 'vendor/three/build/three.module.js'));
for (const a of ADDONS) { mkdirSync(dirname(join(root, 'vendor/three/examples/jsm', a)), { recursive: true }); cpSync(join(nm('three'), 'examples/jsm', a), join(root, 'vendor/three/examples/jsm', a)); }
cpSync(join(nm('three'), 'LICENSE'), join(root, 'vendor/three/LICENSE'));
mkdirSync(join(root, 'vendor/three-mesh-bvh/build'), { recursive: true });
cpSync(join(nm('three-mesh-bvh'), 'build/index.module.js'), join(root, 'vendor/three-mesh-bvh/build/index.module.js'));
cpSync(join(nm('three-mesh-bvh'), 'LICENSE'), join(root, 'vendor/three-mesh-bvh/LICENSE'));
writeFileSync(join(root, 'vendor/LIBS-VERSION.txt'), `three ${ver('three')} (MIT)\nthree-mesh-bvh ${ver('three-mesh-bvh')} (MIT)\nCopied by scripts/vendor-libs.mjs. Do not edit.\n`);
console.log('libs vendored');
