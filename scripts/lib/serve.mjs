// 만든 사이트(dist)를 잠깐 띄운다. 화면을 찍거나 검사할 때 쓴다.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../../', import.meta.url);
const DIST = fileURLToPath(new URL(process.env.OUT_DIR ? `${process.env.OUT_DIR}/` : 'dist/', ROOT));
const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

export async function serveDist() {
  const server = createServer((req, res) => {
    let f = join(DIST, normalize(decodeURIComponent(req.url.split('?')[0])));
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!f.startsWith(DIST) || !existsSync(f)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': TYPE[extname(f)] ?? 'application/octet-stream' });
    createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

// sitemap.xml에 적힌 쪽 전부
export async function listPages() {
  const xml = await readFile(join(DIST, 'sitemap.xml'), 'utf8');
  const all = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  return all.map((u) => u.slice(all[0].length));
}
