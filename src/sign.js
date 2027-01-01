// 표지판 한 줄을 만드는 코드. 화면을 미리 만들 때(Node)와 브라우저에서 같이 쓴다.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 받침이 있는지 보고 조사를 고른다: josa('로보락', '은/는') → 로보락은
export function josa(word, pair) {
  const [withEnd, without] = pair.split('/');
  const w = word.trim().replace(/\([^)]*\)$/, '');
  const last = w.at(-1);
  const code = last.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    const end = (code - 0xac00) % 28;
    if (pair === '으로/로' && end === 8) return `${word}로`;
    return word + (end ? withEnd : without);
  }
  if (/[A-Z]/.test(last)) return word + (/[LMNR]/.test(last) ? withEnd : without);
  if (/[0-9]/.test(last)) return word + (/[013678]/.test(last) ? withEnd : without);
  return word + (/[aeiouyw]/.test(last) ? without : withEnd);
}

const RAD = Math.PI / 180;
// 직선거리(km). 지구를 반지름 6,371km 공으로 본다.
export function distance(a, b) {
  const h = Math.sin(((b.la - a.la) * RAD) / 2) ** 2
    + Math.cos(a.la * RAD) * Math.cos(b.la * RAD) * Math.sin(((b.lo - a.lo) * RAD) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
export const kmParts = (km) => (km < 1 ? ['1', 'km 안'] : [String(Math.round(km)), 'km']);
export const kmText = (km) => kmParts(km).join('');

// 저장된 한 줄 [이름, 짧은 곳 이름, 주소, 위도, 경도, 전화, 표시]을 풀어 쓴다.
export const unpack = ([name, label, addr, la, lo, tel, tags]) => ({ name, label, addr, la, lo, tel: tel || '', tags: tags ? tags.split(' ') : [] });

// tag가 있으면 그 표시가 있는 곳만, skip이 있으면 그 표시가 없는 곳만 센다.
export const usable = (places, { tag, skip } = {}) => places.filter((p) => (!tag || p.tags.includes(tag)) && (!skip || !p.tags.includes(skip)));

export function nearest(from, places, count = 1) {
  return places.map((place) => ({ place, km: distance(from, place) })).sort((a, b) => a.km - b.km).slice(0, count);
}

const island = (addr) => /^제주/.test(addr);
// 제주와 육지 사이, 울릉도에서는 배나 비행기를 타야 한다.
export const overSea = (area, place) => island(area) !== island(place.addr) || (/울릉군/.test(area) && !/울릉군/.test(place.addr));

// 하이마트에도 맡길 수 있는 브랜드는 그쪽이 훨씬 가까울 때만 같이 알려 준다.
export const withAlt = (hit, alt) => (hit && alt && alt.km + 3 < hit.km ? { ...hit, alt } : hit);

const TAG_NOTE = { drop: '접수만 받는 곳', nohv: '고전압 배터리는 못 고침' };
export const placeNote = (place) => place.tags.map((t) => TAG_NOTE[t]).find(Boolean) ?? '';
// 브랜드 화면의 목록에서, 일부 제품만 받는 곳에 붙인다.
const ONLY = { nopc: '휴대폰, 태블릿, 시계, 이어폰만 받음', nohome: '가전은 안 받음', nomac: '맥은 안 받음' };
export const onlyNote = (place) => place.tags.map((t) => ONLY[t]).find(Boolean) ?? '';

// 표지판 제목. 전부 집으로 오거나 전화로 접수하는 제품은 거리가 없으므로 '가는 길'이라고 적지 않는다.
export const headHtml = ({ town, name, rows, example }) => (rows.some((r) => r.state === 'km')
  ? `<strong>${example ? '예시: ' : ''}${esc(town)}에서 ${esc(name)} <span class="nb">고치러 가는 길</span></strong><span>직선거리</span>`
  : `<strong>${esc(name)} 고치는 방법</strong>`);

export function farHtml(row, hit) {
  if (hit) {
    const [n, unit] = kmParts(hit.km);
    return `<span class="place">${esc(hit.place.label)}${row.via ? ' 접수' : ''}${hit.sea ? '(바다 건너)' : ''}</span><span class="num">${n}</span><span class="unit">${unit}</span>`;
  }
  return `<span class="tag ${row.state === 'come' ? 'good' : row.state === 'none' ? 'dim' : ''}">${esc(row.word)}</span>`;
}

export function underHtml(row, hit, brandHref) {
  if (row.state === 'none') return `<a href="${esc(row.find.url)}">${esc(row.find.label)}</a>`;
  if (!hit) return `<span>${esc(row.tip ?? '')}</span>`;
  if (hit.alt) return `<span>${esc(hit.place.name)}. <a href="${brandHref({ id: 'himart' })}">하이마트(${kmText(hit.alt.km).replace(' 안', '')})</a>에도 맡김</span>`;
  const say = placeNote(hit.place) || row.tip || (row.also ? '집으로도 옴' : '');
  return `<span>${esc(hit.place.name)}${say ? `. ${esc(say)}` : ''}</span>`;
}

// 길찾기. 회사가 위치까지 알려 준 곳은 바로 길찾기로, 주소만 있는 곳은 주소 찾기로 연다. 둘 다 키가 필요 없는 카카오맵 주소다.
export const goUrl = (place, rough) => (rough
  ? `https://map.kakao.com/link/search/${encodeURIComponent(place.addr)}`
  : `https://map.kakao.com/link/to/${encodeURIComponent(place.name.replace(/[,/]/g, ' '))},${place.la},${place.lo}`);

// 결과에서 바로 할 일: 전화, 길찾기, 엄지로 가 보기, 샀으면 그 자리에서 적기
export function actsHtml(row, hit, wayHref, buy = false) {
  const tel = hit?.place.tel || row.phone;
  const acts = [
    tel && `<a href="tel:${esc(tel)}" aria-label="${esc(hit?.place.tel ? hit.place.name : row.name)}에 전화하기 ${esc(tel)}">전화</a>`,
    hit && `<a href="${esc(goUrl(hit.place, row.rough))}" aria-label="${esc(hit.place.name)}까지 길찾기">길찾기</a>`,
    hit && wayHref && `<a href="${esc(wayHref(row))}" aria-label="${esc(row.name)} 고치러 가는 길 가 보기">가 보기</a>`,
    buy && `<button type="button" data-buy="${esc(row.id)}" aria-label="${esc(row.name)} 샀어요">샀어요</button>`,
  ].filter(Boolean);
  return acts.length ? `<div class="acts">${acts.join('')}</div>` : '';
}

// 숫자 바로 옆에 붙이는 원본 링크. 브랜드 이름을 적고, 누르면 그 숫자를 센 GenRank.com 제품 페이지가 열린다.
export const proofHtml = (row, total, href) => `<a href="${esc(href)}" title="GenRank.com에서 ${esc(row.name)} ${esc(row.model)} 보기">GenRank.com ${esc(row.name)}: 답 ${total}개 중 ${row.count}개</a>`;

// row: { id, name, model, slug, count, state, word, tip, also, find, file, tag, skip, page, phone, rough }
export function rowHtml(row, i, { hit, total, brandHref, entityHref, wayHref }) {
  const name = `<b>${esc(row.name)}</b><small>${esc(row.model)}</small>`;
  return `<li class="row" data-row="${i}" data-id="${esc(row.id)}">
<span class="shield"><span class="sr">AI 답에 많이 나온 순서 </span>${i + 1}</span>
<div class="who">${row.page ? `<a href="${brandHref(row)}">${name}</a>` : name}</div>
<div class="far">${farHtml(row, hit)}</div>
<div class="under">${underHtml(row, hit, brandHref)}${proofHtml(row, total, entityHref(row))}</div>
${actsHtml(row, hit, wayHref, true)}<i class="went"></i></li>`;
}

// 새 주 자료를 받지 못했을 때(API 오류나 한도). 지난 자료를 보여 주면서 맨 위에 알린다.
export const staleText = (when, week) => `${when}에 새 자료를 받지 못해 ${week} 주 자료를 보여 줍니다. 몇 시간 뒤에 다시 받습니다.`;

// 추천이 하나도 없을 때(빈 결과). 빈 표지판을 두지 않고 원래 답으로 이어 준다.
export const emptyHtml = (name, question) => `<li class="row say">최근 4주 AI 답에서 ${esc(name)} 브랜드를 찾지 못했습니다. <a href="${esc(question)}">GenRank.com에서 원래 답 보기</a></li>`;

// 시군구 화면의 한 줄. b: [id, 이름, 이 브랜드 제품], d: { label, name, km, sea }
export function areaRowHtml([id, name, what], d, href) {
  const [n, unit] = kmParts(d.km);
  return `<li class="row plain"><div class="who"><a href="${href(id)}"><b>${esc(name)}</b><small>${esc(what)}</small></a></div>
<div class="far"><span class="place">${esc(d.label)}${d.sea ? '(바다 건너)' : ''}</span><span class="num">${n}</span><span class="unit">${unit}</span></div>
<div class="under"><span>${esc(d.name)}</span></div></li>`;
}
export function areaTableRow([id, name, what], d, href) {
  return `<tr><th scope="row"><a href="${href(id)}">${esc(name)}</a><small>${esc(what)}</small></th><td>${esc(d.label)}</td><td${d.km > 50 ? ' class="over"' : ''}><span>${kmText(d.km).replace(' 안', '')}</span></td></tr>`;
}
