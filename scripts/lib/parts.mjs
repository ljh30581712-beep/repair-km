// 여러 화면에서 같이 쓰는 조각
import { entityUrl, esc, longDate, questionUrl, shortDate } from './html.mjs';
import { showKm } from './geo.mjs';
import { modelName, reach } from './model.mjs';
import { repairCount } from './week.mjs';

export const STATE = {
  yes: ['됩니다', 'yes'], cond: ['조건 있음', ''], call: ['전화로 확인', ''],
  none: ['없습니다', 'unknown'], unknown: ['못 찾음', 'unknown'],
};
const WAY = {
  come: ['집으로 부르기', 'M27 43 V22 a7 7 0 0 0 -7 -7 H6 M15 4 L4 15 L15 26'],
  drop: ['맡기고 오기', 'M27 43 V17 a9 9 0 0 0 -18 0 V31 M1 23 L9 32 L17 23'],
  go: ['직접 들고 가기', 'M18 43 V8 M7 19 L18 7 L29 19'],
  send: ['택배로 보내기', 'M9 43 V22 a7 7 0 0 1 7 -7 H30 M21 4 L32 15 L21 26'],
};

export const far = (r) => {
  if (r.km == null) return `<span class="tag">${esc(r.text)}</span>`;
  const { n, unit } = showKm(r.km);
  return `<span class="place">${esc(r.place.label)}${r.sea ? '(바다 건너)' : ''}</span><span class="num">${n}</span><span class="unit">${unit}</span>`;
};

export function sign({ ctx, region, town, groups, href, example }) {
  const rows = groups.filter((g) => g.brand.centers.kind !== 'todo').map((g, i) => {
    const r = reach(town, region, g.brand);
    return `<li class="row" data-brand="${r.km == null ? '' : g.brand.id}">
<span class="shield"><span class="sr">AI 답에 많이 나온 순서 </span>${i + 1}</span>
<div class="who"><a href="${href(`brand/${g.brand.id}`)}?d=${town.code}"><b>${esc(g.brand.name)}</b><small>${esc(modelName(g.top, g.brand))}</small></a></div>
<div class="far">${far(r)}</div>
<div class="under"><span>${esc(g.brand.signNote ?? '')}</span><a href="${entityUrl(g.top.slug)}" title="GenRank.com에서 보기">AI 답 ${ctx.week.trials}개 중 ${g.top.mentions}개</a></div>
</li>`;
  }).join('\n');
  return `<div>
<div class="sign"><div class="sign-in">
<div class="sign-top"><strong>${example ? '예시: ' : ''}<span data-town-name>${esc(town.name)}</span>에서 고치러 가는 길</strong><span>직선거리</span></div>
<ol>${rows}</ol>
</div></div>
<div class="posts" aria-hidden="true"><i></i><i></i></div>
${plate({ ctx, href })}
</div>`;
}

export function plate({ ctx, href }) {
  const n = repairCount(ctx.week);
  const saidOnly = n.said - n.where;
  const told = n.where === 0
    ? `이번 주 AI 답 ${n.total}개 중에 고장 나면 어디에 맡기는지 알려 준 답은 없었습니다.`
    : `이번 주 AI 답 ${n.total}개 중 ${n.where}개만 고장 나면 어디에 맡기는지 알려 줬습니다.`;
  return `<div class="plate"><b>${n.where}<small>/${n.total}</small></b><p>${told} ${saidOnly > 0 ? `A/S라는 말만 나온 답은 ${saidOnly}개입니다. ` : ''}<a href="${href('ai-answers')}">답마다 확인하기</a></p></div>`;
}

export function source({ ctx }) {
  if (!ctx.week) return '<p class="src">출처: GenRank.com</p>';
  return `<p class="src">출처: <a href="${questionUrl(ctx.week.question.slug)}">GenRank.com</a>, ${longDate(ctx.week.week)} 주. 순서는 최근 4주 AI 답에 이름이 나온 횟수이고, GenRank.com 순위와 다를 수 있습니다. 거리는 동네 한가운데에서 잰 직선거리입니다.</p>`;
}

