// 제품 고르기, 동네 찾기, 거리 다시 재기, 복사. 라이브러리 없이 쓴다.
import { $, $$, copy, entityHref, here, INDEX, keep, load, loadPlaces, loadTowns, lookOf, make, now, pageOf, params, questionHref, readData, remember, ROOT, setTown, share, shoutOf, wayOf } from './base.js';
import { search } from './search.js';
import { goalOf, yellText } from './shout.js';
import { pickFar } from './way.js';
import { areaRowHtml, areaTableRow, distance, emptyHtml, staleText, goUrl, headHtml, kmParts, kmText, nearest, onlyNote, overSea, rowHtml, usable, withAlt } from './sign.js';

const productSelect = $('[data-product]');
const all = readData('all-products'); // 첫 화면에만 있다
// 안내가 어떻게 나오는지 미리 보는 주소. ?state=empty 빈 결과, slow 느림, error 자료를 못 받음, old 새 주 자료를 못 받음
const state = params.get('state');
let broken = state === 'error';
if (state === 'old') $('header')?.append(make('p', { className: 'notice', textContent: staleText('오늘 06:20', $('#news')?.dataset.week.replace(/^\d+-0?(\d+)-0?(\d+)$/, '$1월 $2일') ?? '지난') }));

$$('form.find').forEach((form) => {
  const input = $('input', form);
  const list = $('.hits', form);
  const state = $('.state', form);
  let hits = [];
  let active = -1;
  let turn = 0;

  const say = (...kids) => { state.replaceChildren(...kids); state.hidden = kids.length === 0; if (kids.length) list.hidden = true; };
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); active = -1; };

  async function choose(t, at = null) {
    now.at = at;
    // 시군구 전체를 고르면 그곳 한가운데 동네로 잰다.
    const to = t.whole ? (await loadTowns()).find((x) => x.code === t.rep) ?? t : t;
    if (form.dataset.goto === 'self') {
      close(); say();
      input.value = to.name;
      input.blur(); // 휴대폰 자판을 내려 바뀐 결과가 보이게 한다
      setTown(to, { url: !all });
      return;
    }
    remember(to);
    location.href = pageOf(productSelect?.value ?? to.path, to.code);
  }
  function mark(i) {
    active = i;
    [...list.children].forEach((li, n) => li.firstChild.setAttribute('aria-selected', String(n === i)));
    if (i >= 0) input.setAttribute('aria-activedescendant', `${list.id}-${i}`); else input.removeAttribute('aria-activedescendant');
  }
  function draw() {
    list.replaceChildren(...hits.map((t, i) => {
      const opt = make('div', { id: `${list.id}-${i}` },
        make('b', { textContent: t.whole ? t.area : t.name }),
        make('span', { textContent: t.whole ? '한가운데 동네로 재기' : t.area }));
      opt.setAttribute('role', 'option');
      opt.setAttribute('aria-selected', 'false');
      opt.addEventListener('pointerdown', (e) => { e.preventDefault(); });
      opt.addEventListener('click', () => choose(t));
      const li = make('li', {}, opt);
      li.setAttribute('role', 'presentation');
      return li;
    }));
    list.hidden = hits.length === 0;
    input.setAttribute('aria-expanded', String(hits.length > 0));
    active = -1;
  }
  // typing: 한글을 조합하는 중('강ㄹ', '강르'). 아직 못 찾는 것이 당연하므로 앞서 찾은 목록을 그대로 둔다.
  async function look({ typing = false } = {}) {
    const my = ++turn;
    const text = input.value;
    if (!text.trim()) { hits = []; say(); close(); return hits; }
    const slow = [
      setTimeout(() => my === turn && say('동네 이름을 불러오는 중입니다.'), 300),
      setTimeout(() => my === turn && say('조금 늦어지고 있습니다. 기다리기 어려우면 ', make('a', { href: `${ROOT}${INDEX}#areas`, textContent: '시·군·구 목록' }), '에서 고르세요.'), 4000),
    ];
    try {
      const all = await loadTowns();
      if (my !== turn) return hits;
      const found = search(all, text);
      if (!found.length && typing) return hits;
      hits = found;
      if (hits.length) { say(); draw(); } else {
        close();
        say(`‘${text.trim()}’ 동네를 찾지 못했습니다. 읍·면·동 이름으로 적어 주세요. 리 이름이나 아파트 이름으로는 찾을 수 없습니다.`);
      }
    } catch {
      if (my !== turn) return hits;
      hits = [];
      const again = make('button', { type: 'button', textContent: '다시 불러오기' });
      again.addEventListener('click', () => { input.focus(); look(); });
      say('동네 이름을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.', make('br'), again);
    } finally { slow.forEach(clearTimeout); }
    return hits;
  }

  input.addEventListener('focus', () => { loadTowns().catch(() => {}); }, { once: true });
  input.addEventListener('focus', () => input.select()); // 들어 있던 동네를 지우지 않고 바로 새로 적게 한다
  input.addEventListener('input', (e) => look({ typing: e.isComposing }));
  input.addEventListener('compositionend', () => look());
  input.addEventListener('blur', () => setTimeout(() => { if (!form.contains(document.activeElement)) close(); }, 150));
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Escape') { close(); say(); }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && hits.length) {
      e.preventDefault();
      mark((active + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length);
    }
  });
  $('.here', form)?.addEventListener('click', async () => {
    say('지금 있는 곳을 찾는 중입니다.');
    try {
      const { town, at, km } = await here();
      if (km > 30) { say('우리나라 밖으로 나옵니다. 동네 이름을 적어 주세요.'); return; }
      choose(town, at);
    } catch { say('위치를 알 수 없습니다. 휴대폰의 위치 설정을 켜거나 동네 이름을 적어 주세요.'); }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!input.value.trim() && now.town && form.dataset.goto === 'product') { location.href = pageOf(productSelect.value, now.town.code); return; }
    if (!input.value.trim()) { say('동네 이름을 먼저 적어 주세요. 예: 홍성읍, 판교동'); input.focus(); return; }
    const found = await look();
    if (found.length) choose(found[Math.max(active, 0)]);
  });
});

