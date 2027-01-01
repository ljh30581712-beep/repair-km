// 벽 너머 보기: 고치는 곳이 어느 쪽에 있고 휴대폰이 지금 어느 쪽을 보는지 계산해서 표지판을 세운다.
// 화면을 미리 만들 때(Node)와 브라우저에서 같이 쓴다.
import { esc, goUrl, kmParts, kmText } from './sign.js';

const RAD = Math.PI / 180;
export const VIEW = 60; // 화면 폭에 들어오는 각도
export const round = (deg) => ((deg % 360) + 360) % 360;
// 지금 보는 쪽에서 얼마나 더 돌아야 하는지. 오른쪽이 +, 왼쪽이 -
export const gap = (to, heading) => (((to - heading) % 360) + 540) % 360 - 180;
export const xOf = (to, heading, view = VIEW) => 50 + (gap(to, heading) / view) * 100;

// a에서 b를 볼 때의 방위. 북쪽이 0도, 동쪽이 90도
export function bearing(a, b) {
  const dLo = (b.lo - a.lo) * RAD;
  const y = Math.sin(dLo) * Math.cos(b.la * RAD);
  const x = Math.cos(a.la * RAD) * Math.sin(b.la * RAD) - Math.sin(a.la * RAD) * Math.cos(b.la * RAD) * Math.cos(dLo);
  return round(Math.atan2(y, x) / RAD);
}
const SIDES = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
export const side = (deg) => `${SIDES[Math.round(round(deg) / 45) % 8]}쪽`;

// 나침반의 북쪽은 진짜 북쪽보다 서쪽으로 8~9도 치우쳐 있다. 세계 자기장 모델(WMM2025)의 2027년 값에 맞춘 식이다.
export const declination = ({ la, lo }) => -8.755 - 0.291 * (la - 36.5) - 0.058 * (lo - 127.5);

// 휴대폰이 기운 각도에서 뒷면 카메라가 보는 쪽(heading)과 높이(up)를 구한다. 눕혀 들었으면 휴대폰 위쪽이 가리키는 쪽으로 본다.
export function facing({ alpha, beta, gamma }, screenAngle = 0) {
  const [a, b, g] = [alpha, beta, gamma].map((v) => (v ?? 0) * RAD);
  const up = Math.asin(-Math.cos(b) * Math.cos(g)) / RAD; // 똑바로 세우면 0, 눕히면 -90
  const east = -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g);
  const north = -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g);
  const heading = up > -55 ? Math.atan2(east, north) / RAD : Math.atan2(-Math.cos(b) * Math.sin(a), Math.cos(b) * Math.cos(a)) / RAD + screenAngle;
  return { heading: round(heading), up };
}

// 같은 곳에 맡기는 브랜드는 표지판 하나에 적는다. list: [{ row, hit }]
export function group(from, list) {
  const out = new Map();
  for (const { row, hit } of list) {
    const key = `${hit.place.la},${hit.place.lo}`;
    if (!out.has(key)) out.set(key, { place: hit.place, km: hit.km, sea: hit.sea, to: bearing(from, hit.place), rows: [] });
    out.get(key).rows.push(row);
  }
  return [...out.values()].sort((a, b) => a.km - b.km);
}

/* 표지판 세우기: 가까운 곳은 크고 낮게, 먼 곳은 작고 지평선 가까이. 숫자는 그림 바닥에서 잰 px */
const KIND = {
  close: { most: 10, low: 104, tall: 66, name: 19, num: 34 },
  mid: { most: 50, low: 138, tall: 54, name: 17, num: 26 },
  away: { most: Infinity, low: 172, tall: 44, name: 15, num: 20 },
};
const kindOf = (km) => Object.keys(KIND).find((k) => km <= KIND[k].most);
const wide = (s, px) => [...s].reduce((n, c) => n + (/[가-힣]/.test(c) ? px : px * 0.6), 0);
export const nameOf = (post) => post.rows.map((r) => r.name).join(', ');

// 비슷한 쪽에 있는 표지판은 위로 쌓는다. ppd: 1도가 화면에서 몇 px인지
export function stand(posts, ppd = 6.5) {
  const done = [];
  return posts.map((p) => {
    const kind = kindOf(p.km);
    const k = KIND[kind];
    const [n, unit] = kmParts(p.km);
    const width = 34 + (kind === 'away' ? wide(nameOf(p), k.name) : Math.max(wide(nameOf(p), k.name), wide(p.place.label, 14))) + wide(n, k.num) + wide(unit, 15);
    let low = k.low;
    for (let moved = true; moved;) {
      moved = false;
      for (const q of done) {
        if (Math.abs(gap(p.to, q.to)) * ppd < (width + q.width) / 2 + 6 && low < q.low + q.tall + 6 && q.low < low + k.tall + 6) { low = q.low + q.tall + 6; moved = true; }
      }
    }
    const post = { ...p, kind, width, low, tall: k.tall };
    done.push(post);
    return post;
  });
}