export function others({ groups, rest }) {
  const names = groups.filter((g) => g.brand.centers.kind === 'todo').map((g) => `<a href="${entityUrl(g.top.slug)}">${esc(g.brand.name)}</a>`);
  const more = rest.slice(0, 6).map((e) => `<a href="${entityUrl(e.slug)}">${esc(e.name)}</a>`);
  const all = [...names, ...more];
  return all.length ? `<p class="small">AI 답에 나왔지만 고치는 곳을 아직 조사하지 못한 제품: ${all.join(', ')}</p>` : '';
}

export const finder = ({ goto = '', id = 'town-input', label = '우리 동네', first = '' }) => `<form class="find" ${goto ? `data-goto="${goto}"` : ''} role="search">
<label for="${id}">${label}</label>
<div class="field"><input id="${id}" type="text" autocomplete="off" enterkeyhint="search" placeholder="예: 홍성읍, 판교동" value="${esc(first)}" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="${id}-list"><button type="submit">거리 재기</button></div>
<ul class="hits" id="${id}-list" role="listbox" aria-label="동네 이름" hidden></ul>
<div class="state" role="status" hidden></div>
</form>`;

export const ways = (brand) => `<ul class="road">${brand.ways.map((w) => {
  const [name, path] = WAY[w.kind];
  const [text, cls] = STATE[w.state];
  const cite = w.src.map((i) => brand.sources[i]).map((s) => `<a href="${esc(s.url)}">${esc(s.label)}</a> (${Number(s.date.slice(0, 4))}. ${Number(s.date.slice(5, 7))}. ${Number(s.date.slice(8, 10))}.)`).join(', ');
  return `<li><svg width="36" height="44" viewBox="0 0 36 44" aria-hidden="true"><path d="${path}" fill="none" stroke="#fff" stroke-width="5"/></svg><div><div class="way-top"><h3>${name}</h3><span class="lamp ${cls}">${text}</span></div><p>${esc(w.text.replace('{n}', brand.places.length))}</p>${cite ? `<p class="cite">근거: ${cite}</p>` : ''}</div></li>`;
}).join('')}</ul>`;

// 시군구마다 점 하나. 50km가 넘으면 노란 큰 점.
const X = (lo) => (lo - 125.4) * 0.81 * 62;
const Y = (la) => (38.7 - la) * 62;
export const landShape = (rings) => `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="land" viewBox="0 0 284 352"><path fill="#c6d0cc" d="${rings.map((r) => `M${r.map(([lo, la]) => `${X(lo).toFixed(1)} ${Y(la).toFixed(1)}`).join('L')}z`).join('')}"/></symbol></svg>`;

export function dotMap({ regions, brand, limit = 50 }) {
  const dots = regions.map((r) => ({ r, km: reach(r.repTown, r, brand).km }));
  const over = dots.filter((d) => d.km > limit);
  const c = (d, rad, cls) => `<circle cx="${X(d.r.repTown.lo).toFixed(1)}" cy="${Y(d.r.repTown.la).toFixed(1)}" r="${rad}" ${cls}/>`;
  const h = brand.places.map((p) => `M${(X(p.lo) - 3).toFixed(1)} ${(Y(p.la) - 3).toFixed(1)}h6v6h-6z`).join('');
  const svg = `<svg viewBox="0 0 284 352" role="img" aria-label="${esc(brand.name)} 수리센터까지 ${limit}km가 넘는 시군구 ${over.length}곳을 노란 점으로 표시한 지도"><use href="#land" width="284" height="352"/><g fill="#0b6a4a">${dots.filter((d) => d.km <= limit).map((d) => c(d, 2.6, '')).join('')}</g><g fill="#f2b705" stroke="#16201d" stroke-width="1.2">${over.map((d) => c(d, 4.6, '')).join('')}</g><path d="${h}" fill="#fff" stroke="#16201d" stroke-width="1.4"/></svg>`;
  return { svg, over: over.length, dots };
}
export const mapKey = '<p class="key"><span><svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="4.6" fill="#f2b705" stroke="#16201d" stroke-width="1.2"/></svg>수리센터까지 50km 넘는 시·군·구</span><span><svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="3" fill="#0b6a4a"/></svg>50km 안</span><span><svg width="12" height="12" aria-hidden="true"><path d="M2.5 2.5h7v7h-7z" fill="#fff" stroke="#16201d" stroke-width="1.4"/></svg>수리센터</span></p>';

export const weekLabel = (week) => (week ? `${shortDate(week.week)} 주 자료` : '자료 받는 중');
