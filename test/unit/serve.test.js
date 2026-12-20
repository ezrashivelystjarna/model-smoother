// SPDX-License-Identifier: Apache-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../../scripts/serve.mjs';

test('local server sends the _headers policy and does not serve node_modules or .git', async () => {
  const { server, url } = await startServer(0);
  try {
    const r = await fetch(url);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-security-policy'), "default-src 'self'; connect-src 'self'");
    assert.equal((await fetch(url + 'node_modules/three/package.json')).status, 404);
    assert.equal((await fetch(url + '.git/config')).status, 404);
    assert.equal((await fetch(url + '..%2f..%2fREADME.md')).status, 404);
    assert.equal((await fetch(url + 'samples/sample-stone.stl')).headers.get('content-type'), 'model/stl');
  } finally { server.close(); }
});
