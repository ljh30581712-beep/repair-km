// 고치러 가는 길을 1km에 1cm로 그린다. 화면을 미리 만들 때(Node)와 브라우저에서 같이 쓴다.
import { esc, goUrl, kmText } from './sign.js';

const RAD = Math.PI / 180;
const SEA = 13; // 제일 가까운 동네가 이보다 멀면(km) 바다 위로 본다. 땅에서는 11km를 넘는 자리가 없었다.
const BRUSH = 3; // 이보다 짧게(km) 스친 시·군·구는 적지 않는다

// 직선을 1km마다 끊고, 그 자리에서 제일 가까운 동네의 시·군·구를 적는다. towns: [{ la, lo, area }]
export function passing(from, to, km, towns) {
  const n = Math.max(1, Math.round(km));
  const shrink = Math.cos(((from.la + to.la) / 2) * RAD);
  const parts = [];
  for (let i = 0; i <= n; i += 1) {
    const la = from.la + ((to.la - from.la) * i) / n;
    const lo = from.lo + ((to.lo - from.lo) * i) / n;
    let near = null;
    let min = Infinity;
    for (const t of towns) {
      const x = (t.lo - lo) * shrink;
      const y = t.la - la;
      const d = x * x + y * y;
      if (d < min) { min = d; near = t; }
    }
    const area = Math.sqrt(min) * 111.2 > SEA ? '바다' : near.area;
    if (parts.at(-1)?.area === area) parts.at(-1).n += 1;
    else parts.push({ at: i, area, n: 1 });
  }
  const kept = parts.filter((p, i) => i === 0 || i === parts.length - 1 || p.n >= BRUSH);
  return kept.filter((p, i) => i === 0 || p.area !== kept[i - 1].area).map(({ at, area }) => ({ at, area }));
}

// 위에서 내려다본 차. 지붕에 고칠 제품을 담은 상자를 실었다.
const CAR = `<svg viewBox="0 0 72 124" width="72" height="124"><g fill="#16201d"><rect x="1" y="18" width="12" height="25" rx="5"/><rect x="59" y="18" width="12" height="25" rx="5"/><rect x="1" y="82" width="12" height="25" rx="5"/><rect x="59" y="82" width="12" height="25" rx="5"/></g>
<rect x="8" y="4" width="56" height="116" rx="17" fill="#f2b705" stroke="#16201d" stroke-width="3.5"/>
<path d="M16 22q20-9 40 0l-4 10H20z" fill="#2b302f"/><path d="M14 90q22 11 44 0l-5-13H19z" fill="#2b302f"/>
<rect x="17" y="36" width="38" height="37" rx="2" fill="#fff" stroke="#16201d" stroke-width="3"/><path d="M36 37.5v34" stroke="#b3bfbb" stroke-width="9"/>
<path d="M15 111h11M46 111h11" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>`;

// 첫 화면 길 위의 차. 같은 차를 옆으로 눕혔다.
export const TRIP_CAR = `<svg class="ride" viewBox="0 0 124 72" width="78" height="45" aria-hidden="true"><g transform="matrix(0 1 -1 0 124 0) rotate(180 36 62)">${CAR.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g></svg>`;

const sign = (at, name, note, cls = '') => `<li${cls ? ` class="${cls}"` : ''} style="--at:${at}"><b>${esc(name)}</b><span>${esc(note)}</span></li>`;

// 어디까지 가 볼지: 50km 넘는 브랜드 가운데 AI가 제일 많이 추천한 곳, 없으면 제일 먼 곳. list: [{ row, hit }]
export function pickFar(list) {
  const own = list.filter((x) => !x.row.via);
  const by = (f) => [...own].sort((a, b) => f(b) - f(a))[0];
  return own.some((x) => x.hit.km > 50) ? own.filter((x) => x.hit.km > 50).sort((a, b) => b.row.count - a.row.count || b.hit.km - a.hit.km)[0] : by((x) => x.hit.km);
}

// 같은 제품의 다른 브랜드가 먼저 도착하는 자리. 1.5km 안에 모인 곳은 한 표지에 적는다.
export function stops(list, go) {
  const out = [];
  for (const x of list.filter((l) => l !== go && l.hit.km < go.hit.km - 3).sort((a, b) => a.hit.km - b.hit.km)) {
    const last = out.at(-1);
    if (last && x.hit.km - last.at < 1.5) last.names.push(x.row.name); else out.push({ at: x.hit.km, names: [x.row.name] });
  }
  return out;
}