/* 표지판 다시 그리기 */
let signTurn = 0;
async function drawSign(product, from, area, example = false) {
  const sign = $('#sign');
  if (!sign) return;
  const my = ++signTurn;
  const ol = $('ol', sign);
  $('.sign-top', sign).innerHTML = headHtml({ town: from.name, name: product.name, rows: product.rows, example });
  if (state === 'empty') { ol.innerHTML = emptyHtml(product.name, questionHref(product.q)); return; }
  const tell = (ms, text) => setTimeout(() => { if (my === signTurn) ol.replaceChildren(make('li', { className: 'row say', textContent: text })); }, ms);
  const wait = [tell(250, '거리를 재는 중입니다.'), tell(4000, '조금 늦어지고 있습니다. 인터넷이 느리면 아래 출처에서 추천 순서를 먼저 볼 수 있습니다.')];
  try {
    if (state === 'slow') await new Promise((r) => setTimeout(r, 8000));
    if (broken) { broken = false; throw new Error('미리 보기'); }
    const need = [...new Set(product.rows.filter((r) => r.state === 'km').flatMap((r) => (r.alt ? [r.file, 'himart'] : [r.file])))];
    const got = new Map(await Promise.all(need.map(async (f) => [f, await loadPlaces(f)])));
    if (my !== signTurn) return;
    const kms = [];
    ol.innerHTML = product.rows.map((row, i) => {
      const [h] = row.state === 'km' ? nearest(from, usable(got.get(row.file), row)) : [];
      const hit = h ? withAlt({ ...h, sea: overSea(area, h.place) }, row.alt ? nearest(from, got.get('himart'))[0] : null) : null;
      if (hit) kms.push({ row, hit });
      return rowHtml(row, i, { hit, total: product.total, brandHref: (r) => pageOf(`brand/${r.id}`, from.code), entityHref, wayHref: (r) => wayOf(product.id, r.id, from.code) });
    }).join('') || emptyHtml(product.name, questionHref(product.q));
    $$('.far', ol).forEach((el) => el.classList.add('turn'));
    drawTrip(product, from, kms);
    document.dispatchEvent(new CustomEvent('sign'));
  } catch {
    if (my !== signTurn) return;
    const again = make('button', { type: 'button', textContent: '다시 재기' });
    again.addEventListener('click', () => drawSign(product, from, area, example));
    ol.replaceChildren(make('li', { className: 'row say' }, '고치는 곳 목록을 불러오지 못했습니다. ', again));
  } finally { wait.forEach(clearTimeout); }
}

// 표지판 위의 문 두 개(외쳐 보기, 벽 너머 보기)와 아래의 길. 찾아갈 곳이 있는 제품에만 나온다.
function drawTrip(product, from, kms) {
  const doors = $('#doors');
  if (doors) doors.hidden = !kms.length;
  for (const [q, to] of [['#yell', shoutOf], ['#peek', lookOf]]) { const a = $(q); if (a) { a.hidden = !kms.length; a.href = to(product.id, from.code); } }
  const time = $('#yell small');
  if (time && kms.length) time.textContent = yellText(goalOf(kms));
  const trip = $('#trip');
  if (!trip) return;
  const far = pickFar(kms);
  trip.hidden = !far || far.hit.km < 1;
  if (trip.hidden) return;
  trip.href = wayOf(product.id, far.row.id, from.code);
  $('b', trip).textContent = `${far.row.name}까지 ${kmText(far.hit.km)}`;
}

