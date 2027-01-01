// 여러 화면에서 같이 쓰는 조각
import { goalOf, MEGAPHONE, timeHtml, timeText, yellText } from '../../src/shout.js';
import { distance, emptyHtml, headHtml, josa, rowHtml } from '../../src/sign.js';
import { pickFar, TRIP_CAR } from '../../src/way.js';
import { kmText } from './geo.mjs';
import { entityUrl, esc, GENRANK, jsonFor, longDate, questionUrl, shortDate } from './html.mjs';
import { reach } from './model.mjs';
import { repairCount } from './week.mjs';

export const fullName = (p) => (p.also ? `${p.name}(${p.also})` : p.name);

const posts = '<div class="posts" aria-hidden="true"><i></i><i></i></div>';
export const board = ({ top, body, id = '' }) => `<div class="sign"${id ? ` id="${id}"` : ''}><div class="sign-in">
<div class="sign-top">${top}</div>
<ol>${body}</ol>
</div></div>
${posts}`;

export function productSign({ ctx, product, rows, town, area, href, example }) {
  const body = rows.map((row, i) => rowHtml(row, i, {
    hit: reach(town, area, row, ctx.brands), total: product.total,
    brandHref: (r) => `${href(`brand/${r.id}`)}?d=${town.code}`, entityHref: (r) => entityUrl(r.slug),
    wayHref: (r) => wayHref(href, product.id, r.id, town.code),
  })).join('\n') || emptyHtml(product.name, questionUrl(product.q));
  return board({ id: 'sign', top: headHtml({ town: town.name, name: product.name, rows, example }), body });
}

export const wayHref = (href, p, b, d) => `${href('way')}?p=${p}&b=${b}&d=${d}`;

// 표지판이 서 있는 길. 누르면 제일 먼 브랜드까지 엄지로 가 본다.
export function trip({ ctx, product, rows, town, area, href }) {
  const far = pickFar(rows.filter((r) => r.state === 'km').map((row) => ({ row, hit: reach(town, area, row, ctx.brands) })));
  if (!far || far.hit.km < 1) return '';
  return `<a id="trip" class="trip" href="${wayHref(href, product.id, far.row.id, town.code)}">${TRIP_CAR}<span><b>${esc(far.row.name)}까지 ${kmText(far.hit.km)}</b><small>1km를 1cm로 그린 길, 엄지로 가 보기</small></span></a>`;
}

// 첫 화면과 제품 화면에서 '외쳐 보기'와 '벽 너머 보기'로 들어가는 문 두 개. 찾아갈 곳이 있는 제품에만 나온다.
const PHONE = '<svg viewBox="0 0 40 60" width="30" height="45" aria-hidden="true"><rect x="1.5" y="1.5" width="37" height="57" rx="6" fill="#dfe5e3" stroke="#fff" stroke-width="3"/><path d="M3 38h34v17a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="#cfd6d3"/><path d="M19 38h2l12 20H7z" fill="#2b302f"/><path d="M9 27v13M31 27v13" stroke="#84928d" stroke-width="2.4"/><rect x="6" y="13" width="28" height="15" rx="2.5" fill="#0b6a4a"/><rect x="7.8" y="14.8" width="24.4" height="11.4" rx="1.4" fill="none" stroke="#fff" stroke-width="1.2"/><path d="M11 20.5h9M23 20.5h6" stroke="#fff" stroke-width="2.6"/></svg>';
export const lookHref = (href, p, d) => `${href('look')}?p=${p}&d=${d}`;
export const shoutHref = (href, p, d) => `${href('shout')}?p=${p}&d=${d}`;
export const peek = ({ product, town, href }) => `<a id="peek" class="door" href="${lookHref(href, product.id, town.code)}">${PHONE}<span><b>벽 너머 보기</b><small>휴대폰을 돌리면 그쪽에 표지판</small></span></a>`;
export function doors({ ctx, product, rows, town, area, href }) {
  const far = goalOf(rows.filter((r) => r.state === 'km').map((row) => ({ row, hit: reach(town, area, row, ctx.brands) })));
  return `<div id="doors" class="doors"${far ? '' : ' hidden'}>
<a id="yell" class="door yell" href="${shoutHref(href, product.id, town.code)}">${MEGAPHONE}<span><b>외쳐 보기</b><small>${far ? esc(yellText(far)) : ''}</small></span></a>
${peek({ product, town, href })}
</div>`;
}

