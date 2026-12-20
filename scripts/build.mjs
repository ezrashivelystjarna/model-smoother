// SPDX-License-Identifier: Apache-2.0
// Bundle src/main.js and the vendored libraries into one same-origin app.js (the page may not use inline scripts or
// an import map under its security policy, so the three.js imports are resolved here, from vendor/, not from a CDN).
import { build } from 'esbuild';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
await build({
  entryPoints: [join(root, 'src/main.js')],
  bundle: true, format: 'esm', minify: true, legalComments: 'linked', target: 'es2022',
  outfile: join(root, 'app.js'),
  alias: {
    'three/addons': join(root, 'vendor/three/examples/jsm'),
    three: join(root, 'vendor/three/build/three.module.js'),
    'three-mesh-bvh': join(root, 'vendor/three-mesh-bvh/build/index.module.js'),
  },
  logLevel: 'info',
});
