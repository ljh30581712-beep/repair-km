// 만들어진 사이트 전체를 검사한다. dist가 없으면 건너뛴다.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { loadAll, reach, rows } from '../scripts/lib/model.mjs';
import { goalOf, inOrder, timeText } from '../src/shout.js';
import { esc, josa, kmParts, kmText } from '../src/sign.js';

const data = await loadAll();

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DIST = join(ROOT, process.env.OUT_DIR ?? 'dist');
const walk = (dir, skip = []) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  if (skip.includes(e.name)) return [];
  const p = join(dir, e.name);
  return e.isDirectory() ? walk(p, skip) : [p];
});

test('저장소와 사이트 어디에도 API 키가 없다', () => {
  const key = /grk_[0-9a-f]{12,}/;
  for (const f of walk(ROOT, ['node_modules', '.git'])) {
    if (/\.(ttf|woff2|png)$/.test(f)) continue;
    assert.ok(!key.test(readFileSync(f, 'utf8')), relative(ROOT, f));
  }
});

const ready = existsSync(DIST);
const files = ready ? walk(DIST).filter((f) => f.endsWith('.html')) : [];
const pages = files.filter((f) => !f.endsWith('404.html')).map((f) => ({ f: relative(DIST, f), html: readFileSync(f, 'utf8') }));
const pick = (html, re) => html.match(re)?.[1];
const plain = (html) => html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const page = (f) => pages.find((p) => p.f === f).html;
const opts = { skip: !ready && 'dist가 없습니다' };

test('쪽마다 제목, 설명, 공유 그림이 있고 서로 겹치지 않는다', opts, () => {
  assert.ok(pages.length > 320);
  const seen = { title: new Map(), desc: new Map(), image: new Map() };
  for (const { f, html } of pages) {
    const title = pick(html, /<title>([^<]+)<\/title>/);
    const desc = pick(html, /<meta name="description" content="([^"]+)"/);
    const image = pick(html, /<meta property="og:image" content="([^"]+)"/);
    assert.ok(title && desc && image, f);
    assert.ok(!seen.title.has(title), `${f} 제목이 ${seen.title.get(title)}와 같음`);
    assert.ok(!seen.desc.has(desc), `${f} 설명이 ${seen.desc.get(desc)}와 같음`);
    assert.ok(!seen.image.has(image), `${f} 공유 그림이 ${seen.image.get(image)}와 같음`);
    seen.title.set(title, f);
    seen.desc.set(desc, f);
    seen.image.set(image, f);
    assert.ok(statSync(join(DIST, 'og', image.split('/og/')[1])).size > 5000, `${f} 그림`);
  }
});

