import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { update } from '../scripts/fetch-genrank.mjs';
import { clip, readRepairTalk, RULE, splitSentences } from '../scripts/lib/answers.mjs';
import { brandOf, modelName } from '../scripts/lib/brand.mjs';
import { createClient, GenRankError } from '../scripts/lib/genrank.mjs';
import { josa } from '../scripts/lib/html.mjs';
import { changes, fix, loadAll, rank, reach, rows, townTable } from '../scripts/lib/model.mjs';
import { repairCount, toWeek } from '../scripts/lib/week.mjs';
import { openTowns, search } from '../src/search.js';
import { distance, headHtml, kmText, nearest, overSea, unpack, usable } from '../src/sign.js';

const sample = JSON.parse(await readFile(new URL('fixtures/results.sample.json', import.meta.url), 'utf8'));
const data = await loadAll();
const brand = (id) => data.brands.find((b) => b.id === id);
const product = (id) => data.products.find((p) => p.id === id);
const region = (name) => data.regions.find((r) => r.name === name);
const from = (name, id, pid) => { const r = region(name); return reach(r.repTown, r.area, fix(brand(id), pid), data.brands); };

/* 거리 */
test('서울시청에서 부산시청까지 직선거리는 325km쯤이다', () => {
  assert.ok(Math.abs(distance({ la: 37.5663, lo: 126.9779 }, { la: 35.1798, lo: 129.075 }) - 325) < 3);
});

test('1km보다 가까우면 "1km 안"으로 적는다', () => {
  assert.equal(kmText(0.4), '1km 안');
  assert.equal(kmText(75.3), '75km');
});

test('홍성읍에서 LG는 홍성, 쿠쿠는 서산, 로보락은 대전이 제일 가깝다', () => {
  const at = (id, pid) => { const h = from('홍성군', id, pid); return [h.place.label, Math.round(h.km)]; };
  assert.equal(from('홍성군', 'lg', 'tv').place.label, '홍성');
  assert.ok(from('홍성군', 'lg', 'tv').km < 1);
  assert.deepEqual(at('cuckoo', 'rice-cooker'), ['서산', 27]);
  assert.deepEqual(at('roborock', 'robot-vacuum'), ['대전 대덕', 75]);
});

test('섬에서 육지에 있는 곳이 제일 가까우면 바다 건너라고 알린다', () => {
  assert.equal(overSea('경북 울릉군', { addr: '강원 강릉시 어디' }), true);
  assert.equal(overSea('제주 제주시', { addr: '제주 제주시 어디' }), false);
  assert.equal(overSea('제주 제주시', { addr: '전남 목포시 어디' }), true);
  assert.equal(overSea('경북 울릉군', { addr: '경북 울릉군 어디' }), false);
});

/* 동네 찾기 */
const towns = openTowns(townTable(data.regions));
const find = (text) => search(towns, text).map((t) => (t.whole ? `${t.area} 전체` : `${t.area} ${t.name}`));

test('시·도 이름을 길게 적어도 동네를 찾는다', () => {
  for (const [text, first] of [
    ['서울특별시 강남구', '서울 강남구 전체'], ['서울시 강남구 역삼동', '서울 강남구 역삼1동'], ['경기도 성남시', '경기 성남시 분당구 전체'],
    ['충청남도 홍성군 홍북읍', '충남 홍성군 홍북읍'], ['강원특별자치도 강릉시', '강원 강릉시 전체'], ['전북특별자치도 전주시', '전북 전주시 덕진구 전체'],
    ['제주도', '제주 서귀포시 전체'], ['세종특별자치시', '세종 세종시 전체'], ['부산광역시 해운대구', '부산 해운대구 전체'],
    ['광주광역시 북구', '전남광주 북구 전체'], ['전라남도 목포시', '전남광주 목포시 전체'],
  ]) assert.equal(find(text)[0], first, text);
});