// 브라우저가 다른 동네로 바꿔 그릴 때 쓰는 자료
export const rowData = (product, rows) => ({ name: product.name, total: product.total, rows: rows.map((r) => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined && v !== false && v !== ''))) });
export const data = (id, value) => `<script type="application/json" id="${id}">${jsonFor(value)}</script>`;

export function plate({ product, href }) {
  const n = repairCount(product.weeks.slice(-4));
  const text = n.where === 0
    ? `최근 4주 AI 답 ${n.total}개 중에 고장 나면 어디에 맡기는지 알려 준 답은 없었습니다.`
    : `최근 4주 AI 답 ${n.total}개 중 ${n.where}개만 고장 나면 어디에 맡기는지 말했습니다.`;
  return `<div class="plate"><b>${n.where}<small>/${n.total}</small></b><p>${text} ${n.said ? `A/S라는 말이 나온 답은 ${n.said}개입니다. ` : 'A/S라는 말도 나오지 않았습니다. '}<a href="${href}">답마다 확인하기</a></p></div>`;
}

// GenRank.com 숫자가 나오는 자리마다 붙이는 출처. 어느 주 자료인지와 원래 질문 주소를 같이 적는다.
export const from = (week, { slug, span = ' 주까지 4주', more = '' } = {}) => `<p class="src">출처: <a href="${slug ? questionUrl(slug) : `${GENRANK}/ko-kr`}">GenRank.com</a>${week ? `, ${longDate(week)}${span}` : ''}${more}</p>`;

export function source(product) {
  if (!product.week) return from(null);
  return `<p class="src">"<span data-question-text>${esc(product.week.question.text)}</span>"라고 물은 AI 답 <span data-question-total>${product.total}</span>개: <a href="${questionUrl(product.week.question.slug)}" data-question>genrank.com/ko-kr/q/${esc(product.week.question.slug)}</a><br>브랜드와 순서, 제품 이름, 개수는 ${longDate(product.week.week)} 주까지 4주치 GenRank.com API 응답에서 셌고 GenRank.com 순위와 다를 수 있습니다. 고치는 곳은 브랜드 안내에서 옮겼습니다.</p>`;
}

export const others = (product) => {
  const shown = new Set(product.rows.map((r) => r.id));
  const small = product.ranked.filter((r) => !shown.has(r.brand.id)).map((r) => ({ slug: r.top.slug, name: r.brand.name }));
  const names = [...small, ...product.other.map((e) => ({ slug: e.slug, name: e.name }))].slice(0, 8);
  return names.length ? `<p class="small">적게 나온 이름: ${names.map((e) => `<a href="${entityUrl(e.slug)}">${esc(e.name)}</a>`).join(', ')}</p>` : '';
};

export const productOptions = (ctx, chosen) => ctx.groups.map((g) => `<optgroup label="${esc(g)}">${ctx.products.filter((p) => p.group === g).map((p) => `<option value="${p.id}"${p.id === chosen ? ' selected' : ''}>${esc(fullName(p))}</option>`).join('')}</optgroup>`).join('');

export const productPick = (ctx, chosen) => `<div class="pick"><label for="product">제품</label><select id="product" data-product>${productOptions(ctx, chosen)}</select></div>`;

export const finder = ({ goto = '', id = 'town-input', label = '우리 동네', before = '', button = '거리 재기' }) => `<form class="find" ${goto ? `data-goto="${goto}"` : ''} role="search">
${before}<div class="town"><div class="label"><label for="${id}">${label}</label><button type="button" class="here">지금 있는 곳으로</button></div>
<div class="field"><input id="${id}" type="text" autocomplete="off" enterkeyhint="search" placeholder="예: 홍성읍, 판교동" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="${id}-list"><button type="submit">${button}</button></div>
<ul class="hits" id="${id}-list" role="listbox" aria-label="동네 이름" hidden></ul>
<div class="state" role="status" hidden></div></div>
</form>`;

// 첫 화면: 제품과 동네를 한 줄에 놓는다. 고르면 쪽을 옮기지 않고 위의 지도와 아래 표지판이 그 자리에서 바뀐다.
export const picks = (ctx, chosen) => `<form class="find picks" data-goto="self" role="search">
${productPick(ctx, chosen)}
<div class="town"><div class="label"><label for="town-input">우리 동네</label><button type="button" class="here">지금 여기로</button></div>
<div class="field"><input id="town-input" type="text" autocomplete="off" enterkeyhint="search" placeholder="예: 홍성읍" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="town-input-list"><button type="submit">재기</button></div></div>
<ul class="hits" id="town-input-list" role="listbox" aria-label="동네 이름" hidden></ul>
<div class="state" role="status" hidden></div>
</form>`;

