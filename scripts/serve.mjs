// SPDX-License-Identifier: Apache-2.0
// Tiny static server for local use and tests. Applies the headers from _headers (Cloudflare Pages format) so the
// local page runs under the same security policy as the deployed one. Serves this folder only, on 127.0.0.1.
// Usage: node scripts/serve.mjs [port]      (prints the address; stop it with Ctrl+C or by its process id)
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, createReadStream } from 'node:fs';
import { join, dirname, extname, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2', '.stl': 'model/stl', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml' };

// _headers: a path pattern line, then indented "Name: value" lines. Only "/*" is used here.
function parseHeaders(text) {
  const rules = []; let cur = null;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (/^\S/.test(line)) { cur = { pattern: line.trim(), headers: [] }; rules.push(cur); }
    else if (cur) { const i = line.indexOf(':'); cur.headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]); }
  }
  return rules;
}

export function startServer(port = 0) {
  const rules = parseHeaders(readFileSync(join(root, '_headers'), 'utf8'));
  const server = createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = normalize(join(root, p));
    const hidden = /(^|[\\/])(node_modules|\.git|tmp)([\\/]|$)/.test(file.slice(root.length));
    if (!file.startsWith(root + sep) || hidden || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
    const h = { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' };
    for (const r of rules) if (r.pattern === '/*') for (const [k, v] of r.headers) h[k] = v;
    res.writeHead(200, h); createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(port, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}/` })));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { url } = await startServer(+process.argv[2] || 8765);
  console.log(`Model Smoother is running at ${url}  (Ctrl+C to stop)`);
}
