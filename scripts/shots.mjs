// 만든 사이트를 휴대폰 크기로 찍고, 쪽마다 붙인 제목과 설명을 모아 docs/에 넣는다. README가 이 그림을 쓴다. 주가 그대로면 건너뛴다.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { listPages, serveDist } from './lib/serve.mjs';

const ROOT = new URL('../', import.meta.url);
const DOCS = new URL('docs/', ROOT);
const { week } = JSON.parse(await readFile(new URL('data/genrank/status.json', ROOT), 'utf8'));
const last = await readFile(new URL('week.txt', DOCS), 'utf8').catch(() => '');
if (!week || (last.trim() === week && !process.argv.includes('--again'))) {
  console.log('새 주가 아니라서 화면을 다시 찍지 않습니다.');
  process.exit(0);
}
await mkdir(DOCS, { recursive: true });
const { base, close } = await serveDist();

/* 화면 찍기 */
const HONGSEONG = '4480025000'; // 충남 홍성군 홍성읍
const to = (sel, more = 0) => (page) => page.evaluate((q, m) => scrollTo(0, document.querySelector(q).getBoundingClientRect().top + scrollY + m), sel, more);
const SHOTS = [
  // 첫 화면: 소리가 한 번 저절로 날아가는 것이 끝난 뒤
  ['home', '', (page) => page.waitForFunction(() => /들었습니다/.test(document.querySelector('#pass').textContent) && document.querySelector('.horn.on'), { timeout: 9000 }).then(() => new Promise((r) => setTimeout(r, 5600)))],
  // 바로 아래 표지판. 첫 줄의 '샀어요'를 누른 모습
  ['sign', '', async (page) => { await page.evaluate(() => document.querySelector('[data-buy]').click()); await to('#sign', -12)(page); }],
  ['look', 'look/'],
  // 외친 소리가 서울 강동에 닿기 직전까지 빨리 보낸다.
  ['shout', 'shout/', async (page) => {
    await page.click('#go-quiet');
    await new Promise((r) => setTimeout(r, 1200));
    await page.click('#go-fast');
    await page.waitForFunction(() => /^[6-9]분/.test(document.querySelector('#sec').textContent));
    await page.click('#go-fast');
    await new Promise((r) => setTimeout(r, 1200));
  }],
  ['paste', 'paste/', to('#noted-title', -16)],
  // 제품을 하나 적어 두고 첫 화면을 다시 연다.
  ['mine', `robot-vacuum/?d=${HONGSEONG}`, async (page) => {
    await page.waitForFunction(() => localStorage.getItem('town'));
    await page.evaluate((on) => localStorage.setItem('things', JSON.stringify([{ id: 't1', p: 'robot-vacuum', b: 'roborock', on, months: 12 }])), `${week.slice(0, 7)}-01`);
    await page.goto(base, { waitUntil: 'networkidle0' });
    await page.waitForSelector('#mine li');
  }],
  ['wide-home', '', () => new Promise((r) => setTimeout(r, 5600))],
  ['product', 'laptop/'],
  ['region', 'gangwon/donghae-si/'],
  ['brand', `brand/cuckoo/?d=${HONGSEONG}`],
];
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const [name, path, before] of SHOTS) {
  const room = await browser.createBrowserContext(); // 찍을 때마다 저장된 것이 없는 새 창
  const page = await room.newPage();
  await page.setViewport(name.startsWith('wide') ? { width: 1280, height: 800, deviceScaleFactor: 1 } : { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(base + path, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  await before?.(page);
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: fileURLToPath(new URL(`${name.startsWith('wide') ? '' : 'phone-'}${name}.png`, DOCS)) });
  await room.close();
}
await browser.close();
close();

/* 쪽마다 붙인 제목, 설명, 공유 그림 */
const paths = await listPages();
const get = async (path) => {
  const html = await readFile(new URL(`dist/${path}index.html`, ROOT), 'utf8');
  const pick = (re) => (html.match(re)?.[1] ?? '').replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('|', '/');
  return { path, url: pick(/rel="canonical" href="([^"]+)"/), title: pick(/<title>([^<]+)/), desc: pick(/name="description" content="([^"]+)"/), image: pick(/og:image" content="([^"]+)"/) };
};
const list = await Promise.all(paths.map(get));
const region = (p) => p.split('/').length === 3 && !p.startsWith('brand/');
const kinds = [
  ['안내와 기능 화면', list.filter((x) => ['', 'shout/', 'look/', 'way/', 'paste/', 'mine/', 'ai-answers/', 'far/', 'about/'].includes(x.path)), 99],
  ['제품 화면', list.filter((x) => /^[a-z-]+\/$/.test(x.path) && !['shout/', 'look/', 'way/', 'paste/', 'mine/', 'ai-answers/', 'far/', 'about/'].includes(x.path)), 99],
  ['브랜드 화면', list.filter((x) => x.path.startsWith('brand/')), 20],
  ['지역 화면', list.filter((x) => region(x.path)), 20],
];
const day = (d) => `${d.slice(0, 4)}년 ${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`;
await writeFile(new URL('pages.md', DOCS), `# 쪽마다 붙인 제목, 설명, 공유 그림

${day(week)} 주 자료로 만든 ${list.length}쪽입니다. 새 주 자료가 나오면 이 문서도 다시 만듭니다(\`scripts/shots.mjs\`). 제목과 설명이 한 쪽이라도 겹치거나 공유 그림이 없으면 시험(\`test/site.test.mjs\`)이 실패해서 배포되지 않습니다.
${kinds.map(([name, all, max]) => `
## ${name} ${all.length}쪽${all.length > max ? ` 가운데 ${max}쪽` : ''}

| 주소 | 제목 | 설명 | 공유 그림 |
| --- | --- | --- | --- |
${all.slice(0, max).map((x) => `| [/${x.path}](${x.url}) | ${x.title} | ${x.desc} | [${x.image.split('/og/')[1]}](${x.image}) |`).join('\n')}
`).join('')}`);
await writeFile(new URL('week.txt', DOCS), `${week}\n`);
console.log(`${week} 주 화면 ${SHOTS.length}장을 찍고 쪽 ${list.length}개를 적었습니다.`);
