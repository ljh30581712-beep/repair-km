// '가 보기' 화면을 휴대폰 크기로 끝까지 밀면서 찍어 docs/ride.gif를 만든다. README 맨 위에 쓴다. ffmpeg가 있어야 한다.
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { serveDist } from './lib/serve.mjs';

const FPS = 12;
const { base, close } = await serveDist();
const dir = await mkdtemp(join(tmpdir(), 'ride-'));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--no-sandbox', '--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 780, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await page.goto(`${base}way/`, { waitUntil: 'networkidle0' });
await page.evaluate(() => document.fonts.ready);
const to = await page.evaluate(() => document.querySelector('#arrive').getBoundingClientRect().bottom + scrollY - innerHeight + 24);
let n = 0;
const shot = async () => { await page.screenshot({ path: join(dir, `${String(n).padStart(4, '0')}.png`) }); n += 1; };
const run = 7 * FPS;
for (let i = 0; i < FPS * 0.8; i += 1) await shot();
for (let i = 1; i <= run; i += 1) {
  const t = i / run;
  const ease = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
  await page.evaluate((y) => new Promise((r) => { scrollTo(0, y); requestAnimationFrame(() => requestAnimationFrame(r)); }), to * ease);
  await shot();
}
for (let i = 0; i < FPS * 1.8; i += 1) await shot();
await browser.close();
close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%04d.png'), '-vf', 'scale=300:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=48[p];[b][p]paletteuse=dither=none', fileURLToPath(new URL('../docs/ride.gif', import.meta.url))]);
await rm(dir, { recursive: true });
console.log(`${n}장으로 docs/ride.gif를 만들었습니다.`);
