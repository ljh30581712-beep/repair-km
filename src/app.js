// 제품 고르기, 동네 찾기, 거리 다시 재기, 복사, 내 제품 저장. 라이브러리 없이 쓴다.
import { areaRowHtml, areaTableRow, distance, kmParts, kmText, nearest, onlyNote, overSea, rowHtml, unpack, usable, withAlt } from './sign.js';

const html = document.documentElement;
const ROOT = html.dataset.root || './';
const INDEX = html.dataset.index || '';
const $ = (q, el = document) => el.querySelector(q);
const $$ = (q, el = document) => [...el.querySelectorAll(q)];
const make = (tag, props = {}, ...kids) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids.filter((k) => k != null));
  return el;
};
const params = new URLSearchParams(location.search);
const readData = (id) => { const el = $(`#${id}`); return el ? JSON.parse(el.textContent) : null; };

// 저장소가 막힌 브라우저에서도 화면은 그대로 나온다.
const keep = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* 지울 것이 없다 */ } },
};
const pageOf = (path, code) => `${ROOT}${path}/${INDEX}${code ? `?d=${code}` : ''}`;
const entityHref = (r) => `https://www.genrank.com/ko-kr/e/${encodeURIComponent(r.slug)}`;

/* 자료 받기: 한 번 받은 파일은 다시 받지 않는다 */
const files = new Map();
function load(path) {
  if (!files.has(path)) {
    files.set(path, fetch(`${ROOT}data/${path}.json`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .catch((e) => { files.delete(path); throw e; }));
  }
  return files.get(path);
}
const loadPlaces = (file) => load(`places/${file}`).then((list) => list.map(unpack));
let towns = null;
const loadTowns = () => load('towns').then((d) => {
  towns ??= d.t.map(([code, name, r, la, lo]) => ({ code, name, la, lo, path: d.r[r][0], area: d.r[r][1], alias: d.r[r][2] || '', rep: d.r[r][3] }));
  return towns;
});

/* 동네 찾기 */
const squash = (s) => s.toLowerCase().replace(/[\s·.,]/g, '');
const noNumber = (s) => squash(s).replace(/제?\d+(?=가?동$|가$)/, ''); // 역삼1동 -> 역삼동
function search(list, text) {
  const words = text.trim().split(/\s+/).map(squash).filter(Boolean);
  if (!words.length) return [];
  const last = words.at(-1);
  const out = [];
  const areas = new Map();
  for (const t of list) {
    const name = squash(t.name);
    const bare = noNumber(t.name);
    const area = squash(t.area + t.alias);
    if (!words.every((w) => name.includes(w) || bare.includes(w) || area.includes(w) || (area + name).includes(w))) continue;
    const inName = name === last || bare === last ? 0 : name.startsWith(last) || bare.startsWith(last) ? 1 : name.includes(last) ? 2 : 9;
    if (inName === 9) {
      const same = squash(t.area.split(' ').slice(1).join('')) === last;
      if (!areas.has(t.path)) areas.set(t.path, { ...t, whole: true, score: same ? 0 : 3 });
      out.push({ ...t, score: 4 });
      continue;
    }
    out.push({ ...t, score: inName });
  }
  // 시군구 이름만 적었으면 그 안의 동네까지, 여러 곳에 걸리면 시군구만 보여 준다.
  const found = areas.size === 1 ? out : out.filter((t) => t.score < 4);
  return [...areas.values(), ...found]
    .sort((a, b) => a.score - b.score || a.name.length - b.name.length || a.area.localeCompare(b.area, 'ko'))
    .slice(0, 7);
}

const remember = (t) => keep.set('town', { code: t.code, name: t.name, la: t.la, lo: t.lo, path: t.path, area: t.area });
let town = null; // 지금 화면에 쓰는 동네
function setTown(t, { url = true } = {}) {
  town = t;
  remember(t);
  if (url) history.replaceState(null, '', `?d=${t.code}`);
  $$('[data-town-name]').forEach((el) => { el.textContent = t.name; });
  $$('a[data-keep]').forEach((a) => { a.href = `${a.href.split('?')[0].split('#')[0]}?d=${t.code}`; });
  document.dispatchEvent(new CustomEvent('town', { detail: t }));
}

const productSelect = $('[data-product]');

$$('form.find').forEach((form) => {
  const input = $('input', form);
  const list = $('.hits', form);
  const state = $('.state', form);
  let hits = [];
  let active = -1;
  let turn = 0;

  const say = (...kids) => { state.replaceChildren(...kids); state.hidden = kids.length === 0; if (kids.length) list.hidden = true; };
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); active = -1; };

  async function choose(t) {
    // 시군구 전체를 고르면 그곳 한가운데 동네로 잰다.
    const to = t.whole ? (await loadTowns()).find((x) => x.code === t.rep) ?? t : t;
    if (form.dataset.goto === 'self') {
      close(); say();
      input.value = to.name;
      setTown(to);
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
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!input.value.trim() && town && form.dataset.goto === 'product') { location.href = pageOf(productSelect.value, town.code); return; }
    if (!input.value.trim()) { say('동네 이름을 먼저 적어 주세요. 예: 홍성읍, 판교동'); input.focus(); return; }
    const found = await look();
    if (found.length) choose(found[Math.max(active, 0)]);
  });
});

