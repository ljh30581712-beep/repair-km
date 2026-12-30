// 여러 화면에서 같이 쓰는 조각
import { emptyHtml, headHtml, rowHtml } from '../../src/sign.js';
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

// 첫 화면과 제품 화면에서 '벽 너머 보기'로 들어가는 곳. 휴대폰 안에 표지판이 선 그림을 붙인다.
const PHONE = '<svg viewBox="0 0 40 60" width="36" height="54" aria-hidden="true"><rect x="1.5" y="1.5" width="37" height="57" rx="6" fill="#dfe5e3" stroke="#fff" stroke-width="3"/><path d="M3 38h34v17a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" fill="#cfd6d3"/><path d="M19 38h2l12 20H7z" fill="#2b302f"/><path d="M9 27v13M31 27v13" stroke="#84928d" stroke-width="2.4"/><rect x="6" y="13" width="28" height="15" rx="2.5" fill="#0b6a4a"/><rect x="7.8" y="14.8" width="24.4" height="11.4" rx="1.4" fill="none" stroke="#fff" stroke-width="1.2"/><path d="M11 20.5h9M23 20.5h6" stroke="#fff" stroke-width="2.6"/></svg>';
export const lookHref = (href, p, d) => `${href('look')}?p=${p}&d=${d}`;
export const peek = ({ product, rows, town, href }) => `<a id="peek" class="peek" href="${lookHref(href, product.id, town.code)}"${rows.some((r) => r.state === 'km') ? '' : ' hidden'}>${PHONE}<span><b>벽 너머 보기</b><small>휴대폰을 돌리면 그쪽에 표지판이 뜹니다</small></span></a>`;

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
  return `<p class="src">출처: <a href="${questionUrl(product.week.question.slug)}" data-question>GenRank.com</a>, ${longDate(product.week.week)} 주까지 4주. AI에게 물은 말은 "<span data-question-text>${esc(product.week.question.text)}</span>"입니다. 순서는 브랜드 이름이 나온 답의 수이고 GenRank.com 순위와 다를 수 있습니다.</p>`;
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
export const landShape = (rings) => `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="land" viewBox="0 0 284 352"><path fill="#c6d0cc" d="${rings.map((r) => `M${r.map(([lo, la]) => `${X(lo).toFixed(1)} ${Y(la).toFixed(1)}`).join('L')}z`).join('')}"/></symbol></svg>`;

export function dotMap({ name, spots, places, limit = 50 }) {
  const over = spots.filter((d) => d.km > limit);
  const c = (d, rad) => `<circle cx="${X(d.r.repTown.lo).toFixed(1)}" cy="${Y(d.r.repTown.la).toFixed(1)}" r="${rad}"/>`;
  const h = places.map((p) => `M${(X(p.lo) - 3).toFixed(1)} ${(Y(p.la) - 3).toFixed(1)}h6v6h-6z`).join('');
  return `<svg viewBox="0 0 284 352" role="img" aria-label="${esc(name)}: 고치는 곳까지 ${limit}km가 넘는 시군구 ${over.length}곳을 노란 점으로 표시한 지도"><use href="#land" width="284" height="352"/><g fill="#0b6a4a">${spots.filter((d) => d.km <= limit).map((d) => c(d, 2.6)).join('')}</g><g fill="#f2b705" stroke="#16201d" stroke-width="1.2">${over.map((d) => c(d, 4.6)).join('')}</g><path d="${h}" fill="#fff" stroke="#16201d" stroke-width="1.4"/></svg>`;
}
export const mapKey = '<p class="key"><span><svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="4.6" fill="#f2b705" stroke="#16201d" stroke-width="1.2"/></svg>고치는 곳까지 50km 넘는 시·군·구</span><span><svg width="12" height="12" aria-hidden="true"><circle cx="6" cy="6" r="3" fill="#0b6a4a"/></svg>50km 안</span><span><svg width="12" height="12" aria-hidden="true"><path d="M2.5 2.5h7v7h-7z" fill="#fff" stroke="#16201d" stroke-width="1.4"/></svg>고치는 곳</span></p>';

export const weekLabel = (week) => (week ? `${shortDate(week)} 주 자료` : '자료 받는 중');
export { kmText };
