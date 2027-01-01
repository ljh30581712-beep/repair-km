// 내 제품. 산 제품을 이 기기에 적어 두고, 보증이 며칠 남았는지와 고치는 곳을 보여 준다.
// 표지판의 '샀어요'를 누르면 쪽을 옮기지 않고 그 자리에서 적고, 달력 알림까지 넣는다.
import { $, $$, keep, load, loadPlaces, make, now, pageOf, params, retry, ROOT, INDEX, wayOf } from './base.js';
import { esc, goUrl, kmText, nearest, usable } from './sign.js';
import { before, calendar, daysLeft, endOf, leftText, thingHtml } from './things.js';

// 오늘 날짜(휴대폰 시계 기준)
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); };
const things = () => keep.get('things') ?? [];
const write = (list) => keep.set('things', list);

// 예전에 저장한 제품 하나를 새 목록으로 옮긴다.
async function moveOld() {
  const old = keep.get('mine');
  if (!old?.brand) return;
  const all = await load('all');
  const p = Object.keys(all).find((id) => all[id].name === old.product);
  if (p && !things().some((t) => t.p === p && t.b === old.brand)) write([...things(), { id: `t${Date.now()}`, p, b: old.brand, on: '', months: 12 }]);
  keep.del('mine');
}

// 제품마다 보증, 고치는 방법, 제일 가까운 곳을 붙인다.
async function look(list) {
  const names = await load('names');
  const town = now.town ?? keep.get('town');
  return Promise.all(list.map(async (t) => {
    const at = names.products.findIndex(([id]) => id === t.p);
    const brand = names.brands.find((b) => b.id === t.b);
    if (at < 0 || !brand) return null;
    const row = names.how[brand.how[at]];
    const title = `${brand.name} ${names.products[at][1]}`;
    const end = t.on ? endOf(t.on, t.months) : '';
    const [h] = row.state === 'km' && town ? nearest(town, usable(await loadPlaces(row.file), row)) : [];
    const where = h ? `고치는 곳은 ${town.name}에서 ${h.place.label}${row.via ? ' 하이마트(접수)' : ''} ${kmText(h.km)}입니다.`
      : row.state === 'km' ? '동네를 넣으면 고치는 곳까지 거리가 나옵니다.'
        : row.state === 'come' ? '기사님이 집으로 옵니다. 전화로 신청하세요.'
          : row.state === 'call' ? '전화나 온라인으로 접수합니다.' : '고치는 곳을 확인하지 못한 브랜드입니다. 보증서의 번호로 전화해 보세요.';
    return { t, title, end, left: end ? daysLeft(end, today()) : 0, where, tel: h?.place.tel || row.phone, hit: h, row, town, page: brand.page };
  })).then((l) => l.filter(Boolean).sort((a, b) => (a.end ? a.left : 1e9) - (b.end ? b.left : 1e9)));
}

function toCalendar(x) {
  const soon = before(x.end, 30);
  const date = soon >= today() ? soon : x.end;
  const text = calendar({
    title: `${x.title} 무상 보증이 ${daysLeft(x.end, date)}일 뒤에 끝납니다`,
    note: `이상한 곳이 있으면 지금 맡기세요. ${x.tel ? `전화 ${x.tel}. ` : ''}${x.where}\n${new URL(`${ROOT}${INDEX}`, location.href)}`,
    date, uid: x.t.id, now: new Date().toISOString(),
  });
  const a = make('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/calendar' })), download: `${x.title} 보증.ics` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

const acts = (x, full) => [
  x.tel && `<a class="btn main" href="tel:${esc(x.tel)}">전화</a>`,
  x.hit && `<a class="btn" href="${esc(goUrl(x.hit.place, x.row.rough))}">길찾기</a>`,
  full && x.hit && `<a class="btn" href="${esc(wayOf(x.t.p, x.t.b, x.town.code))}">가 보기</a>`,
  !x.hit && x.page && `<a class="btn" href="${esc(pageOf(`brand/${x.t.b}`, x.town?.code))}">맡기는 방법</a>`,
  x.end && x.left >= 0 && '<button type="button" class="btn" data-act="cal">달력에 넣기</button>',
  full && '<button type="button" class="btn" data-act="del">지우기</button>',
].filter(Boolean).join('');

function fill(ul, list, full) {
  ul.innerHTML = list.map((x) => thingHtml({ id: x.t.id, title: x.title, end: x.end, left: x.left, where: x.where, acts: acts(x, full) }, esc)).join('');
  $$('[data-act]', ul).forEach((b) => b.addEventListener('click', () => {
    const { id } = b.closest('li').dataset;
    if (b.dataset.act === 'cal') { toCalendar(list.find((x) => x.t.id === id)); return; }
    write(things().filter((t) => t.id !== id));
    draw();
  }));
}