test('띄어 쓰지 않거나 예전 이름, 섬 이름, 긴 주소로 적어도 찾는다', () => {
  assert.equal(find('수원영통')[0], '경기 수원시 영통구 전체');
  assert.equal(find('강남')[0], '서울 강남구 전체');
  assert.deepEqual(find('인천 서구'), ['인천 검단구 전체', '인천 서해구 전체']);
  assert.equal(find('울릉도')[0], '경북 울릉군 전체');
  assert.equal(find('충남 예산군 예산읍 관작리 12')[0], '충남 예산군 예산읍');
  assert.deepEqual(find('천안'), ['충남 천안시 동남구 전체', '충남 천안시 서북구 전체'], '옥천군 안내면이 섞이지 않는다');
  assert.equal(find('광주').filter((x) => /군 전체$/.test(x)).length, 0, '광주라고 적으면 전남의 군은 나오지 않는다');
  for (const text of ['', '  ', '없는동네이름']) assert.deepEqual(find(text), [], text);
});

/* 고치는 곳 자료 */
test('고치는 곳 위치가 모두 한국 안에 있고 주소의 도와 어긋나지 않는다', () => {
  const box = { 제주: [33, 34.1, 126, 127.1], 강원: [37, 38.7, 127, 129.5], 부산: [34.9, 35.5, 128.7, 129.4], 서울: [37.4, 37.75, 126.7, 127.3], 대전: [36.1, 36.6, 127.2, 127.6], 광주: [35, 35.3, 126.6, 127.1], 대구: [35.6, 36.4, 128.3, 128.9] };
  let n = 0;
  for (const b of data.brands) for (const p of b.places) {
    n += 1;
    assert.ok(p.la > 33 && p.la < 38.7 && p.lo > 124.5 && p.lo < 131.9, `${b.id} ${p.name}`);
    assert.ok(!/^010/.test(p.tel), `${b.id} ${p.name}: 개인 휴대폰 번호는 적지 않는다`);
    const m = box[p.addr.slice(0, 2)];
    if (m) assert.ok(p.la > m[0] && p.la < m[1] && p.lo > m[2] && p.lo < m[3], `${b.id} ${p.name} ${p.addr} ${p.la},${p.lo}`);
  }
  assert.ok(n > 2500, `${n}곳`);
});

// 건물 번호는 길을 따라 10m에 1쯤 커진다. 번호가 비슷한데 멀리 떨어져 있으면 둘 중 하나는 위치가 틀린 것이다.
test('같은 길에서 번호가 비슷한 곳끼리 위치가 어긋나지 않는다', () => {
  const roads = new Map();
  for (const b of data.brands) for (const p of b.via ? [] : b.places) {
    const m = p.addr.replace(/,/g, ' ').match(/^(\S+ \S+) .*?([가-힣A-Za-z0-9·.]+(?:로|길)) ?(\d+번?[가-힣]?길)? ?(\d+)(?!\d*번?길)/);
    if (!m) continue;
    const road = `${m[1]} ${m[2]}${m[3] ?? ''}`;
    roads.set(road, [...(roads.get(road) ?? []), { p, no: Number(m[4]) }]);
  }
  let pairs = 0;
  for (const [road, list] of roads) for (const [i, a] of list.entries()) for (const b of list.slice(i + 1)) {
    const gap = Math.abs(a.no - b.no);
    if (gap > 60) continue;
    pairs += 1;
    assert.ok(distance(a.p, b.p) < 1.5 + gap * 0.015, `${road}: ${a.p.name}(${a.no}), ${b.p.name}(${b.no})`);
  }
  assert.ok(pairs > 500, `${pairs}쌍`);
});

test('한 브랜드 안에 이름과 주소가 똑같은 곳이 두 번 나오지 않는다', () => {
  for (const b of data.brands) {
    const seen = b.places.map((p) => `${p.name}|${p.addr}`);
    assert.equal(new Set(seen).size, seen.length, `${b.id}: ${seen.filter((s, i) => seen.indexOf(s) !== i)[0]}`);
  }
});

