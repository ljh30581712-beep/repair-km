// 만든 사이트를 휴대폰 여섯 크기로 전부 열어 보고, 화면이 옆으로 넘치는지, 누르는 곳이 작은지, 글자가 흐린지 잰다.
// npm run check-phone 을 돌리면 결과를 docs/phone-check.md에 적는다.
import { writeFile } from 'node:fs/promises';
import puppeteer from 'puppeteer-core';
import { listPages, serveDist } from './lib/serve.mjs';

const WIDTHS = process.argv.includes('--first') ? [] : [320, 360, 375, 390, 412, 430]; // --first: 첫 화면 자리만 재서 보여 준다
const { base, close } = await serveDist();
const paths = await listPages();
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--no-sandbox', '--hide-scrollbars'] });

function measure() {
  const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('.sr'); };
  const rgb = (s) => s.match(/[\d.]+/g).map(Number);
  const light = ([r, g, b]) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const back = (el) => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length < 4 || c[3] > 0.99) return c; } return [255, 255, 255]; };
  const tap = [...document.querySelectorAll('button, .btn, .acts a, .uses a, .trip, .door, select, input, textarea, summary, .shelf a, .links a, .areas a, .bars a, #all-rows')].filter(seen).map((el) => ({ h: Math.round(el.getBoundingClientRect().height * 10) / 10, what: `${el.tagName} ${el.className || el.id} ${el.textContent.trim().slice(0, 16)}` }));
  let font = 99; let contrast = 99; let dim = '';
  for (const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); walk.nextNode();) {
    const el = walk.currentNode.parentElement;
    if (!walk.currentNode.data.trim() || ['SCRIPT', 'OPTION', 'OPTGROUP', 'SELECT'].includes(el.tagName) || !seen(el)) continue;
    const s = getComputedStyle(el);
    font = Math.min(font, parseFloat(s.fontSize));
    const [a, b] = [light(rgb(s.color)), light(back(el))].sort((x, y) => y - x);
    const c = (a + 0.05) / (b + 0.05);
    if (c < contrast) { contrast = c; dim = walk.currentNode.data.trim().slice(0, 20); }
  }
  tap.sort((x, y) => x.h - y.h);
  return { over: document.documentElement.scrollWidth - innerWidth, tap: tap[0], font, contrast, dim };
}

const rows = [];
for (const width of WIDTHS) {
  const todo = [...paths];
  const all = [];
  await Promise.all(Array.from({ length: 4 }, async () => {
    const page = await browser.newPage();
    await page.setViewport({ width, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    for (let path = todo.shift(); path !== undefined; path = todo.shift()) {
      await page.goto(base + path, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      all.push({ path, ...await page.evaluate(measure) });
    }
    await page.close();
  }));
  const min = (key) => all.reduce((m, x) => (key(x) < key(m) ? x : m));
  const wide = all.filter((x) => x.over > 0);
  const [tap, font, contrast] = [min((x) => x.tap?.h ?? 99), min((x) => x.font), min((x) => x.contrast)];
  rows.push({ width, pages: all.length, wide: wide.length, tap: tap.tap.h, font: font.font, contrast: contrast.contrast });
  console.log(`${width}px  ${all.length}쪽  옆으로 넘침 ${wide.length}${wide.length ? ` (${wide.slice(0, 3).map((x) => `${x.path} +${x.over}`).join(', ')})` : ''}  제일 낮은 단추 ${tap.tap.h}px (${tap.path} ${tap.tap.what})  제일 작은 글자 ${font.font}px (${font.path})  제일 낮은 대비 ${contrast.contrast.toFixed(2)} (${contrast.path} "${contrast.dim}")`);
}

// 처음 온 사람이 첫 화면을 열자마자 어디까지 보이는지. 저장된 것이 없는 새 창으로 연다.
const folds = [];
for (const [width, height] of [[320, 568], [360, 640], [375, 667], [390, 844], [412, 915], [430, 932]]) {
  const room = await browser.createBrowserContext();
  const page = await room.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await page.goto(base, { waitUntil: 'networkidle0' });
  const at = await page.evaluate(() => ['h1', '#product', '#town-input', '#doors', '#sign .row .far', '#sign .row .acts'].map((q) => Math.round(document.querySelector(q).getBoundingClientRect().bottom)));
  folds.push({ width, height, at });
  console.log(`${width}x${height}  첫 화면 ${at.join(', ')}`);
  await room.close();
}
await browser.close();
close();
if (!WIDTHS.length) process.exit(0);

const day = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'long' }).format(new Date());
await writeFile(new URL('../docs/phone-check.md', import.meta.url), `# 휴대폰 크기 검사

${day}에 Chrome의 휴대폰 모드로 만든 화면을 전부 열어서 쟀습니다. \`npm run check-phone\`으로 다시 잴 수 있습니다(\`scripts/check-phone.mjs\`).

| 화면 폭 | 연 쪽 | 옆으로 넘친 쪽 | 제일 낮은 단추·입력 칸·목록 링크 | 제일 작은 글자 | 제일 낮은 글자 대비 |
| --- | --- | --- | --- | --- | --- |
${rows.map((r) => `| ${r.width}px | ${r.pages} | ${r.wide} | ${r.tap}px | ${r.font}px | ${r.contrast.toFixed(1)} : 1 |`).join('\n')}

## 첫 화면을 열자마자 보이는 것

칸에 적은 숫자는 그 부분의 아래 끝이 화면 맨 위에서 몇 px인지입니다. 화면 높이보다 크면 밀어야 보입니다.

| 화면 | 제목 | 제품 고르기 | 동네 칸 | 외쳐 보기, 벽 너머 보기 | 첫 브랜드의 거리 | 전화·길찾기·가 보기 |
| --- | --- | --- | --- | --- | --- | --- |
${folds.map(({ width, height, at }) => `| ${width}×${height} | ${at.map((v) => (v <= height ? `${v}` : `밀어야 보임(${v})`)).join(' | ')} |`).join('\n')}

## 어떻게 쟀나요

- 옆으로 넘침: 화면을 옆으로 밀어야 보이는 부분이 있는 쪽의 수입니다. 표는 표 안에서만 밀립니다.
- 글 속에 섞인 링크는 단추에서 뺐습니다.
- 대비: 글자색과 바탕색의 밝기 차이입니다. WCAG 2.2는 보통 글자에 4.5 : 1 이상을 권합니다.
`);
