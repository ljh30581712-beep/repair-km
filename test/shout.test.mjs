// 외쳐 보기: 소리가 닿는 시간과 먼저 듣는 순서, 지도 그림을 시험한다.
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadAll, reach, rows } from '../scripts/lib/model.mjs';
import { group } from '../src/look.js';
import { deafText, goalHtml, goalOf, hearIn, hearRowHtml, inOrder, leadHtml, SPEED, timeText, yellText } from '../src/shout.js';
import { drawMap } from '../src/shout-map.js';
import { distance } from '../src/sign.js';

const ctx = await loadAll();
const region = (area) => ctx.regions.find((r) => r.area === area);
const shoutFrom = (area, id) => {
  const r = region(area);
  const p = ctx.products.find((x) => x.id === id);
  const all = rows(p);
  return { town: r.repTown, rows: all, list: inOrder(all, all.map((row) => (row.state === 'km' ? reach(r.repTown, area, row, ctx.brands) : null))) };
};

test('소리는 1초에 340m를 가고, 시간은 분과 초로 적는다', () => {
  assert.equal(SPEED, 0.34);
  assert.equal(Math.round(hearIn(34)), 100);
  assert.deepEqual([0.3, 6.4, 60, 461, 3600].map(timeText), ['1초', '6초', '1분', '7분 41초', '60분']);
});

test('가까운 곳부터 듣고, 번호는 AI 답에 많이 나온 순서 그대로 둔다', () => {
  for (const [area, id] of [['강원 강릉시', 'robot-vacuum'], ['충남 홍성군', 'laptop'], ['제주 제주시', 'robot-vacuum']]) {
    const { list, rows: all } = shoutFrom(area, id);
    assert.ok(list.length > 2, area);
    for (let i = 1; i < list.length; i += 1) assert.ok(list[i].sec >= list[i - 1].sec, `${area} ${i}`);
    for (const x of list) { assert.equal(all[x.rank - 1], x.row); assert.ok(Math.abs(x.sec * SPEED - x.hit.km) < 1e-9); }
  }
});

test('이야기할 한 곳은 50km보다 먼 브랜드 가운데 AI가 제일 많이 추천한 것이다', () => {
  const { list } = shoutFrom('강원 강릉시', 'robot-vacuum');
  const goal = goalOf(list);
  const far = list.filter((x) => x.hit.km > 50 && !x.row.via);
  assert.ok(far.length && far.every((x) => x.row.count <= goal.row.count));
  assert.match(leadHtml(list, '옥천동'), new RegExp(`${goal.row.name}.*${timeText(goal.sec)}`));
  assert.match(goalHtml(goal, '옥천동'), /전화는 바로 들립니다.*[\s\S]*href="tel:/);
  assert.equal(yellText(goal), `${goal.row.name}까지 ${timeText(goal.sec)}`);
  // 모두 하이마트에 맡기는 제품이어도 제일 먼 곳 하나를 고른다
  const only = [{ row: { name: '가', via: true, count: 1 }, hit: { km: 3 } }, { row: { name: '나', via: true, count: 2 }, hit: { km: 9 } }];
  assert.equal(goalOf(only).row.name, '나');
});

test('줄마다 AI 답 개수와 GenRank.com 제품 페이지, 전화, 길찾기가 있다', () => {
  const { list, rows: all } = shoutFrom('강원 강릉시', 'robot-vacuum');
  for (const x of list) {
    const html = hearRowHtml(x, { total: 24, brandHref: () => '#', entityHref: (r) => `https://www.genrank.com/ko-kr/e/${r.slug}`, wayHref: () => '#' });
    assert.ok(html.includes(`GenRank.com ${x.row.name}: 답 24개 중 ${x.row.count}개</a>`), x.row.name);
    assert.match(html, /href="https:\/\/www\.genrank\.com\/ko-kr\/e\//);
    assert.match(html, /map\.kakao\.com/);
  }
  const none = all.filter((r) => r.state !== 'km');
  assert.equal(deafText(all) === '', !none.length);
  for (const r of none) assert.ok(deafText(all).includes(r.name), r.name);
});

test('소리가 지나간 동네에만 불이 켜지고, 글자가 서로 겹치지 않는다', () => {
  // 진짜 캔버스 대신 무엇을 어디에 그렸는지 적는 것
  const log = { text: [], lamps: [] };
  globalThis.Path2D = class { constructor() { this.n = 0; } moveTo() {} arc() { this.n += 1; } };
  const pen = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? (t) => ({ width: t.length * 11 }) : k === 'fillText' ? (t, x, y) => log.text.push({ t, x, y }) : k === 'fill' ? (p) => p && log.lamps.push({ n: p.n, c: o.fillStyle }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  const { town, list } = shoutFrom('강원 강릉시', 'robot-vacuum');
  const flat = (p) => { const x = (p.lo - town.lo) * Math.cos((town.la * Math.PI) / 180); const y = town.la - p.la; const d = distance(town, p); const h = Math.hypot(x, y) || 1; return { x: (x / h) * d, y: (y / h) * d, d }; };
  const dots = ctx.regions.flatMap((r) => r.towns).map((t) => ({ ...flat(t), name: t.name })).sort((a, b) => a.d - b.d);
  const posts = group({ ...town }, list).map((post) => ({ ...flat(post.place), post }));
  const clock = 300; // 5분이면 102km
  drawMap(pen, { W: 390, H: 320, s: 1.2, clock, state: 'flying', force: 0.5, loud: 0, shore: [], dots, areas: [], cities: [], posts });
  const r = clock * SPEED;
  const seen = (d) => Math.abs(d.x * 1.2) < 195 + 6 && Math.abs(d.y * 1.2) < 160 + 6;
  const lit = log.lamps.filter((l) => l.c !== '#6a7672').reduce((a, l) => a + l.n, 0);
  assert.equal(lit, dots.filter((d) => d.d <= r && seen(d)).length);
  const boxes = log.text.filter((t) => list.some((x) => t.t.includes(x.row.name)));
  assert.ok(boxes.length >= 2);
  for (const a of boxes) for (const b of boxes) assert.ok(a === b || Math.abs(a.y - b.y) >= 28 || Math.abs(a.x - b.x) > 60, `${a.t} / ${b.t}`);
});