test('고치는 곳이나 안내를 적은 브랜드에는 근거 주소와 확인한 날짜가 있다', () => {
  for (const b of data.brands.filter((x) => x.file || x.about || x.come || x.call)) {
    const list = [b.site, ...(b.sources ?? [])].filter(Boolean);
    assert.ok(list.length, b.id);
    for (const s of list) { assert.match(s.url, /^https:\/\//, b.id); assert.match(s.date, /^20\d\d-\d\d-\d\d$/, b.id); }
  }
});

test('모든 시군구에 동네와 겹치지 않는 주소가 있다', () => {
  assert.equal(data.regions.length, 256);
  assert.equal(new Set(data.regions.map((r) => r.path)).size, 256);
  assert.ok(data.regions.every((r) => r.towns.length && r.repTown && /^[a-z-]+\/[a-z-]+$/.test(r.path)));
});

test('제품마다 GenRank 질문이 하나씩 있고 겹치지 않는다', () => {
  assert.ok(data.products.length >= 45);
  assert.equal(new Set(data.products.map((p) => p.q)).size, data.products.length);
  assert.ok(data.products.every((p) => p.weeks.length >= 1 && data.groups.includes(p.group)));
});

/* 어떻게 고치는지 */
test('거리를 재지 않는 제품의 표지판에는 가는 길이라고 적지 않는다', () => {
  const head = (pid) => headHtml({ town: '홍성읍', name: product(pid).name, rows: rows(product(pid)) }).replace(/<[^>]+>/g, '');
  assert.equal(head('robot-vacuum'), '홍성읍에서 로봇청소기 고치러 가는 길직선거리');
  assert.equal(head('refrigerator'), '냉장고 고치는 방법');
});

test('공식 목록이 없거나 모으지 못하게 막아 둔 브랜드는 거리를 재지 않는다', () => {
  for (const [id, pid] of [['ecovacs', 'robot-vacuum'], ['inavi', 'dash-cam']]) {
    assert.equal(brand(id).places.length, 0, id);
    assert.equal(fix(brand(id), pid).state, 'call', id);
    assert.ok(brand(id).phone && brand(id).site, id);
  }
});

test('제품에 따라 들고 갈지, 집으로 오는지, 전화하는지, 확인하지 못했는지 나눈다', () => {
  assert.equal(fix(brand('delonghi'), 'coffee-machine').state, 'call');
  assert.equal(fix(brand('skmagic'), 'water-purifier').state, 'come');
  assert.equal(fix(brand('lg'), 'tv').state, 'km');
  assert.equal(fix(brand('lg'), 'refrigerator').state, 'come');
  assert.equal(fix(brand('xiaomi'), 'robot-vacuum').state, 'km');
  assert.equal(fix({ name: '없는 회사', places: [] }, 'tv').state, 'none');
});

test('자기 센터가 없으면 하이마트 접수처를 재고, 센터가 멀면 가까운 하이마트를 같이 알려 준다', () => {
  assert.deepEqual([fix(brand('philips'), 'shaver').file, fix(brand('philips'), 'shaver').via], ['himart', true]);
  assert.equal(fix(brand('philips'), 'monitor').state, 'none');
  assert.match(from('홍성군', 'philips', 'shaver').place.name, /^하이마트 홍성점$/);
  const far = from('홍성군', 'roborock', 'robot-vacuum');
  assert.ok(far.km > 70 && far.alt.km < 2);
  assert.equal(from('홍성군', 'lg', 'tv').alt, undefined);
});

test('전기차는 전기차를 고치는 곳만, 접수만 받는 곳은 빼고 잰다', () => {
  const f = fix(brand('hyundai'), 'electric-car');
  assert.equal(f.tag, 'ev');
  const list = usable(brand('hyundai').places, f);
  assert.ok(list.length > 500 && list.length < brand('hyundai').places.length);
  assert.ok(list.every((p) => p.tags.includes('ev')));
});

test('삼성은 제품을 받는 센터만 재고, 큰 제품은 집으로 온다고 알린다', () => {
  const samsung = brand('samsung');
  const count = (pid) => usable(samsung.places, fix(samsung, pid)).length;
  assert.ok(count('phone') > count('laptop') && count('laptop') > count('robot-vacuum') && count('robot-vacuum') > 100);
  assert.ok(usable(samsung.places, fix(samsung, 'robot-vacuum')).every((p) => !/휴대폰/.test(p.name)));
  for (const pid of ['refrigerator', 'washer-dryer', 'air-conditioner', 'tv']) assert.equal(fix(samsung, pid).state, 'come');
  assert.equal(fix(samsung, 'mouse').state, 'call');
  assert.equal(from('홍성군', 'samsung', 'phone').place.name, '삼성전자서비스 홍성센터');
});

/* AI 답 */
test('A/S 말만 있는 답과 맡길 곳까지 알려 준 답을 나눈다', () => {
  const say = (s) => { const r = readRepairTalk(s); return [r.said, r.where]; };
  assert.deepEqual(say('국내 A/S망이 잘 갖춰져 있습니다.'), [true, false]);
  assert.deepEqual(say('전국에 서비스센터가 있어 편합니다.'), [true, false]);
  assert.deepEqual(say('고장 나면 하이마트 매장에서 접수할 수 있습니다.'), [true, true]);
  assert.deepEqual(say('A/S 접수는 1577-8911로 하면 됩니다.'), [true, true]);
  assert.deepEqual(say('하이마트 매장에 방문해 직접 보고 고르세요.'), [false, false]);
  assert.deepEqual(say('BASIC 모델은 1,590,000원입니다.'), [false, false]);
  assert.deepEqual(say('LG 퓨리케어 AS186HWWA나 코드제로 AS520, 대림바스 DDS-S100AS를 추천합니다.'), [false, false], '모델 번호는 세지 않는다');
  assert.deepEqual(say('27년형 3년AS 블랙박스입니다.'), [true, false]);
  assert.deepEqual(say('오래 써도 정수리가 아프지 않습니다.'), [false, false], '정수리는 수리가 아니다');
  assert.deepEqual(say(null), [false, false]);
});

test('AI 답에서 꾸밈만 걷어 내고 글자와 숫자는 그대로 둔다', () => {
  const one = (s) => splitSentences(s);
  assert.deepEqual(one('1. **LG 휘센**은 A/S망이 넓다는 평가가 많습니다.[1] 다음 문장입니다.[2, 3]'), ['LG 휘센은 A/S망이 넓다는 평가가 많습니다.', '다음 문장입니다.']);
  assert.deepEqual(one('- 13만 원대이며 무상 보증은 2년입니다.'), ['13만 원대이며 무상 보증은 2년입니다.']);
  assert.deepEqual(one('2026년 조사에서 1위였습니다.'), ['2026년 조사에서 1위였습니다.']);
  assert.deepEqual(one('| 모델 | 특징 |\n|---|---|\n| **24MS500** | 서비스센터 접수 편함 |'), ['모델, 특징', '24MS500, 서비스센터 접수 편함']);
  assert.deepEqual(one('[EV3](https://ko.example.org/EV3_(자동차))가 좋습니다.'), ['EV3가 좋습니다.']);
  assert.deepEqual(one('[[5년 무상 AS] 세라젬 M8](https://shop.example.com/a?b=c)'), ['[5년 무상 AS] 세라젬 M8']);
  assert.deepEqual(one('[[설치비 포함](https://a.example/1) 27년형 3년AS 블랙박스](https://a.example/2)'), ['설치비 포함 27년형 3년AS 블랙박스']);
  assert.deepEqual(one('- : 203L 모델이고 4만 원대 \\~ 6만 원대입니다.'), ['203L 모델이고 4만 원대 ~ 6만 원대입니다.']);
});

test('문장을 자를 때 낱말 가운데를 자르지 않는다', () => {
  const words = '초음파·장애물 회피와 물걸레 세척과 건조 밸런스가 좋다는 평가를 받은 실속형 라인이고 국내 A/S 접수처가 다를 수 있으니 정식 유통 제품인지 꼭 확인하고 구매하시는 편이 좋습니다';
  const cut = clip(words);
  assert.ok(cut.length <= 72 && cut.includes('A/S'), cut);
  for (const w of cut.replace(/^…|…$/g, '').split(' ')) assert.ok(words.split(' ').includes(w), w);
  assert.equal(clip('짧은 A/S 문장입니다.'), '짧은 A/S 문장입니다.');
});

test('API 응답을 한 주 자료로 줄이고 답변 전문은 남기지 않는다', () => {
  const w = toWeek(sample);
  assert.equal(w.week, '2026-12-20');
  assert.deepEqual(w.answers[0].named.map((n) => n.slug), ['roborock-test', 'samsung-test']);
  assert.deepEqual(repairCount(w), { total: 2, said: 2, where: 1 });
  assert.deepEqual(repairCount([w, w]), { total: 4, said: 4, where: 2 });
  assert.ok(!JSON.stringify(w).includes('response_text'));
});

test('한 답에 같은 브랜드가 여러 번 나와도 한 번으로 센다', () => {
  const week = { week: 'x', answers: [
    { ok: true, named: [{ slug: 'a', name: '로보락 S10' }, { slug: 'b', name: '로보락 Q5' }] },
    { ok: true, named: [{ slug: 'a', name: '로보락 S10' }, { slug: 'c', name: '없는회사 1' }] },
    { ok: false, named: [] },
  ] };
  const r = rank({ id: 'robot-vacuum', weeks: [week] }, data.brands);
  assert.equal(r.total, 2);
  assert.deepEqual(r.ranked.map((x) => [x.brand.id, x.count, x.top.model]), [['roborock', 2, 'S10']]);
  assert.deepEqual(r.other.map((o) => o.name), ['없는회사 1']);
});

test('확인하지 못한 브랜드는 네 번째까지만 표지판에 올린다', () => {
  for (const p of data.products) {
    const list = rows(p);
    assert.ok(list.length >= 1 && list.length <= 7, p.id);
    assert.ok(list.slice(4).every((r) => r.state !== 'none'), p.id);
    assert.ok(list.every((r, i) => i === 0 || list[i - 1].count >= r.count), p.id);
  }
});

test('제품 이름에서 브랜드를 찾는다', () => {
  const id = (name, pid) => brandOf(name, data.brands, pid)?.id;
  assert.equal(id('드리미 Qrevo 시리즈'), 'dreame');
  assert.equal(id('로보락 Qrevo L Pro'), 'roborock');
  assert.equal(id('S10 MaxV Slim', 'robot-vacuum'), 'roborock');
  assert.equal(id('에브리봇 Q11 프레스티지'), 'everybot');
  assert.equal(id('쿠쿠 파워클론 로봇청소기'), 'cuckoo');
  assert.equal(id('아이폰 17 Pro', 'phone'), 'apple');
  assert.equal(id('아이나비 Z9000', 'dashcam'), 'inavi');
  assert.equal(id('갤럭시 S26', 'phone'), 'samsung');
  assert.equal(id('링크 갤럭시아', 'door-lock'), undefined);
  assert.equal(id('듣도 보도 못한 제품'), undefined);
});

test('옆에 적힌 브랜드 이름을 빼고 제품 이름만 남긴다', () => {
  assert.equal(modelName('Dreame L40s Pro Ultra', brand('dreame')), 'L40s Pro Ultra');
  assert.equal(modelName('LG전자 코드제로 R9', brand('lg')), '코드제로 R9');
  assert.equal(modelName('아이폰 17 Pro', brand('apple')), '아이폰 17 Pro');
  assert.equal(modelName('쿠쿠홈시스', brand('cuckoo')), '');
});

test('지난주보다 답 2개 넘게 달라진 브랜드만 고른다', () => {
  const week = (...answers) => ({ answers: answers.map((names) => ({ ok: true, named: names.map((name) => ({ slug: name, name })) })) });
  const old = week(['로보락 S10'], ['로보락 Q5', '로보락 S9'], ['삼성 비스포크'], ['LG 코드제로'], ['로보락 S10'], ['로보락 S10']);
  const now = week(['드리미 X60'], ['드리미 L40s'], ['삼성 비스포크'], ['로보락 S10'], ['로보락 S10'], ['로보락 S10']);
  assert.deepEqual(changes({ id: 'robot-vacuum', weeks: [old, now] }, data.brands).map((c) => [c.brand.id, c.was, c.now]), [['dreame', 0, 2]]);
  assert.deepEqual(changes({ id: 'robot-vacuum', weeks: [now] }, data.brands), []);
});

test('조사를 맞게 붙인다', () => {
  assert.equal(josa('로보락', '은/는'), '로보락은');
  assert.equal(josa('드리미', '은/는'), '드리미는');
  assert.equal(josa('LG', '은/는'), 'LG는');
  assert.equal(josa('JBL', '은/는'), 'JBL은');
  assert.equal(josa('TV', '이/가'), 'TV가');
});

/* API */
const reply = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers });

