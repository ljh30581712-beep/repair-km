import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { update } from '../scripts/fetch-genrank.mjs';
import { readRepairTalk } from '../scripts/lib/answers.mjs';
import { createClient, GenRankError } from '../scripts/lib/genrank.mjs';
import { distance, showKm } from '../scripts/lib/geo.mjs';
import { josa } from '../scripts/lib/html.mjs';
import { brandOf, changes, groupBrands, loadAll, modelName, reach } from '../scripts/lib/model.mjs';
import { repairCount, toWeek } from '../scripts/lib/week.mjs';

const sample = JSON.parse(await readFile(new URL('fixtures/results.sample.json', import.meta.url), 'utf8'));
const data = await loadAll();

test('서울시청에서 부산시청까지 직선거리는 325km쯤이다', () => {
  assert.ok(Math.abs(distance({ la: 37.5663, lo: 126.9779 }, { la: 35.1798, lo: 129.075 }) - 325) < 3);
});

test('1km보다 가까우면 "1km 안"으로 적는다', () => {
  assert.deepEqual(showKm(0.4), { n: '1', unit: 'km 안' });
  assert.deepEqual(showKm(75.3), { n: '75', unit: 'km' });
});

test('홍성읍에서 로보락은 대전, LG는 홍성이 제일 가깝다', () => {
  const r = data.regions.find((x) => x.name === '홍성군');
  const at = (id) => reach(r.repTown, r, data.brands.find((b) => b.id === id));
  assert.equal(at('roborock').place.label, '대전');
  assert.equal(Math.round(at('roborock').km), 75);
  assert.equal(at('lg').place.label, '홍성');
  assert.ok(at('lg').km < 1);
});

test('모든 시군구에 동네와 겹치지 않는 주소가 있다', () => {
  assert.equal(new Set(data.regions.map((r) => r.path)).size, data.regions.length);
  assert.ok(data.regions.every((r) => r.towns.length && r.repTown && /^[a-z-]+\/[a-z-]+$/.test(r.path)));
});

test('수리센터와 접수점 위치가 모두 한국 안에 있다', () => {
  const all = [...data.himart, ...data.brands.flatMap((b) => b.places)];
  assert.ok(all.length > 400);
  for (const p of all) assert.ok(p.la > 33 && p.la < 38.7 && p.lo > 125.8 && p.lo < 131, p.name);
});

test('A/S 말만 있는 답과 맡길 곳까지 알려 준 답을 나눈다', () => {
  const say = (s) => { const r = readRepairTalk(s); return [r.said, r.where]; };
  assert.deepEqual(say('국내 A/S망이 잘 갖춰져 있습니다.'), [true, false]);
  assert.deepEqual(say('전국에 서비스센터가 있어 편합니다.'), [true, false]);
  assert.deepEqual(say('고장 나면 하이마트 매장에서 접수할 수 있습니다.'), [true, true]);
  assert.deepEqual(say('A/S 접수는 1577-8911로 하면 됩니다.'), [true, true]);
  assert.deepEqual(say('하이마트 매장에 방문해 직접 보고 고르세요.'), [false, false]);
  assert.deepEqual(say('BASIC 모델은 1,590,000원입니다.'), [false, false]);
  assert.deepEqual(say(null), [false, false]);
});

test('API 응답을 한 주 자료로 줄이고 답변 전문은 남기지 않는다', () => {
  const w = toWeek(sample);
  assert.equal(w.week, '2026-12-20');
  assert.equal(w.trials, 8);
  assert.deepEqual(w.entities.map((e) => [e.slug, e.mentions]), [['roborock-test', 4], ['samsung-test', 2]]);
  assert.deepEqual(w.answers[0].named.map((n) => n.slug), ['roborock-test', 'samsung-test']);
  assert.deepEqual(repairCount(w), { total: 2, said: 2, where: 1 });
  assert.ok(!JSON.stringify(w).includes('response_text'));
});

