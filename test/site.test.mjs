// 만들어진 사이트 전체를 검사한다. dist가 없으면 건너뛴다.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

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
const opts = { skip: !ready && 'dist가 없습니다' };

test('쪽마다 제목, 설명, 공유 그림이 있고 제목과 설명이 겹치지 않는다', opts, () => {
  assert.ok(pages.length > 260);
  const seen = { title: new Map(), desc: new Map() };
  for (const { f, html } of pages) {
    const title = pick(html, /<title>([^<]+)<\/title>/);
    const desc = pick(html, /<meta name="description" content="([^"]+)"/);
    const image = pick(html, /<meta property="og:image" content="([^"]+)"/);
    assert.ok(title && desc && image, f);
    assert.ok(!seen.title.has(title), `${f} 제목이 ${seen.title.get(title)}와 같음`);
    assert.ok(!seen.desc.has(desc), `${f} 설명이 ${seen.desc.get(desc)}와 같음`);
    seen.title.set(title, f);
    seen.desc.set(desc, f);
    assert.ok(statSync(join(DIST, 'og', image.split('/og/')[1])).size > 5000, `${f} 그림`);
  }
});

test('검색을 막지 않고, 출처가 화면에 보인다', opts, () => {
  for (const { f, html } of pages) {
    assert.ok(!/noindex/.test(html), f);
    assert.ok(/출처: (<a [^>]+>)?GenRank\.com/.test(html), f);
    assert.ok(/<h1>/.test(html), f);
  }
  assert.ok(!/Disallow: \//.test(readFileSync(join(DIST, 'robots.txt'), 'utf8')));
});

test('사이트 안 링크가 끊어지지 않았다', opts, () => {
  const ids = new Map();
  for (const { f, html } of pages) {
    for (const [, href] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(https?:|tel:|mailto:|data:)/.test(href)) continue;
      const [path, hash] = href.split('#');
      let to = path ? resolve(DIST, dirname(f), path.split('?')[0]) : join(DIST, f);
      if (existsSync(to) && statSync(to).isDirectory()) to = join(to, 'index.html');
      assert.ok(existsSync(to), `${f} -> ${href}`);
      if (hash) {
        if (!ids.has(to)) ids.set(to, readFileSync(to, 'utf8'));
        assert.ok(ids.get(to).includes(`id="${hash}"`), `${f} -> ${href}`);
      }
    }
  }
});

test('첫 화면은 자바스크립트 없이도 거리를 보여 준다', opts, (t) => {
  const raw = pages.find((p) => p.f === 'index.html').html;
  if (raw.includes('아직 GenRank.com 자료를 받지 못했습니다')) { t.skip('GenRank.com 자료를 아직 받지 않음'); return; }
  const home = raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(home, /로보락 .{0,80}대전 75 km/);
});