/* 첫 화면: 제품이나 동네를 바꾸면 쪽을 옮기지 않고 표지판이 바로 바뀐다 */
if (all) {
  const show = () => {
    const from = now.town ?? all.home;
    const p = all.products[productSelect.value];
    const q = $('[data-question]');
    if (q) { q.href = questionHref(p.q); q.textContent = `genrank.com/ko-kr/q/${p.q}`; }
    const ask = $('[data-question-text]');
    if (ask) { ask.textContent = p.ask; $('[data-question-total]').textContent = p.total; }
    const top = Number($('#result').dataset.top);
    const more = $('#all-rows');
    more.hidden = p.rows.length <= top;
    more.href = pageOf(productSelect.value, from.code);
    more.textContent = `${p.name} 브랜드 ${p.rows.length}개 모두 보기`;
    drawSign({ id: productSelect.value, ...p, rows: p.rows.slice(0, top) }, from, now.town?.area ?? all.area, !now.town);
  };
  const last = params.get('p') ?? keep.get('product');
  if (last && all.products[last]) productSelect.value = last;
  document.addEventListener('town', show);
  if ((last || state) && !keep.get('town')?.code) show(); // 지난번 동네가 있으면 아래에서 그 동네로 그린다
  productSelect.addEventListener('change', () => { keep.set('product', productSelect.value); show(); });
}

/* 제품 화면 */
const own = readData('product-data');
if (own) {
  keep.set('product', own.id);
  productSelect?.addEventListener('change', () => { location.href = pageOf(productSelect.value, now.town?.code ?? ''); });
  document.addEventListener('town', (e) => drawSign(own, e.detail, e.detail.area));
}

/* 긴 목록은 열 곳만 보여 주고 나머지는 눌러서 편다 */
const long = $('#places');
if (long && long.children.length > 14) {
  long.classList.add('short');
  const more = make('button', { type: 'button', className: 'btn more', textContent: `${long.children.length}${long.dataset.unit} 모두 보기` });
  more.addEventListener('click', () => { long.classList.remove('short'); more.remove(); });
  long.after(more);
}

/* 브랜드 화면: 동네를 알면 제일 가까운 곳부터 다시 줄 세운다 */
const brand = readData('brand-data');
if (brand) {
  document.addEventListener('town', async ({ detail: t }) => {
    const from = $('#from');
    from.textContent = '거리를 재는 중입니다.';
    try {
      const places = await loadPlaces(brand.file);
      const sorted = places.map((p, i) => ({ ...p, i, km: distance(t, p) })).sort((a, b) => a.km - b.km);
      const [best] = sorted;
      const [n, unit] = kmParts(best.km);
      const big = $('#big');
      big.replaceChildren(
        make('span', { className: 'place', textContent: best.label + (overSea(t.area, best) ? '(바다 건너)' : '') }),
        make('span', { className: 'side' }, make('span', { className: 'num', textContent: n }), make('span', { className: 'unit', textContent: unit })));
      big.classList.remove('turn'); void big.offsetWidth; big.classList.add('turn');
      from.textContent = `${t.area} ${t.name}에서 직선거리`;
      const ul = $('#places');
      if (brand.all) {
        const byIndex = new Map($$('li', ul).map((li) => [Number(li.dataset.i), li]));
        sorted.forEach((p) => { const li = byIndex.get(p.i); $('.d', li).textContent = kmText(p.km); ul.append(li); });
        $('#places-title').textContent = `${t.name}에서 가까운 순서`;
      } else {
        ul.replaceChildren(...sorted.slice(0, 10).map((p) => make('li', {},
          make('b', { textContent: p.name }), make('span', { className: 'd', textContent: kmText(p.km) }),
          make('span', { className: 'a' }, make('a', { href: goUrl(p, brand.rough), textContent: p.addr }), ' ',
            p.tel ? make('a', { href: `tel:${p.tel}`, textContent: p.tel }) : null, onlyNote(p) ? make('em', { textContent: onlyNote(p) }) : null))));
        ul.classList.remove('short');
        $('.more')?.remove(); // 지역 목록이 열 곳으로 바뀌었으니 더 볼 것이 없다
        $('#places-title').textContent = `${t.name}에서 가까운 10곳`;
      }
    } catch { from.textContent = '고치는 곳 목록을 불러오지 못했습니다. 잠시 뒤에 다시 넣어 주세요.'; }
  });
}