test('분당 한도에 걸리면 알려 준 시간만큼 기다렸다 다시 묻는다', async () => {
  const waits = [];
  const answers = [reply(429, { code: 'RATE_LIMITED', retry_after_seconds: 7 }), reply(200, { ok: 1 })];
  const client = createClient({ key: 'test', fetchImpl: async () => answers.shift(), sleep: async (ms) => waits.push(ms) });
  assert.deepEqual((await client.get('/runs')).body, { ok: 1 });
  assert.deepEqual(waits, [8000]);
});

test('하루 한도를 다 쓰면 다시 묻지 않는다', async () => {
  let calls = 0;
  const client = createClient({ key: 'test', fetchImpl: async () => { calls += 1; return reply(429, { code: 'QUOTA_EXCEEDED', retry_after_seconds: 9000 }); }, sleep: async () => {} });
  await assert.rejects(client.get('/runs'), { code: 'QUOTA_EXCEEDED' });
  assert.equal(calls, 1);
});

const list = [{ id: 'one', q: 'q-one' }, { id: 'two', q: 'q-two' }, { id: 'three', q: 'q-three' }];
const folder = async () => pathToFileURL(`${await mkdtemp(`${tmpdir()}/genrank-`)}/`);
const body = (q, week, extra = {}) => ({ ...structuredClone(sample), question: { slug: q, text: q }, week_start: week, ...extra });
const saved = async (dir, id) => JSON.parse(await readFile(new URL(`products/${id}.json`, dir), 'utf8')).weeks.map((w) => w.week);

