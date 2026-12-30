// 엄지로 가 보기, AI 답에 km 달기, 내 제품
import assert from 'node:assert/strict';
import test from 'node:test';
import { fix, loadAll, reach, rows } from '../scripts/lib/model.mjs';
import { annotate, findBrands, guessProduct } from '../src/mentions.js';
import { esc, goUrl } from '../src/sign.js';
import { before, calendar, daysLeft, endOf, leftText } from '../src/things.js';
import { barsHtml, cmText, fourTimes, passing, pickFar, roadHtml, stops } from '../src/way.js';

const data = await loadAll();
const all = data.regions.flatMap((r) => r.towns.map((t) => ({ la: t.la, lo: t.lo, area: r.area })));
const region = (area) => data.regions.find((r) => r.area === area);
const trip = (area, id, pid) => { const r = region(area); const b = data.brands.find((x) => x.id === id); return { from: r.repTown, hit: reach(r.repTown, area, fix(b, pid), data.brands) }; };

/* 1km를 1cm로 그린 길 */
test('강릉에서 서울로 가는 길은 강릉에서 시작해 평창을 지나 서울에서 끝난다', () => {
  const { from, hit } = trip('강원 강릉시', 'roborock', 'robot-vacuum');
  const areas = passing(from, hit.place, hit.km, all).map((m) => m.area);
  assert.equal(areas[0], '강원 강릉시');
  assert.ok(areas.includes('강원 평창군'), areas.join(', '));
  assert.match(areas.at(-1), /^서울 /);
  assert.ok(areas.every((a, i) => a !== areas[i - 1]), '같은 곳이 이어서 나오지 않는다');
});

test('제주에서 육지로 가는 길에는 바다가 나온다', () => {
  const from = region('제주 제주시').repTown;
  const to = region('부산 해운대구').repTown;
  assert.ok(passing(from, to, 300, all).some((m) => m.area === '바다'));
  const { from: a, hit } = trip('경북 안동시', 'roborock', 'robot-vacuum');
  assert.ok(!passing(a, hit.place, hit.km, all).some((m) => m.area === '바다'), '땅에서는 바다가 나오지 않는다');
});

test('길에 세운 표지는 순서대로 서고 1.4km보다 가깝게 붙지 않는다', () => {
  for (const area of ['강원 강릉시', '충남 홍성군', '전남광주 완도군', '경북 울릉군']) {
    const { from, hit } = trip(area, 'roborock', 'robot-vacuum');
    const html = roadHtml({ km: hit.km, marks: passing(from, hit.place, hit.km, all), start: from.name, goal: hit.place.label });
    const at = [...html.split('</ol>')[0].matchAll(/--at:([\d.]+)/g)].map((m) => Number(m[1]));
    assert.equal(at[0], 0);
    assert.ok(Math.abs(at.at(-1) - hit.km) < 0.06, area);
    at.forEach((v, i) => assert.ok(i === 0 || v - at[i - 1] >= 1.39, `${area} ${at[i - 1]} ${v}`));
  }
});

test('50km 넘는 브랜드 가운데 AI가 제일 많이 추천한 곳까지 가고, 먼저 도착하는 브랜드를 길에 적는다', () => {
  const x = (name, count, km, via) => ({ row: { name, count, via }, hit: { km } });
  const list = [x('가까움', 9, 2), x('조금 가까움', 8, 3), x('멂', 5, 60), x('제일 멂', 2, 160), x('접수처', 9, 90, true)];
  assert.equal(pickFar(list).row.name, '멂');
  assert.equal(pickFar(list.slice(0, 2)).row.name, '조금 가까움');
  assert.deepEqual(stops(list, list[3]), [{ at: 2, names: ['가까움', '조금 가까움'] }, { at: 60, names: ['멂'] }, { at: 90, names: ['접수처'] }]);
});

test('1km는 1cm이고, 맡기고 찾으러 다니면 네 번 간다', () => {
  assert.equal(cmText(156.9), '157cm');
  assert.equal(cmText(0.4), '1cm 안');
  assert.equal(fourTimes(156.9), '628');
  assert.match(barsHtml([{ name: 'LG', label: '강릉', km: 2.3 }], () => '#'), /--km:2\.3/);
});

