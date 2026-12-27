// 만든 사이트를 휴대폰 크기로 찍어 docs/에 넣는다. README가 이 그림을 쓴다. 주가 그대로면 건너뛴다.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const DOCS = new URL('../docs/', import.meta.url);
const status = JSON.parse(await readFile(new URL('../data/genrank/status.json', import.meta.url), 'utf8'));
const last = await readFile(new URL('week.txt', DOCS), 'utf8').catch(() => '');
if (!status.week || last.trim() === status.week) {
  console.log('새 주가 아니라서 화면을 다시 찍지 않습니다.');
  process.exit(0);
}

const TYPE = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  let f = join(DIST, normalize(decodeURIComponent(req.url.split('?')[0])));
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!f.startsWith(DIST) || !existsSync(f)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': TYPE[extname(f)] ?? 'application/octet-stream' });
  createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await mkdir(DOCS, { recursive: true });
for (const [name, path] of [
  ['phone-home', '/'],
  ['phone-region', '/gangwon/donghae-si/'],
  ['phone-brand', '/brand/roborock/?d=5117010100'],
  ['phone-answers', '/ai-answers/'],
]) {
  await page.goto(base + path, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, DOCS)) });
}
await browser.close();
server.close();
await writeFile(new URL('week.txt', DOCS), `${status.week}\n`);
console.log(`${status.week} 주 화면 4장을 찍었습니다.`);