/* 첫 화면 맨 위와 내 제품 화면 */
const top = $('#mine');
const ul = $('#mine-list');
const example = ul?.innerHTML;
async function draw() {
  const list = things();
  if (top) {
    top.hidden = !list.length;
    if (!list.length) return;
    const got = await look(list);
    const some = make('ul', { className: 'things' });
    fill(some, got.slice(0, 2), false);
    top.replaceChildren(make('h2', { textContent: `내 제품 ${list.length}개` }), some,
      make('p', {}, make('a', { href: `${ROOT}mine/${INDEX}`, textContent: list.length > 2 ? '전부 보기' : '더 적기, 지우기' })));
  }
  if (ul) {
    $('#mine-title').textContent = list.length ? `적어 둔 제품 ${list.length}개` : '이렇게 나옵니다';
    if (list.length) fill(ul, await look(list), true); else ul.innerHTML = example;
  }
}
const safeDraw = () => draw().catch(() => {
  const at = ul ?? top;
  if (!at || $('.trouble')) return;
  at.before(retry('고치는 곳 자료를 받지 못했습니다. 적어 둔 제품은 그대로 있습니다.', () => { $('.trouble')?.remove(); safeDraw(); }));
});

/* 표지판의 '샀어요' */
const sign = $('#sign');
const which = () => $('[data-product]')?.value;
const bought = (b) => things().find((t) => t.p === which() && t.b === b);
function mark() {
  $$('[data-buy]', sign).forEach((b) => { const has = Boolean(bought(b.dataset.buy)); b.textContent = has ? '적어 둠' : '샀어요'; b.classList.toggle('has', has); });
}
function openNote(b) {
  const li = b.closest('li');
  const t = bought(b.dataset.buy);
  const box = make('div', { className: 'note' });
  const say = make('p');
  say.setAttribute('role', 'status');
  const tell = (x) => { const end = endOf(x.on, x.months); say.innerHTML = `<b>보증 ${leftText(daysLeft(end, today()))}</b> 다음에 열면 맨 위에 나옵니다.`; };
  const on = make('input', { type: 'date', value: t.on, max: today(), required: true });
  on.addEventListener('change', () => { if (!on.value) return; write(things().map((x) => (x.id === t.id ? { ...x, on: on.value } : x))); tell({ ...t, on: on.value }); });
  const cal = make('button', { type: 'button', textContent: '달력에 알림 넣기' });
  cal.addEventListener('click', async () => { try { const [x] = await look(things().filter((y) => y.id === t.id)); toCalendar(x); } catch { say.textContent = '고치는 곳 자료를 받지 못했습니다. 다시 눌러 주세요.'; } });
  const del = make('button', { type: 'button', textContent: '지우기' });
  del.addEventListener('click', () => { write(things().filter((x) => x.id !== t.id)); box.remove(); mark(); b.focus(); if (top && !top.hidden) safeDraw(); });
  tell(t);
  box.append(say, make('label', {}, '산 날', on), cal, del);
  li.append(box);
}
if (sign) {
  sign.addEventListener('click', (e) => {
    const b = e.target.closest('[data-buy]');
    if (!b) return;
    const li = b.closest('li');
    if ($('.note', li)) { $('.note', li).remove(); return; }
    if (!bought(b.dataset.buy)) {
      const ok = write([...things(), { id: `t${Date.now()}`, p: which(), b: b.dataset.buy, on: today(), months: 12 }]);
      if (!ok) { li.append(make('p', { className: 'note', textContent: '이 브라우저에서는 저장할 수 없습니다. 이 화면을 즐겨찾기에 넣어 두세요.' })); return; }
      mark();
    }
    openNote(b);
  });
  document.addEventListener('sign', mark);
  mark();
}

/* 저장하기 */
const form = $('#save-mine');
if (form) {
  const maker = $('#maker');
  const model = $('#model');
  const on = $('#on');
  on.max = today();
  if (maker) {
    // 제품을 바꾸면 그 제품으로 많이 추천된 브랜드를 앞에, 나머지 브랜드를 뒤에 놓는다.
    const brands = async () => {
      const [all, names] = await Promise.all([load('all'), load('names')]);
      const first = all[model.value].rows.map((r) => [r.id, r.name]);
      const has = new Set(first.map(([id]) => id));
      const at = names.products.findIndex(([id]) => id === model.value);
      const rest = names.brands.filter((b) => !has.has(b.id) && (!b.only || b.only.includes(model.value)) && names.how[b.how[at]].state !== 'none').map((b) => [b.id, b.name]).sort((a, b) => a[1].localeCompare(b[1], 'ko'));
      const was = maker.value;
      const group = (label, list) => { const g = make('optgroup', { label }); g.append(...list.map(([value, textContent]) => make('option', { value, textContent }))); return g; };
      maker.replaceChildren(group('많이 추천된 브랜드', first), group('다른 브랜드', rest));
      if ([...maker.options].some((o) => o.value === was)) maker.value = was;
    };
    model.addEventListener('change', () => brands().catch(() => {}));
    if (params.get('p') && [...model.options].some((o) => o.value === params.get('p'))) model.value = params.get('p');
    brands().then(() => { if (params.get('b')) maker.value = params.get('b'); }).catch(() => {});
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const item = { id: `t${Date.now()}`, p: model.value, b: maker?.value ?? form.dataset.brand, on: on.value, months: Number($('#months').value) };
    const ok = write([...things().filter((t) => !(t.p === item.p && t.b === item.b)), item]);
    $('.said', form).textContent = ok ? '저장했습니다. 다음에 첫 화면을 열면 맨 위에 나옵니다.' : '이 브라우저에서는 저장할 수 없습니다. 이 화면을 즐겨찾기에 넣어 두세요.';
    if (ok) safeDraw();
  });
}

document.addEventListener('town', safeDraw);
moveOld().catch(() => {}).then(safeDraw);