test('길찾기는 위치를 알면 바로 길을, 주소만 알면 그 주소를 연다', () => {
  const place = { name: 'LG전자 강릉, 교동/센터', addr: '강원 강릉시 강릉대로 1', la: 37.7, lo: 128.8 };
  assert.equal(goUrl(place), `https://map.kakao.com/link/to/${encodeURIComponent('LG전자 강릉  교동 센터')},37.7,128.8`);
  assert.equal(goUrl(place, true), `https://map.kakao.com/link/search/${encodeURIComponent(place.addr)}`);
});

/* AI 답에 km 달기 */
const named = data.brands.filter((b) => b.match?.length);
const kinds = data.products.map((p) => [p.id, p.say]);
const names = (text, pid) => findBrands(text, named, pid).map((f) => f.id);

test('붙여 넣은 답이 어떤 제품 이야기인지 알아낸다', () => {
  assert.equal(guessProduct('대학생 노트북으로는 LG 그램이 좋습니다. 노트북 화면은 14인치면 됩니다.', kinds), 'laptop');
  assert.equal(guessProduct('물걸레까지 되는 로봇청소기 세 가지입니다.', kinds), 'robot-vacuum');
  assert.equal(guessProduct('오늘 점심은 뭐 먹을까요?', kinds), null);
});

test('글에서 브랜드를 나온 순서로 한 번씩 찾고, 다른 낱말 속 글자는 세지 않는다', () => {
  assert.deepEqual(names('1. LG 그램 14\n2. ASUS 비보북\n3. 맥북 에어\nLG 그램은 가볍습니다.', 'laptop'), ['lg', 'asus', 'apple']);
  assert.deepEqual(names('iphone 말고 갤럭시 S26을 추천합니다.', 'phone'), ['apple', 'samsung']);
  assert.ok(!names('The iphones and ships', 'laptop').includes('hp'));
  assert.deepEqual(names('특별히 추천할 제품이 없습니다.', 'laptop'), []);
});

test('제품마다 많이 추천된 브랜드 이름은 글에서도 찾아낸다', () => {
  const missed = data.products.flatMap((p) => rows(p).filter((r) => !names(`${r.name} 제품을 추천합니다.`, p.id).includes(r.id)).map((r) => `${p.id} ${r.name}`));
  assert.deepEqual(missed, []);
});

test('표지판을 달아도 원래 글은 그대로 남고, HTML은 막는다', () => {
  const text = '1. LG 그램 <b>\n2. ASUS 비보북 & 가방';
  const { html, plain } = annotate(text, findBrands(text, named, 'laptop'), (id) => ({ text: id === 'lg' ? '강릉 2km' : '충주 122km' }), esc);
  assert.equal(plain, '1. [강릉 2km] LG 그램 <b>\n2. [충주 122km] ASUS 비보북 & 가방');
  assert.equal(plain.replace(/\[[^\]]+\] /g, ''), text);
  assert.ok(html.includes('LG 그램 &lt;b&gt;') && html.includes('&amp; 가방') && !html.includes('<b>'));
});

/* 내 제품 */
test('보증이 끝나는 날과 남은 날을 센다', () => {
  assert.equal(endOf('2026-12-01', 24), '2028-12-01');
  assert.equal(endOf('2028-02-29', 12), '2029-02-28');
  assert.equal(daysLeft('2027-12-01', '2026-12-31'), 335);
  assert.equal(before('2027-12-01', 30), '2027-11-01');
  assert.deepEqual([leftText(1000), leftText(0), leftText(-3)], ['1,000일 남음', '오늘까지', '보증이 끝남']);
});

test('달력 파일은 규칙대로 줄을 접고, 접은 줄을 이으면 원래 글이 된다', () => {
  const title = '로보락 로봇청소기 무상 보증이 30일 뒤에 끝납니다';
  const text = calendar({ title, note: '이상한 곳이 있으면, 지금 맡기세요.\n전화; 1600-0000', date: '2027-11-01', uid: 't1', now: '2026-12-31T01:02:03.456Z' });
  const lines = text.split('\r\n');
  assert.equal(lines.at(-1), '');
  assert.ok(lines.every((l) => Buffer.byteLength(l) <= 75), '한 줄은 75바이트까지');
  const flat = text.replaceAll('\r\n ', '');
  assert.ok(flat.includes(`SUMMARY:${title}\r\n`));
  assert.ok(flat.includes('DESCRIPTION:이상한 곳이 있으면\\, 지금 맡기세요.\\n전화\\; 1600-0000\r\n'));
  assert.ok(flat.includes('DTSTART;VALUE=DATE:20271101\r\n') && flat.includes('DTSTAMP:20261231T010203Z\r\n'));
});