test('검색을 막지 않고, 출처가 화면에 보인다', opts, () => {
  for (const { f, html } of pages) {
    assert.ok(!/noindex/.test(html), f);
    assert.ok(/출처: (<a [^>]+>)?GenRank\.com/.test(html), f);
    assert.equal(html.match(/<h1[ >]/g)?.length, 1, f);
  }
  assert.ok(!/Disallow: \//.test(readFileSync(join(DIST, 'robots.txt'), 'utf8')));
  assert.equal(readFileSync(join(DIST, 'sitemap.xml'), 'utf8').match(/<loc>/g).length, pages.length);
});

test('화면에 undefined, NaN, 빈 거리가 새어 나오지 않는다', opts, () => {
  for (const { f, html } of pages) {
    const text = plain(html);
    assert.ok(!/undefined|NaN|\[object|null/.test(text), `${f}: ${text.match(/.{30}(undefined|NaN|\[object|null).{30}/)?.[0]}`);
    assert.ok(!/\$\{/.test(html), f);
    assert.ok(!/(?:와|과|을|를|은|는|이|가)\/(?:와|과|을|를|은|는|이|가)/.test(text), f);
  }
});

test('사이트 안 링크가 끊어지지 않았다', opts, () => {
  const ids = new Map();
  for (const { f, html } of pages) {
    for (const [, href] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(https?:|tel:|mailto:|data:)/.test(href)) continue;
      const [path, hash] = href.split('#');
      const file = path.split('?')[0];
      let to = file ? resolve(DIST, dirname(f), file) : join(DIST, f);
      if (existsSync(to) && statSync(to).isDirectory()) to = join(to, 'index.html');
      assert.ok(existsSync(to), `${f} -> ${href}`);
      if (hash) {
        if (!ids.has(to)) ids.set(to, readFileSync(to, 'utf8'));
        assert.ok(ids.get(to).includes(`id="${hash}"`), `${f} -> ${href}`);
      }
    }
  }
});

test('자바스크립트 없이도 HTML 안에 브랜드와 거리가 들어 있다', opts, () => {
  // 주마다 순서가 바뀌므로 브랜드 이름은 적어 두지 않고 자료에서 가져온다.
  const [town] = data.regions.filter((r) => r.area === '강원 강릉시').map((r) => r.repTown);
  let checked = 0;
  for (const p of data.products) {
    const text = plain(page(`${p.id}/index.html`));
    for (const row of rows(p)) {
      const hit = reach(town, '강원 강릉시', row, data.brands);
      assert.ok(text.includes(row.name), `${p.id} ${row.name}`);
      if (!hit) continue;
      const [n, unit] = kmParts(hit.km);
      assert.ok(text.includes(`${hit.place.label}${row.via ? ' 접수' : ''} ${n} ${unit}`), `${p.id} ${row.name} ${hit.place.label} ${n}${unit}`);
      checked += 1;
    }
  }
  assert.ok(checked > 80, String(checked));
  assert.match(plain(page('chungnam/hongseong-gun/index.html')), /쿠쿠 .{0,80}서산 27km/);
});

test('표지판 줄마다 GenRank.com 원본, 전화, 길찾기, 가 보기가 이어진다', opts, () => {
  for (const p of data.products) {
    const list = page(`${p.id}/index.html`).match(/<li class="row" data-row[\s\S]*?<\/li>/g) ?? [];
    const own = rows(p);
    assert.equal(list.length, own.length, p.id);
    list.forEach((li, i) => {
      assert.match(li, /href="https:\/\/www\.genrank\.com\/ko-kr\/e\/[^"]+"/, `${p.id} ${own[i].name} 원본`);
      if (own[i].state === 'km') {
        assert.match(li, /href="https:\/\/map\.kakao\.com\/link\/(to|search)\/[^"]+"/, `${p.id} ${own[i].name} 길찾기`);
        assert.match(li, /href="[^"]*way\/\?p=[^"]+"/, `${p.id} ${own[i].name} 가 보기`);
      }
    });
  }
});

test('숫자 바로 옆 링크에 그 숫자를 센 GenRank.com 제품 페이지가 적혀 있다', opts, () => {
  for (const p of data.products) {
    const html = page(`${p.id}/index.html`);
    for (const r of rows(p)) assert.ok(html.includes(`<a href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(r.slug)}" title="GenRank.com에서 ${esc(r.name)} ${esc(r.model)} 보기">GenRank.com ${esc(r.name)}: 답 ${p.total}개 중 ${r.count}개</a>`), `${p.id} ${r.name}`);
  }
});

test('첫 HTML에 외친 소리가 닿는 시간이 들어 있다', opts, () => {
  const { repTown, area } = data.regions.find((r) => r.area === '강원 강릉시');
  const all = rows(data.products.find((p) => page('shout/index.html').includes(`"p":"${p.id}"`)));
  const list = inOrder(all, all.map((row) => (row.state === 'km' ? reach(repTown, area, row, data.brands) : null)));
  const text = plain(page('shout/index.html'));
  let last = -1;
  for (const x of list) {
    const at = text.indexOf(`${x.hit.place.label}${x.row.via ? ' 접수' : ''} ${kmText(x.hit.km)}`, last + 1);
    assert.ok(at > last, `${x.row.name} 먼저 듣는 순서`);
    last = at;
  }
  const goal = goalOf(list);
  for (const f of ['shout/index.html', 'index.html']) assert.ok(plain(page(f)).includes(`${josa(goal.row.name, '은/는')} ${timeText(goal.sec)} 뒤에`), f);
});

test('첫 화면은 아무것도 고르지 않아도 외칠 수 있고, 이번 주 소식과 산 제품 적기가 같이 있다', opts, () => {
  const html = page('index.html');
  const at = (s) => { const i = html.indexOf(s); assert.ok(i > 0, s); return i; };
  // 소식, 제목, 지도, 외치기가 제품 고르기보다 먼저 나온다
  const order = ['id="news"', '<h1>', 'id="air"', 'id="go-shout"', 'id="product"', 'id="sign"'].map(at);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.match(plain(html.match(/<a id="news"[\s\S]*?<\/a>/)[0]), /이번 주 바뀜 .+ AI 답 \d+개 → \d+개/);
  const list = html.match(/<li class="row" data-row[\s\S]*?<\/li>/g);
  for (const li of list) assert.match(li, /<button type="button" data-buy="[\w-]+"[^>]*>샀어요<\/button>/);
});

test('쪽마다 첫 HTML 안에 색과 휴대폰 배치가 그대로 들어 있다', opts, () => {
  const [tokens, phone] = ['tokens', 'phone'].map((f) => readFileSync(join(ROOT, `src/${f}.css`), 'utf8').trim());
  for (const { f, html } of pages) { assert.ok(html.includes(`<style>\n${tokens}\n</style>`), f); assert.ok(html.includes(`<style media="(max-width: 899.98px)">\n${phone}\n</style>`), f); }
});

test('GenRank.com 숫자가 나오는 쪽은 저마다 그 질문으로 이어진다', opts, () => {
  for (const p of data.products) assert.ok(page(`${p.id}/index.html`).includes(`https://www.genrank.com/ko-kr/q/${encodeURIComponent(p.q)}`), p.id);
  const every = page('ai-answers/index.html');
  for (const p of data.products) assert.ok(every.includes(`/ko-kr/q/${encodeURIComponent(p.q)}`), `ai-answers ${p.id}`);
});

test('홈 화면에 넣을 수 있게 아이콘과 이름이 있다', opts, () => {
  const m = JSON.parse(readFileSync(join(DIST, 'manifest.webmanifest'), 'utf8'));
  assert.equal(m.lang, 'ko');
  for (const i of m.icons) assert.ok(statSync(join(DIST, i.src)).size > 1000, i.src);
});

test('브라우저가 받는 고치는 곳 목록이 원본과 같다', opts, () => {
  for (const f of walk(join(ROOT, 'data/places'))) {
    const name = relative(join(ROOT, 'data/places'), f);
    const src = JSON.parse(readFileSync(f, 'utf8'));
    if (!src.length) continue;
    assert.deepEqual(JSON.parse(readFileSync(join(DIST, 'data/places', name), 'utf8')), src, name);
  }
});