/* 시군구 화면: 동네를 바꾸면 표지판과 표가 같이 바뀐다 */
const area = readData('area-data');
if (area) {
  const pick = $('#town');
  const apply = (code) => {
    const t = area.towns[code];
    if (!t) return;
    pick.value = code;
    const list = t.d.map(([s, km, sea], i) => ({ b: area.brands[i], d: { label: area.spots[s][0], name: area.spots[s][1], km, sea: Boolean(sea) } })).sort((a, b) => a.d.km - b.d.km);
    const to = (id) => pageOf(`brand/${id}`, code);
    $('#area-near ol').innerHTML = list.slice(0, 3).map((x) => areaRowHtml(x.b, x.d, to)).join('');
    $('#area-far ol').innerHTML = list.slice(-3).reverse().map((x) => areaRowHtml(x.b, x.d, to)).join('');
    $$('.sign .far').forEach((el) => el.classList.add('turn'));
    $('#area-table tbody').innerHTML = list.map((x) => areaTableRow(x.b, x.d, to)).join('');
    setTown({ code, name: t.n, la: t.la, lo: t.lo, path: area.path, area: area.area });
  };
  pick.addEventListener('change', () => apply(pick.value));
  if (area.towns[params.get('d')]) apply(params.get('d'));
}

/* 주소에 동네가 있으면 그 동네로, 없으면 지난번 동네로 연다 */
const self = all || own || brand || $('[data-self]');
if (self) {
  const code = params.get('d');
  const saved = keep.get('town');
  if (saved?.code && (!code || saved.code === code)) setTown(saved, { url: !all });
  else if (code) {
    loadTowns().then((list) => { const t = list.find((x) => x.code === code); if (t) setTown(t); })
      .catch(() => {
        const s = $('form.find .state');
        if (!s || $('#way') || $('#look') || $('#shout')) return; // 그림이 있는 화면은 그림 옆에 따로 알린다
        s.textContent = '동네 정보를 못 불러왔습니다. 동네 이름을 다시 넣어 주세요.';
        s.hidden = false;
      });
  }
  const input = $('form.find input');
  document.addEventListener('town', (e) => { if (input) input.value = e.detail.name; });
  if (now.town && input) input.value = now.town.name;
}

/* 첫 화면: 잰 동네가 있는 시·군·구에서 모든 브랜드가 얼마나 먼지 */
const again = $('#again');
function drawAgain(t) {
  if (!again || !t?.path) return;
  again.hidden = false;
  again.replaceChildren(make('a', { href: pageOf(t.path, t.code), textContent: `${t.name}에서 가까운 브랜드와 먼 브랜드 모두 보기` }));
}
drawAgain(now.town);
document.addEventListener('town', (e) => drawAgain(e.detail));

/* 맨 위의 '이번 주 바뀜'. 지난번에 본 뒤로 새로 나온 주면 노랗게 알린다 */
const news = $('#news');
if (news) {
  const seen = keep.get('seen');
  if (seen && seen < news.dataset.week) { news.classList.add('new'); $('b', news).textContent = '새로 나옴'; }
  keep.set('seen', news.dataset.week);
}

/* 복사와 공유 */
$$('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
  const text = $$('li', $(b.dataset.copy)).map((li) => li.textContent.trim()).join('\n');
  const ok = await copy(text);
  $('.said', b.closest('.ask')).textContent = ok ? '복사했습니다. 판매자 문의 창에 붙여 넣으세요.' : '복사하지 못했습니다. 글을 길게 눌러 복사해 주세요.';
}));
$$('[data-share]').forEach((b) => b.addEventListener('click', () => share({ title: document.title, url: location.href, said: b.parentElement.nextElementSibling })));

/* 화면마다 따로 쓰는 코드 */
if ($('#way')) import('./way-page.js');
if ($('#look')) import('./look-page.js');
const horn = $('#shout');
if (horn) { // 코드를 받는 동안 누른 '외치기'도 잊지 않는다
  const early = () => { horn.dataset.early = '1'; };
  $('#go-shout').addEventListener('click', early);
  import('./shout-page.js').then(() => $('#go-shout').removeEventListener('click', early));
}
if ($('#paste')) import('./paste-page.js');
if ($('#mine') || $('#mine-list') || $('#save-mine') || $('#sign')) import('./mine-page.js');