// 첫 화면 맨 위의 소리 지도. 아무것도 고르지 않아도 예시 동네에서 외칠 수 있다. 자바스크립트가 지도를 그리기 전에는 다 날아간 그림을 보여 준다.
export const horn = ({ goal, picture, start }) => `<div id="shout" class="horn" data-start='${jsonFor(start)}'>
<div class="air" id="air"><div class="poster">${picture}</div><div class="map"><canvas role="img" aria-label="외친 소리가 동그랗게 퍼지며 읍·면·동 불을 켜고 고치는 곳까지 가는 지도"></canvas></div>
<div class="read"><p id="sec">${timeHtml(goal.sec)}</p><p id="pass">${esc(josa(goal.row.name, '이/가'))} 들었습니다</p></div>
<div class="hush" id="hush" hidden></div><p class="prompt" id="prompt" hidden><b>“고장 났어요!”</b>휴대폰에 대고 크게 외치세요</p><p class="said" id="shout-said" role="status"></p></div>
<div class="shout-btns"><button type="button" class="btn" id="go-shout"><b>외치기</b><small>“고장 났어요!”</small></button><button type="button" class="btn" id="go-quiet">조용히 보내기</button><button type="button" class="btn" id="go-fast" hidden>빨리 보내기</button></div>
</div>`;
export const hornNote = ({ town, goal, product, href }) => `<p class="small"><span id="horn-say">${esc(town.name)}에서 외치면 ${esc(josa(goal.row.name, '은/는'))} ${timeText(goal.sec)} 뒤에 듣습니다.</span> 마이크는 소리 크기만 재고 바로 끕니다. <a id="yell" href="${shoutHref(href, product.id, town.code)}">크게 보기</a></p>`;

export const askCard = (questions, town, phone) => `<div class="ask"><h2>사기 전에 판매자에게 물어볼 말</h2>
<ul id="ask-list">${questions.map((q) => `<li><span>${esc(q).replace('{town}', `<span data-town-full>${esc(town)}</span>`)}</span></li>`).join('')}</ul>
<div class="btns"><button type="button" class="btn main" data-copy="#ask-list">복사하기</button>${phone ? `<a class="btn" href="tel:${phone}">${phone} 전화하기</a>` : ''}</div>
<p class="said" role="status"></p></div>`;

export const answerList = (week) => `<ol class="answers">${week.answers.map((a) => {
  const [text, cls] = !a.ok ? ['답이 없음', ''] : a.where ? ['맡길 곳 있음', 'yes'] : a.said ? ['A/S 말만 있음', 'half'] : ['수리 이야기 없음', ''];
  return `<li><div class="way-top"><h3>${esc(a.name)}</h3><span class="lamp ${cls}">${text}</span></div>
${a.quote ? `<q>${esc(a.quote)}</q>` : ''}
<p class="small">추천한 이름: ${a.named.length ? a.named.slice(0, 6).map((e) => `<a href="${entityUrl(e.slug)}">${esc(e.name)}</a>`).join(', ') + (a.named.length > 6 ? ` 말고 ${a.named.length - 6}개 더` : '') : '없음'}</p></li>`;
}).join('')}</ol>`;

// 시·군·구마다 점 하나. 50km가 넘으면 노란 큰 점.
const X = (lo) => (lo - 125.4) * 0.81 * 62;
const Y = (la) => (38.7 - la) * 62;
export const landShape = (rings) => `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="land" viewBox="0 0 284 352"><path fill="var(--land, #c6d0cc)" d="${rings.map((r) => `M${r.map(([lo, la]) => `${X(lo).toFixed(1)} ${Y(la).toFixed(1)}`).join('L')}z`).join('')}"/></symbol></svg>`;

export function dotMap({ name, spots, places, limit = 50 }) {
  const over = spots.filter((d) => d.km > limit);
  const c = (d, rad) => `<circle cx="${X(d.r.repTown.lo).toFixed(1)}" cy="${Y(d.r.repTown.la).toFixed(1)}" r="${rad}"/>`;
  const h = places.map((p) => `M${(X(p.lo) - 3).toFixed(1)} ${(Y(p.la) - 3).toFixed(1)}h6v6h-6z`).join('');
  return `<svg viewBox="0 0 284 352" role="img" aria-label="${esc(name)}: 고치는 곳까지 ${limit}km가 넘는 시군구 ${over.length}곳을 노란 점으로 표시한 지도"><use href="#land" width="284" height="352"/><g fill="#0b6a4a">${spots.filter((d) => d.km <= limit).map((d) => c(d, 2.6)).join('')}</g><g fill="#f2b705" stroke="#16201d" stroke-width="1.2">${over.map((d) => c(d, 4.6)).join('')}</g><path d="${h}" fill="#fff" stroke="#16201d" stroke-width="1.4"/></svg>`;
}

