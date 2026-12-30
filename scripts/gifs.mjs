// README에 넣는 움직이는 그림 두 장을 만든다. docs/look.gif(벽 너머 보기)와 docs/ride.gif(엄지로 가 보기). ffmpeg가 있어야 한다.
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { serveDist } from './lib/serve.mjs';

const FPS = 12;
const { base, close } = await serveDist();
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--no-sandbox', '--hide-scrollbars'] });
await browser.defaultBrowserContext().overridePermissions(new URL(base).origin, ['accelerometer', 'gyroscope', 'magnetometer']);
const smooth = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

async function film(name, path, height, play) {
  const dir = await mkdtemp(join(tmpdir(), 'gif-'));
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.goto(base + path, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  let n = 0;
  const shot = async (times = 1) => { for (let i = 0; i < times; i += 1) { await page.screenshot({ path: join(dir, `${String(n).padStart(4, '0')}.png`) }); n += 1; } };
  await play(page, shot);
  await page.close();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%04d.png'), '-vf', 'scale=300:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=48[p];[b][p]paletteuse=dither=none', fileURLToPath(new URL(`../docs/${name}.gif`, import.meta.url))]);
  await rm(dir, { recursive: true });
  console.log(`${n}장으로 docs/${name}.gif를 만들었습니다.`);
}

// 북동쪽 삼성에서 왼쪽으로 돌아 서쪽 로보락까지. 나침반 신호를 흉내 내서 돌린다.
await film('look', 'look/', 640, async (page, shot) => {
  const face = (deg) => page.evaluate((d) => new Promise((r) => {
    dispatchEvent(Object.assign(new Event('deviceorientationabsolute'), { alpha: (720 - d) % 360, beta: 90, gamma: 0, absolute: true }));
    requestAnimationFrame(() => requestAnimationFrame(r));
  }), deg);
  const spin = setInterval(() => face(54).catch(() => {}), 60);
  await page.click('#go-turn');
  await page.waitForFunction(() => document.querySelector('#go-turn').textContent.includes('끄기'));
  await new Promise((r) => setTimeout(r, 900));
  clearInterval(spin);
  await page.evaluate(() => { document.querySelector('#look-said').textContent = ''; scrollTo(0, 0); });
  await shot(FPS);
  const steps = 5 * FPS;
  for (let i = 1; i <= steps; i += 1) { const d = 54 - 140 * smooth(i / steps); await face(d); await face(d); await shot(); }
  for (let i = 0; i < 8; i += 1) { await face(-86); await shot(); }
  await shot(FPS * 1.5);
});

// 강릉에서 서울 강동까지 끝까지 민다.
await film('ride', 'way/', 780, async (page, shot) => {
  const to = await page.evaluate(() => document.querySelector('#arrive').getBoundingClientRect().bottom + scrollY - innerHeight + 24);
  await shot(FPS * 0.8);
  const steps = 7 * FPS;
  for (let i = 1; i <= steps; i += 1) {
    await page.evaluate((y) => new Promise((r) => { scrollTo(0, y); requestAnimationFrame(() => requestAnimationFrame(r)); }), to * smooth(i / steps));
    await shot();
  }
  await shot(FPS * 1.8);
});
await browser.close();
close();