/* 표지판 다시 그리기 */
let signTurn = 0;
async function drawSign(product, from, area) {
  const sign = $('#sign');
  if (!sign) return;
  const my = ++signTurn;
  const ol = $('ol', sign);
  const wait = setTimeout(() => { if (my === signTurn) ol.replaceChildren(make('li', { className: 'row say', textContent: '거리를 재는 중입니다.' })); }, 250);
  try {
    const need = [...new Set(product.rows.filter((r) => r.state === 'km').flatMap((r) => (r.alt ? [r.file, 'himart'] : [r.file])))];
    const got = new Map(await Promise.all(need.map(async (f) => [f, await loadPlaces(f)])));
    if (my !== signTurn) return;
    ol.innerHTML = product.rows.map((row, i) => {
      const [h] = row.state === 'km' ? nearest(from, usable(got.get(row.file), row)) : [];
      const hit = h ? withAlt({ ...h, sea: overSea(area, h.place) }, row.alt ? nearest(from, got.get('himart'))[0] : null) : null;
      return rowHtml(row, i, { hit, total: product.total, brandHref: (r) => pageOf(`brand/${r.id}`, from.code), entityHref });
    }).join('');
    $$('.far', ol).forEach((el) => el.classList.add('turn'));
  } catch {
    if (my !== signTurn) return;
    const again = make('button', { type: 'button', textContent: '다시 재기' });
    again.addEventListener('click', () => drawSign(product, from, area));
    ol.replaceChildren(make('li', { className: 'row say' }, '고치는 곳 목록을 불러오지 못했습니다. ', again));
  } finally { clearTimeout(wait); }
}
const signHead = (word) => { const el = $('#sign .sign-top strong'); if (el?.firstChild?.nodeType === 3) el.firstChild.textContent = word; };

/* 첫 화면: 제품을 바꾸면 표지판이 바로 바뀐다 */
const all = readData('all-products');
if (all) {
  const saved = keep.get('town');
  const from = saved?.code ? saved : all.home;
  const area = saved?.code ? saved.area : all.area;
  if (saved?.code) {
    town = saved;
    $$('a[data-keep]').forEach((a) => { a.href = `${a.href.split('?')[0]}?d=${saved.code}`; });
    const input = $('form.find input');
    if (input) input.placeholder = `${saved.name} (지난번 동네)`;
  }
  const show = () => {
    const p = all.products[productSelect.value];
    $$('[data-product-name]').forEach((el) => { el.textContent = p.name; });
    $$('[data-town-name]').forEach((el) => { el.textContent = from.name; });
    if (saved?.code) signHead('');
    const q = $('[data-question]');
    if (q) q.href = `https://www.genrank.com/ko-kr/q/${encodeURIComponent(p.q)}`;
    const ask = $('[data-question-text]');
    if (ask) ask.textContent = p.ask;
    drawSign(p, from, area);
  };
  const last = keep.get('product');
  if (last && all.products[last]) productSelect.value = last;
  if (saved?.code || last) show();
  productSelect.addEventListener('change', () => { keep.set('product', productSelect.value); show(); });
}