// 외친 소리가 어디까지 갔는지 그린 지도. 점은 시·군·구 하나이고, 소리가 지나간 곳은 노랗다.
export function soundMap({ town, goal, near, spots, said }) {
  const at = (p) => [X(p.lo), Y(p.la)];
  const f = (n) => n.toFixed(1);
  const [x, y] = at(town);
  const [gx, gy] = at(goal.hit.place);
  const r = (goal.hit.km / 111.2) * 62;
  const heard = (t) => distance(town, t) <= goal.hit.km;
  const dot = (list) => list.map((t) => `M${at(t).map(f).join(' ')}h0`).join('');
  const k = r / 87; // 글자와 선은 동그라미 크기에 맞춘다
  const sign = `${goal.row.name} ${timeText(goal.sec)}`;
  const w = ([...sign].reduce((a, c) => a + (c > '가' ? 12.6 : c === ' ' ? 3.6 : 8.8), 0) + 16) * k;
  const left = Math.max(x - 1.7 * r + 3 * k, Math.min(x + 1.5 * r - w - 3 * k, gx - w / 2));
  return `<svg class="sound" viewBox="${f(x - 1.7 * r)} ${f(y - 1.16 * r)} ${f(3.2 * r)} ${f(2.4 * r)}" role="img" aria-label="${esc(said)}"><use href="#land" width="284" height="352"/><g fill="none" stroke-linecap="round"><path d="${dot(spots.filter((t) => !heard(t)))}" stroke="#6a7672" stroke-width="${f(3.2 * k)}"/><path d="${dot(spots.filter(heard))}" stroke="#f2b705" stroke-width="${f(4.4 * k)}"/></g><g fill="none" stroke="#f2b705"><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" stroke-width="${f(3.4 * k)}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r - 7 * k)}" stroke-width="${f(1.3 * k)}" opacity="0.55"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r - 13 * k)}" stroke-width="${f(k)}" opacity="0.3"/></g>
<path d="M${f(gx)} ${f(gy)}V${f(gy - 20 * k)}" stroke="#b3bfbb" stroke-width="${f(1.6 * k)}"/><path d="M${f(gx - 3 * k)} ${f(gy - 3 * k)}h${f(6 * k)}v${f(6 * k)}h-${f(6 * k)}z" fill="#fff" stroke="#16201d" stroke-width="${f(1.2 * k)}"/>
<rect x="${f(left)}" y="${f(gy - 41 * k)}" width="${f(w)}" height="${f(22 * k)}" rx="${f(4 * k)}" fill="#0b6a4a"/><rect x="${f(left + 2 * k)}" y="${f(gy - 39 * k)}" width="${f(w - 4 * k)}" height="${f(18 * k)}" rx="${f(2.6 * k)}" fill="none" stroke="#f2b705" stroke-width="${f(1.4 * k)}"/>
<circle cx="${f(x)}" cy="${f(y)}" r="${f(8 * k)}" fill="#1c4f9c" stroke="#fff" stroke-width="${f(1.6 * k)}"/><g font-weight="800" fill="#fff" font-size="${f(13.4 * k)}"><text x="${f(left + w / 2)}" y="${f(gy - 25.6 * k)}" text-anchor="middle">${esc(sign)}</text><text x="${f(x + 12 * k)}" y="${f(y + 4.4 * k)}">${esc(near)}</text></g></svg>`;
}
export const mapKey = '<p class="key"><span><svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="4.6" fill="#f2b705" stroke="#16201d" stroke-width="1.2"/></svg>고치는 곳까지 50km 넘는 시·군·구</span><span><svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="3" fill="#0b6a4a"/></svg>50km 안</span><span><svg width="12" height="12" aria-hidden="true"><path d="M2.5 2.5h7v7h-7z" fill="#fff" stroke="#16201d" stroke-width="1.4"/></svg>고치는 곳</span></p>';

export const weekLabel = (week) => (week ? `${shortDate(week)} 주 자료` : '자료 받는 중');
export { kmText };
