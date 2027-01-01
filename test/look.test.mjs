// 벽 너머 보기: 방향 계산, 휴대폰이 보는 쪽, 표지판 세우기
import assert from 'node:assert/strict';
import test from 'node:test';
import { fix, loadAll, reach, rows } from '../scripts/lib/model.mjs';
import { aimHtml, bearing, cities, declination, facing, gap, group, highOf, sceneHtml, side, stand, xOf } from '../src/look.js';
import { emptyHtml, staleText } from '../src/sign.js';

const data = await loadAll();
const region = (area) => data.regions.find((r) => r.area === area);
const product = (id) => data.products.find((p) => p.id === id);
const listOf = (area, pid) => { const r = region(area); return rows(product(pid)).filter((x) => x.state === 'km').map((row) => ({ row, hit: reach(r.repTown, area, row, data.brands) })); };
const near = (a, b, by) => assert.ok(Math.abs(gap(a, b)) <= by, `${a} ${b}`);

test('두 곳 사이의 방향을 북쪽부터 시계 방향으로 잰다', () => {
  const seoul = { la: 37.566, lo: 126.978 };
  near(bearing(seoul, { la: 35.18, lo: 129.075 }), 144, 2); // 부산은 남동쪽
  near(bearing(seoul, { la: 38.5, lo: 126.978 }), 0, 0.01);
  near(bearing(seoul, { la: 37.566, lo: 128 }), 90, 1);
  assert.deepEqual([0, 44, 46, 180, 265, 359].map(side), ['북쪽', '북동쪽', '북동쪽', '남쪽', '서쪽', '북쪽']);
  assert.equal(side(bearing(region('강원 강릉시').repTown, { la: 37.55, lo: 127.15 })), '서쪽');
});

test('얼마나 더 돌아야 하는지는 가까운 쪽으로 센다', () => {
  assert.deepEqual([gap(10, 350), gap(350, 10), gap(180, 0), gap(90, 90)], [20, -20, -180, 0]);
  assert.equal(xOf(265, 265), 50);
  assert.equal(xOf(295, 265), 100, '60도가 화면 폭이므로 30도 오른쪽은 오른쪽 끝');
});

test('나침반의 북쪽과 진짜 북쪽의 차이를 세계 자기장 모델 값대로 고친다', () => {
  for (const [la, lo, d] of [[37.5663, 126.9779, -9.03], [37.7519, 128.8761, -9.22], [36.6013, 126.6608, -8.72], [35.1798, 129.075, -8.48], [33.4996, 126.5312, -7.83]]) {
    assert.ok(Math.abs(declination({ la, lo }) - d) < 0.05, `${la} ${declination({ la, lo })}`);
  }
});

test('휴대폰을 세워 들면 뒷면 카메라 쪽, 눕히면 위쪽이 가리키는 쪽을 본다', () => {
  for (const [alpha, want] of [[0, 0], [270, 90], [180, 180], [90, 270]]) {
    near(facing({ alpha, beta: 90, gamma: 0 }).heading, want, 0.01);
    near(facing({ alpha, beta: 60, gamma: 0 }).heading, want, 0.01);
    near(facing({ alpha, beta: 5, gamma: 0 }).heading, want, 0.01);
  }
  assert.ok(Math.abs(facing({ alpha: 0, beta: 90, gamma: 0 }).up) < 0.01);
  assert.ok(Math.abs(facing({ alpha: 0, beta: 70, gamma: 0 }).up + 20) < 0.01, '20도 숙이면 -20');
  near(facing({ alpha: 0, beta: 0, gamma: 0 }, 90).heading, 90, 0.01); // 가로로 눕힌 휴대폰
  near(facing({ alpha: 0, beta: 0, gamma: -90 }).heading, 90, 0.01); // 가로로 세운 휴대폰
});

test('같은 곳에 맡기는 브랜드는 표지판 하나에 모은다', () => {
  const list = listOf('강원 강릉시', 'robot-vacuum');
  const posts = group(region('강원 강릉시').repTown, list);
  assert.equal(posts.reduce((n, p) => n + p.rows.length, 0), list.length);
  assert.equal(new Set(posts.map((p) => `${p.place.la},${p.place.lo}`)).size, posts.length);
  assert.ok(posts.every((p, i) => i === 0 || p.km >= posts[i - 1].km));
});

test('어느 동네, 어느 제품에서도 표지판끼리 겹치지 않는다', () => {
  for (const area of ['강원 강릉시', '충남 홍성군', '전남광주 해남군', '부산 해운대구', '제주 제주시', '경북 울릉군']) {
    for (const p of data.products) {
      const list = listOf(area, p.id);
      const posts = stand(group(region(area).repTown, list));
      for (const [i, a] of posts.entries()) {
        for (const b of posts.slice(i + 1)) {
          const aside = Math.abs(gap(a.to, b.to)) * 6.5 >= (a.width + b.width) / 2;
          assert.ok(aside || a.low >= b.low + b.tall || b.low >= a.low + a.tall, `${area} ${p.id} ${a.place.name} / ${b.place.name}`);
        }
      }
      assert.ok(highOf(posts) < 560, `${area} ${p.id} ${highOf(posts)}`);
    }
  }
});

test('자바스크립트 없이도 그림에 표지판과 거리, 할 일이 들어 있다', () => {
  const { repTown, area } = region('강원 강릉시');
  const p = { ...product('robot-vacuum'), rows: rows(product('robot-vacuum')) };
  const posts = stand(group(repTown, listOf(area, p.id)));
  const html = sceneHtml({ from: { ...repTown, area }, posts, heading: posts.at(-1).to });
  for (const x of posts) assert.ok(html.includes(x.rows[0].name), x.rows[0].name);
  const say = aimHtml(posts[0], { product: p, wayHref: () => '#', entityHref: () => 'https://www.genrank.com/ko-kr/e/x' });
  assert.match(say, /map\.kakao\.com/);
  assert.match(say, /GenRank\.com [^<]+ 제품 페이지: 답 \d+개 중 \d+개/);
  assert.ok(!cities(repTown).some((c) => c.name === '강릉'), '지금 있는 도시는 적지 않는다');
});

test('빈 결과와 자료 오류는 화면에서 알린다', () => {
  assert.match(emptyHtml('믹서기', 'https://www.genrank.com/ko-kr/q/x'), /브랜드를 찾지 못했습니다.*GenRank\.com에서 원래 답 보기/);
  assert.equal(staleText('12월 31일 06:20', '12월 27일'), '12월 31일 06:20에 새 자료를 받지 못해 12월 27일 주 자료를 보여 줍니다. 몇 시간 뒤에 다시 받습니다.');
  assert.equal(fix({ name: '없는 회사', places: [] }, 'tv').state, 'none');
});
