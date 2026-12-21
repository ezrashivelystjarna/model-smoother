// SPDX-License-Identifier: Apache-2.0
// The private look editor's little server. It listens on 127.0.0.1 only, serves this folder (including /admin/, which the
// public server and the deployed site never have), and has ONE write endpoint: POST /__save?name=look.css (or look.json).
// Nothing else can be written, and a request is refused unless it comes from this server's own page (Origin and Host check).
// No shell is used anywhere. Usage: node scripts/admin-server.mjs [port]   (default 8766; stop it with Ctrl+C or by its process id)
import { writeFileSync, renameSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { startServer } from './serve.mjs';

export const SAVE_PATH = '/__save';
export const ALLOWED = ['look.css', 'look.json'];
export const MAX_BYTES = 2 * 1024 * 1024;
export const ADMIN_PORT = 8766;
// The editor is private and local, so it may use inline styles (the settings panel sets some) and blob:/data: for fonts and
// images it previews. The public site keeps its stricter policy from _headers; this applies only to this server.
export const ADMIN_CSP = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; connect-src 'self'";

export function startAdmin(port = ADMIN_PORT, { root = resolve(fileURLToPath(new URL('..', import.meta.url))) } = {}) {
  let ownPort = 0;
  const reply = (res, code, text) => { res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }); res.end(text); };
  const handler = (req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname !== SAVE_PATH) return false;
    const self = `127.0.0.1:${ownPort}`;
    if (req.method !== 'POST') { reply(res, 405, 'POST only'); return true; }
    if (req.headers.host !== self || req.headers.origin !== `http://${self}`) { reply(res, 403, 'not from this page'); return true; }
    const name = u.searchParams.get('name');
    if (!ALLOWED.includes(name)) { reply(res, 400, 'only look.css and look.json can be saved'); return true; }
    const chunks = []; let size = 0, over = false;
    req.on('data', c => { size += c.length; if (size > MAX_BYTES) over = true; else chunks.push(c); });
    req.on('end', () => {
      if (over) { reply(res, 413, 'too large'); return; }
      const text = Buffer.concat(chunks).toString('utf8');
      if (name === 'look.json') { try { JSON.parse(text); } catch { reply(res, 400, 'look.json must be JSON'); return; } }
      try {
        const tmp = join(root, `${name}.saving`);
        writeFileSync(tmp, text); renameSync(tmp, join(root, name));
        reply(res, 200, 'saved');
      } catch (e) { reply(res, 500, 'could not write the file'); }
    });
    return true;
  };
  return startServer(port, { root, allowAdmin: true, headers: { 'content-security-policy': ADMIN_CSP }, handler })
    .then(r => { ownPort = r.server.address().port; return r; });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { url } = await startAdmin(+process.argv[2] || ADMIN_PORT);
  console.log(`The look editor is running at ${url}admin/  (Ctrl+C to stop)`);
}