// 길 위에 세울 표지. 처음과 끝, 새로 들어서는 시·군·구, 다른 브랜드가 도착하는 자리, 절반, 10km마다 이정표.
export function roadHtml({ km, marks, start, goal, others = [] }) {
  const taken = [0, km];
  const free = (at, room = 2.6) => { if (taken.some((t) => Math.abs(t - at) < room)) return false; taken.push(at); return true; };
  const early = others.filter((o) => free(o.at, 1.4));
  const half = Math.round(km / 2);
  const inside = [
    ...early.map((o) => [o.at, sign(o.at.toFixed(1), o.names.join(', '), '여기서 도착', 'other')]),
    ...marks.slice(1).filter((m) => free(m.at)).map((m) => [m.at, sign(m.at, m.area, m.area === '바다' ? '배나 비행기로 건넘' : `${m.at}km`)]),
  ];
  if (km > 40 && free(half)) inside.push([half, sign(half, '절반 왔습니다', `${half}km`, 'half')]);
  const posts = Array.from({ length: Math.floor(km / 10) }, (_, i) => (i + 1) * 10).filter((k) => km - k > 2);
  return `<ol class="marks">${sign(0, start, '출발', 'start')}${inside.sort((a, b) => a[0] - b[0]).map((x) => x[1]).join('')}${sign(km.toFixed(1), goal, '도착', 'goal')}</ol>
<ol class="posts-km" aria-hidden="true">${posts.map((k) => `<li style="--at:${k}">${k}</li>`).join('')}</ol>
<div class="car" aria-hidden="true">${CAR}</div>`;
}

// 1km는 1cm. 1km가 안 되면 1cm 안이라고 적는다.
export const cmText = (km) => (km < 1 ? '1cm 안' : `${Math.round(km).toLocaleString('ko-KR')}cm`);

// 같은 제품을 만드는 다른 브랜드까지의 길. 막대도 1km에 1cm다.
export const barsHtml = (list, href) => `<ol class="bars">${list.map((x) => `<li${x.now ? ' class="now"' : ''}><a href="${esc(href(x))}"><b>${esc(x.name)}</b> <span>${esc(x.label)}${x.via ? ' 접수' : ''} ${kmText(x.km)}</span></a><i style="--km:${Math.max(0.3, x.km).toFixed(1)}"></i></li>`).join('')}</ol>`;

// 맡기러 갔다가 돌아오고, 찾으러 다시 갔다 오는 거리
export const fourTimes = (km) => (Math.round(km) * 4).toLocaleString('ko-KR');

// 도착해서 할 일
export function arriveHtml({ row, hit, from, brandUrl }) {
  const { place, km, sea } = hit;
  const tel = place.tel || row.phone;
  const more = row.via ? '하이마트는 접수만 받고 다른 곳에서 고쳐 돌려줍니다.'
    : row.send ? '택배로도 받는 브랜드입니다. 먼저 전화해서 보내는 방법을 물어보세요.'
      : row.also ? '기사님이 집으로도 오는 제품입니다. 먼저 출장을 신청해 보세요.' : '';
  return `<h2>${esc(place.label)}에 도착했습니다</h2>
<p><b>${esc(place.name)}</b><br>${esc(place.addr)}</p>
<p>${esc(from)}에서 ${kmText(km)}입니다.${km >= 5 ? ` 맡기고 돌아왔다가 찾으러 다시 가면 모두 ${fourTimes(km)}km를 다닙니다.` : ''}${sea ? ' 바다도 건너야 합니다.' : ''}${more ? ` ${more}` : ''}</p>
<div class="btns">${tel ? `<a class="btn main" href="tel:${esc(tel)}">전화하기</a>` : ''}<a class="btn" href="${esc(goUrl(place, row.rough))}">길찾기</a><button type="button" class="btn" id="way-share">이 길 보내기</button></div>
<p class="said" role="status"></p>
<p><a href="${esc(brandUrl)}">${esc(row.name)}에 맡기는 방법 자세히 보기</a></p>`;
}