// 지평선에 적는 도시. 20km 안이거나 서로 겹치는 이름은 뺀다.
export const CITIES = [['서울', 37.566, 126.978], ['부산', 35.18, 129.075], ['대구', 35.871, 128.601], ['대전', 36.35, 127.385], ['광주', 35.16, 126.853],
  ['제주', 33.5, 126.531], ['강릉', 37.752, 128.876], ['인천', 37.456, 126.705], ['울산', 35.538, 129.311], ['전주', 35.824, 127.148], ['안동', 36.568, 128.729], ['춘천', 37.881, 127.73]]
  .map(([name, la, lo]) => ({ name, la, lo }));
export function cities(from) {
  const out = [];
  for (const c of CITIES) {
    if (Math.hypot((c.la - from.la) * 111, (c.lo - from.lo) * 89) < 20) continue;
    const to = bearing(from, c);
    if (!out.some((o) => Math.abs(gap(o.to, to)) < 9)) out.push({ name: c.name, to });
  }
  return out;
}

const at = (to, heading) => { const x = xOf(to, heading); return `data-to="${to.toFixed(1)}" style="--x:${x.toFixed(1)}"${x < -45 || x > 145 ? ' hidden' : ''}`; };

export function boardHtml(post, i, heading) {
  const [n, unit] = kmParts(post.km);
  const x = xOf(post.to, heading);
  return `<li class="gantry ${post.kind}" data-i="${i}" data-to="${post.to.toFixed(1)}" style="--x:${x.toFixed(1)};--low:${post.low}px;z-index:${20 - i}"${x < -45 || x > 145 ? ' hidden' : ''}><button type="button" class="board" aria-label="${esc(nameOf(post))}, ${side(post.to)}으로 ${kmText(post.km)}"><span class="to"><b>${esc(nameOf(post))}</b>${post.kind === 'away' ? '' : `<small>${esc(post.place.label)}</small>`}</span><span class="num">${n}<small>${unit}</small></span></button><i></i><i></i></li>`;
}

// 맨 위의 방위 줄. 휴대폰을 위아래로 기울여도 제자리에 있다.
export const rulerHtml = (heading) => `<ol class="ruler" aria-hidden="true">${SIDES.map((s, i) => `<li ${at(i * 45, heading)}>${s}</li>`).join('')}</ol>`;
// 표지판이 많이 쌓이면 그림을 그만큼 높인다(px).
export const highOf = (posts) => Math.max(0, ...posts.map((p) => p.low + p.tall)) + 44;

// 그림 한 장: 언덕, 도시, 고치는 곳마다 난 길, 표지판
export function sceneHtml({ from, posts, heading }) {
  const roads = posts.filter((p, i) => !posts.slice(0, i).some((q) => Math.abs(gap(p.to, q.to)) < 6));
  return `<div class="hills" style="--pan:${(((heading - VIEW / 2) / (360 - VIEW)) * 100).toFixed(2)}"></div><div class="land"></div>
<ol class="cities" aria-hidden="true">${cities(from).map((c) => `<li ${at(c.to, heading)}>${c.name}</li>`).join('')}</ol>
<ol class="lanes" aria-hidden="true">${roads.map((p) => `<li ${at(p.to, heading)}><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M49 0h2l49 100H0z"/><path class="dash" d="M49.7 12h.6l.5 10h-1.6zM49 32h2l.9 16h-3.8zM47.8 60h4.4l1.6 28h-7.6z"/></svg></li>`).join('')}</ol>
<ol class="gantries">${posts.map((p, i) => boardHtml(p, i, heading)).join('')}</ol>`;
}

// 지금 보고 있는 표지판 아래에 적는 말과 단추
export function aimHtml(post, { product, wayHref, entityHref }) {
  const [row] = post.rows;
  const tel = post.place.tel || row.phone;
  return `<h2>${esc(nameOf(post))}: ${side(post.to)}으로 ${kmText(post.km)}${post.sea ? ', 바다 건너' : ''}</h2>
<p>${esc(post.place.name)}<br>${esc(post.place.addr)}</p>
<div class="btns">${tel ? `<a class="btn main" href="tel:${esc(tel)}">전화하기</a>` : ''}<a class="btn" href="${esc(goUrl(post.place, row.rough))}">길찾기</a><a class="btn" href="${esc(wayHref(row))}">엄지로 가 보기</a></div>
<p class="src">${post.rows.map((r) => `<a href="${esc(entityHref(r))}">GenRank.com ${esc(r.name)} 제품 페이지: 답 ${product.total}개 중 ${r.count}개</a>`).join('<br>')}</p>`;
}

// 고를 수 있는 표지판 목록. 자바스크립트가 없어도 어느 쪽 몇 km인지 읽을 수 있다.
export const waysHtml = (posts, now) => posts.map((p, i) => `<li><button type="button" data-go="${i}"${i === now ? ' aria-pressed="true"' : ''}><b>${esc(nameOf(p))}</b><span>${side(p.to)} ${kmText(p.km)}</span></button></li>`).join('');