/* 제품 화면 */
const own = readData('product-data');
if (own) {
  keep.set('product', own.id);
  productSelect?.addEventListener('change', () => { location.href = pageOf(productSelect.value, town?.code ?? ''); });
  document.addEventListener('town', (e) => { signHead(''); drawSign(own, e.detail, e.detail.area); });
}

/* 긴 목록은 열 곳만 보여 주고 나머지는 눌러서 편다 */
const long = $('#places');
if (long && long.children.length > 14) {
  long.classList.add('short');
  const more = make('button', { type: 'button', className: 'btn more', textContent: `${long.children.length}곳 모두 보기` });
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
          make('span', { className: 'a' }, make('a', { href: `https://map.naver.com/p/search/${encodeURIComponent(p.addr)}`, textContent: p.addr }), ' ',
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
if (own || brand) {
  const code = params.get('d');
  const saved = keep.get('town');
  if (saved?.code && (!code || saved.code === code)) setTown(saved);
  else if (code) {
    loadTowns().then((list) => { const t = list.find((x) => x.code === code); if (t) setTown(t); })
      .catch(() => { const s = $('form.find .state'); if (s) { s.textContent = '동네 정보를 못 불러왔습니다. 동네 이름을 다시 넣어 주세요.'; s.hidden = false; } });
  }
  const input = $('form.find input');
  document.addEventListener('town', (e) => { if (input) input.value = e.detail.name; });
  if (town && input) input.value = town.name;
}

/* 첫 화면: 지난번에 잰 동네 */
const again = $('#again');
const last = keep.get('town');
if (again && last?.path) {
  again.hidden = false;
  again.append('지난번 동네', make('a', { href: pageOf(last.path, last.code), textContent: `${last.name}에서 가까운 곳과 먼 곳` }));
}

/* 내 제품 */
const mine = $('#mine');
const saved = keep.get('mine');
if (mine && saved?.brand && saved.maker) {
  mine.hidden = false;
  const off = make('button', { type: 'button', className: 'btn', textContent: '지우기' });
  off.addEventListener('click', () => { keep.del('mine'); mine.hidden = true; });
  mine.append(
    make('h2', { textContent: `내 제품: ${saved.maker} ${saved.product}` }),
    make('p', { textContent: saved.phone ? `고장 나면 먼저 ${saved.phone}에 전화하세요.` : '고객센터 번호를 확인하지 못한 브랜드입니다. 고치는 곳에 먼저 전화해 보세요.' }),
    make('div', { className: 'btns' },
      saved.phone ? make('a', { className: 'btn main', href: `tel:${saved.phone}`, textContent: '전화하기' }) : null,
      make('a', { className: 'btn', href: pageOf(`brand/${saved.brand}`, last?.code), textContent: '고치는 곳 보기' }), off));
}
const save = $('#save-mine');
if (save) {
  save.addEventListener('submit', (e) => {
    e.preventDefault();
    const ok = keep.set('mine', { brand: save.dataset.brand, maker: save.dataset.name, product: $('select', save).value, phone: save.dataset.phone || '' });
    $('.said', save).textContent = ok
      ? '저장했습니다. 고장 났을 때 첫 화면을 열면 전화번호와 고치는 곳이 맨 위에 나옵니다.'
      : '이 브라우저에서는 저장할 수 없습니다. 이 화면을 즐겨찾기에 넣어 두세요.';
  });
}

/* 복사와 공유 */
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* 아래 방법으로 다시 해 본다 */ }
  const box = make('textarea', { value: text });
  box.style.cssText = 'position:fixed;opacity:0';
  document.body.append(box);
  box.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  box.remove();
  return ok;
}
$$('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
  const text = $$('li', $(b.dataset.copy)).map((li) => li.textContent.trim()).join('\n');
  const ok = await copy(text);
  $('.said', b.closest('.ask')).textContent = ok ? '복사했습니다. 판매자 문의 창에 붙여 넣으세요.' : '복사하지 못했습니다. 글을 길게 눌러 복사해 주세요.';
}));
$$('[data-share]').forEach((b) => b.addEventListener('click', async () => {
  const said = b.parentElement.nextElementSibling;
  if (navigator.share) {
    try {
      await navigator.share({ title: document.title, url: location.href });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return; // 공유 창을 그냥 닫았다
    }
  }
  said.textContent = (await copy(location.href)) ? '주소를 복사했습니다.' : '주소를 복사하지 못했습니다.';
}));