test('새 주는 한 번에 받고, 빠진 제품과 모자란 지난주만 하나씩 받는다', async () => {
  const dir = await folder();
  const calls = [];
  let latest = '2026-12-20';
  let down = false;
  const client = { get: async (path, params = {}) => {
    calls.push(`${path} ${params.week ?? params.slugs ?? ''}`.trim());
    if (down) throw new GenRankError(503, 'UNAVAILABLE', '쉬는 중');
    if (path === '/runs') return { body: { runs: [{ week_start: '2027-01-03', status: 'running' }, { week_start: latest, status: 'completed', scope: 'national' }] } };
    // 묶음 응답에서 three가 빠진 경우
    if (path === '/questions/results') return { body: { results: params.slugs.split(',').filter((s) => s !== 'q-three').map((q) => body(q, latest)), missing: ['q-three'] } };
    if (params.week === '2026-11-29') throw new GenRankError(404, 'WEEK_NOT_MEASURED', '없음');
    return { body: body(path.split('/')[2], params.week) };
  } };
  const run = () => update({ client, dir, products: list, log: () => {} });

  const first = await run();
  assert.equal(first.ok, true);
  assert.equal(first.week, '2026-12-20');
  assert.equal(calls.filter((c) => c.startsWith('/questions/results')).length, 1, '제품이 여러 개라도 한 번에 받는다');
  assert.ok(calls.includes('/questions/q-three/results 2026-12-20'), '묶음에 빠진 제품만 따로 묻는다');
  for (const p of list) assert.deepEqual(await saved(dir, p.id), ['2026-12-06', '2026-12-13', '2026-12-20']);
  assert.equal(first.skip.length, 3, '측정하지 않은 주는 적어 둔다');

  calls.length = 0;
  await run();
  assert.deepEqual(calls, ['/runs'], '새 주가 없으면 한 번만 부른다');

  // 새 주가 나왔을 때
  latest = '2026-12-27';
  calls.length = 0;
  assert.equal((await run()).week, '2026-12-27');
  assert.deepEqual(calls, ['/runs', '/questions/results q-one,q-two,q-three', '/questions/q-three/results 2026-12-27']);

  // 글을 읽는 규칙이 바뀌면 받아 둔 주도 다시 읽는다
  const old = new URL('products/one.json', dir);
  const was = JSON.parse(await readFile(old, 'utf8'));
  await writeFile(old, JSON.stringify({ ...was, weeks: was.weeks.map((w) => ({ ...w, rule: RULE - 1 })) }));
  calls.length = 0;
  await run();
  assert.deepEqual(calls, ['/runs', '/questions/results q-one', '/questions/q-one/results 2026-12-20', '/questions/q-one/results 2026-12-13', '/questions/q-one/results 2026-12-06']);
  assert.ok(JSON.parse(await readFile(old, 'utf8')).weeks.every((w) => w.rule === RULE));

  // GenRank가 쉬는 동안
  down = true;
  const bad = await run();
  assert.deepEqual([bad.ok, bad.code, bad.week], [false, 'UNAVAILABLE', '2026-12-27']);
  for (const p of list) assert.equal((await saved(dir, p.id)).at(-1), '2026-12-27', '실패해도 지난 자료를 지우지 않는다');
  assert.equal((await readdir(new URL('products/', dir))).length, 3);
});