test('브랜드로 묶고 제품 이름만 남긴다', () => {
  const { list } = groupBrands(toWeek(sample), data.brands);
  assert.deepEqual(list.map((g) => g.brand.id), ['roborock', 'samsung']);
  assert.equal(modelName({ name: 'Dreame L40s Pro Ultra' }, data.brands.find((b) => b.id === 'dreame')), 'L40s Pro Ultra');
  assert.equal(modelName({ name: 'LG전자 코드제로 R9' }, data.brands.find((b) => b.id === 'lg')), '코드제로 R9');
});

test('지난주보다 답 2개 넘게 달라진 브랜드만 고른다', () => {
  const week = (...answers) => ({ answers: answers.map((names) => ({ ok: true, named: names.map((name) => ({ name })) })) });
  const old = week(['로보락 S10'], ['로보락 Q5', '로보락 S9'], ['삼성 비스포크'], ['LG 코드제로'], ['로보락 S10'], ['로보락 S10']);
  const now = week(['드리미 X60'], ['드리미 L40s'], ['삼성 비스포크'], ['로보락 S10'], ['로보락 S10'], ['로보락 S10']);
  assert.deepEqual(changes(now, old, data.brands).map((c) => [c.brand.id, c.was, c.now]), [['dreame', 0, 2]]);
  assert.deepEqual(changes(now, undefined, data.brands), []);
});

test('다른 주의 4주 합계는 그 주 숫자로 쓰지 않는다', () => {
  const late = structuredClone(sample);
  late.cells_4w.to_week = '2026-12-27';
  const w = toWeek(late);
  assert.deepEqual([w.entities.length, w.trials], [0, 0]);
  assert.equal(repairCount(w).total, 2);
});

test('조사를 맞게 붙인다', () => {
  assert.equal(josa('로보락', '은/는'), '로보락은');
  assert.equal(josa('드리미', '은/는'), '드리미는');
});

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

test('새 주만 받고, 실패해도 지난 자료를 지우지 않는다', async () => {
  const dir = pathToFileURL(`${await mkdtemp(`${tmpdir()}/genrank-`)}/`);
  const weeksDir = new URL('weeks/', dir);
  const calls = [];
  let down = false;
  const client = { get: async (path, params) => {
    calls.push(path);
    if (down) throw new GenRankError(503, 'UNAVAILABLE', '쉬는 중');
    if (path === '/runs') return { body: { runs: [{ week_start: '2026-12-27', status: 'running' }, { week_start: '2026-12-20', status: 'completed', scope: 'national' }] } };
    if (params.week === '2026-12-13') throw new GenRankError(404, 'WEEK_NOT_MEASURED', '없음');
    return { body: { ...sample, week_start: params.week } };
  } };
  const run = () => update({ client, dir, weeksDir, keep: 2, log: () => {} });

  assert.equal((await run()).ok, true);
  assert.deepEqual(await readdir(weeksDir), ['2026-12-20.json']);
  assert.equal(calls.length, 3);
  assert.equal((await run()).ok, true);
  assert.equal(calls.length, 4, '새 주가 없으면 한 번만 부른다');

  down = true;
  const bad = await run();
  assert.equal(bad.ok, false);
  assert.equal(bad.code, 'UNAVAILABLE');
  assert.equal(bad.week, '2026-12-20');
  assert.deepEqual(await readdir(weeksDir), ['2026-12-20.json']);
});

test('제품 이름 목록이 응답 바깥쪽에 있어도 읽는다', () => {
  const moved = structuredClone(sample);
  moved.entities = moved.cells_4w.entities;
  delete moved.cells_4w.entities;
  for (const r of moved.responses) r.entities = [];
  assert.deepEqual(toWeek(moved).entities.map((e) => [e.slug, e.mentions]), [['roborock-test', 4], ['samsung-test', 2]]);
});

test('제품 이름에서 브랜드를 찾는다', () => {
  const id = (name) => brandOf(name, data.brands)?.id;
  assert.equal(id('드리미 Qrevo 시리즈'), 'dreame');
  assert.equal(id('로보락 Qrevo L Pro'), 'roborock');
  assert.equal(id('S10 MaxV Slim'), 'roborock');
  assert.equal(id('에브리봇 Q11 프레스티지'), 'everybot');
  assert.equal(id('쿠쿠 파워클론 로봇청소기'), undefined);
});