test('제품 이름을 하나도 못 읽은 응답은 저장하지 않는다', async () => {
  const dir = await folder();
  const strange = (q) => { const b = body(q, '2026-12-20'); for (const r of b.responses) r.entities = []; return b; };
  const client = { get: async (path, params) => (path === '/runs' ? { body: { runs: [{ week_start: '2026-12-20', status: 'completed' }] } } : { body: { results: params.slugs.split(',').map(strange) } }) };
  const s = await update({ client, dir, products: list, log: () => {} });
  assert.deepEqual([s.ok, s.code, s.week], [false, 'NO_ENTITIES', null]);
  assert.deepEqual(await readdir(new URL('products/', dir)), []);
});

test('받은 자료를 읽을 때 쓰는 줄인 모양을 푼다', () => {
  const p = unpack(['서산점', '서산', '충남 서산시', 36.7, 126.4, '041-000-0000', 'ev robot']);
  assert.deepEqual([p.name, p.label, p.addr, p.la, p.lo, p.tel, p.tags], ['서산점', '서산', '충남 서산시', 36.7, 126.4, '041-000-0000', ['ev', 'robot']]);
  assert.equal(nearest({ la: 36.6, lo: 126.6 }, [p, unpack(['부산점', '부산', '부산', 35.1, 129])], 1)[0].place.name, '서산점');
});
