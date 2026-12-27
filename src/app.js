// 동네 찾기, 동네 바꾸기, 복사, 내 청소기 저장. 라이브러리 없이 쓴다.
(() => {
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

  // 저장소가 막힌 브라우저에서도 화면은 그대로 나온다.
  const keep = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch { /* 지울 것이 없다 */ } },
  };

  const pageOf = (path, code) => `${ROOT}${path}/${INDEX}${code ? `?d=${code}` : ''}`;
  const kmText = (km) => (km < 1 ? ['1', 'km 안'] : [String(Math.round(km)), 'km']); // scripts/lib/geo.mjs의 showKm과 같다
  const distance = (a, b) => {
    const r = Math.PI / 180;
    const h = Math.sin(((b.la - a.la) * r) / 2) ** 2
      + Math.cos(a.la * r) * Math.cos(b.la * r) * Math.sin(((b.lo - a.lo) * r) / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  };

  /* 읍면동 이름 목록 */
  let waiting = null;
  function loadTowns() {
    waiting ??= fetch(`${ROOT}data/towns.json`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((d) => d.t.map(([code, name, r, la, lo]) => ({ code, name, la, lo, path: d.r[r][0], area: d.r[r][1], alias: d.r[r][2] || '' })))
      .catch((e) => { waiting = null; throw e; });
    return waiting;
  }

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
    const towns = areas.size === 1 ? out : out.filter((t) => t.score < 4);
    return [...areas.values(), ...towns]
      .sort((a, b) => a.score - b.score || a.name.length - b.name.length || a.area.localeCompare(b.area, 'ko'))
      .slice(0, 7);
  }

  function remember(t) {
    keep.set('town', { code: t.code, name: t.name, la: t.la, lo: t.lo, path: t.path, area: t.area });
  }

  $$('form.find').forEach((form) => {
    const input = $('input', form);
    const list = $('.hits', form);
    const state = $('.state', form);
    let hits = [];
    let active = -1;
    let turn = 0;

    const say = (...kids) => { state.replaceChildren(...kids); state.hidden = kids.length === 0; if (kids.length) list.hidden = true; };
    const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); active = -1; };

    function choose(t) {
      if (!t.whole) remember(t);
      if (form.dataset.goto === 'self' && !t.whole) {
        close(); say();
        input.value = t.name;
        history.replaceState(null, '', `?d=${t.code}`);
        document.dispatchEvent(new CustomEvent('town', { detail: t }));
        return;
      }
      location.href = pageOf(t.path, t.whole ? '' : t.code);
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
          make('span', { textContent: t.whole ? '전체 보기' : t.area }));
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
    async function look() {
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
        hits = search(all, text);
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
    input.addEventListener('input', look);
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
      if (!input.value.trim()) { say('동네 이름을 먼저 적어 주세요. 예: 홍성읍, 판교동'); input.focus(); return; }
      const found = await look();
      if (found.length) choose(found[Math.max(active, 0)]);
    });
  });

  /* 거리 칸 바꾸기 */
  function setFar(el, d) {
    el.replaceChildren();
    if (d.km == null) {
      el.append(make('span', { className: 'tag', textContent: d.text }));
    } else {
      const [n, unit] = kmText(d.km);
      const num = [make('span', { className: 'num', textContent: n }), make('span', { className: 'unit', textContent: unit })];
      el.append(make('span', { className: 'place', textContent: d.sea ? `${d.place}(바다 건너)` : d.place }));
      if (el.classList.contains('big')) el.append(make('span', { className: 'side' }, ...num)); else el.append(...num);
    }
    el.classList.remove('turn'); void el.offsetWidth; el.classList.add('turn');
  }

  /* 시군구 화면: 동네를 바꾸면 표지판과 접수점이 같이 바뀐다 */
  const area = $('#area-data');
  if (area) {
    const data = JSON.parse(area.textContent);
    const pick = $('#town');
    const apply = (code, save) => {
      const t = data.towns[code];
      if (!t) return;
      pick.value = code;
      $$('[data-town-name]').forEach((el) => { el.textContent = t.n; });
      $$('.row[data-brand]').forEach((row) => {
        const d = t.b[row.dataset.brand];
        if (d) setFar($('.far', row), { place: d[0], km: d[1], sea: d[2] });
        const a = $('.who a', row);
        a.href = a.href.replace(/(\?d=\d+)?$/, `?d=${code}`);
      });
      $$('#near li').forEach((li, i) => {
        const s = data.shops[t.h[i]];
        if (!s) return;
        $('b', li).textContent = `하이마트 ${s[0]}`;
        $('.a', li).textContent = s[1];
        $('a', li).href = `https://map.naver.com/p/search/${encodeURIComponent(s[1])}`;
      });
      $$('tr[data-code]').forEach((tr) => tr.classList.toggle('on', tr.dataset.code === code));
      if (save) {
        history.replaceState(null, '', `?d=${code}`);
        remember({ code, name: t.n, la: t.la, lo: t.lo, path: data.path, area: data.area });
      }
    };
    pick.addEventListener('change', () => apply(pick.value, true));
    if (data.towns[params.get('d')]) apply(params.get('d'), true);
  }

  /* 브랜드 화면: 동네를 알면 제일 가까운 곳부터 다시 줄 세운다 */
  const brand = $('#brand-data');
  if (brand) {
    const data = JSON.parse(brand.textContent);
    const apply = (t) => {
      $$('[data-town-name]').forEach((el) => { el.textContent = t.name; });
      const back = $('#back');
      if (back) { back.href = pageOf(t.path, t.code); back.textContent = `${t.name} 결과로 돌아가기`; }
      if (!data.places.length) return;
      const sorted = data.places.map((p, i) => ({ ...p, i, km: distance(t, p) })).sort((a, b) => a.km - b.km);
      const sea = t.area.startsWith('제주') !== sorted[0].addr.startsWith('제주');
      setFar($('#big'), { place: sorted[0].label, km: sorted[0].km, sea });
      $('#from').textContent = `${t.area} ${t.name}에서 직선거리`;
      const ul = $('#places');
      const items = $$('li', ul);
      const byIndex = new Map(items.map((li) => [Number(li.dataset.i), li]));
      sorted.forEach((p) => {
        const li = byIndex.get(p.i);
        $('.d', li).textContent = kmText(p.km).join('');
        ul.append(li);
      });
      $('#places-title').textContent = `${t.name}에서 가까운 순서`;
    };
    document.addEventListener('town', (e) => apply(e.detail));
    const code = params.get('d');
    const saved = keep.get('town');
    if (code && saved?.code === code) apply(saved);
    else if (code) {
      const from = $('#from');
      const old = from?.textContent;
      if (from) from.textContent = '거리를 재는 중입니다.';
      loadTowns().then((all) => {
        const t = all.find((x) => x.code === code);
        if (t) { remember(t); apply(t); } else if (from) from.textContent = old;
      }).catch(() => { if (from) from.textContent = '동네 정보를 못 불러와 전국 결과를 보여 줍니다.'; });
    }
  }

  /* 첫 화면: 지난번에 잰 동네 */
  const again = $('#again');
  const last = keep.get('town');
  if (again && last?.path) {
    again.hidden = false;
    again.append('지난번에 잰 동네', make('a', { href: pageOf(last.path, last.code), textContent: last.name }));
  }

  /* 내 청소기 */
  const mine = $('#mine');
  const own = keep.get('mine');
  if (mine && own?.brand) {
    mine.hidden = false;
    const link = `${ROOT}brand/${own.brand}/${INDEX}${last?.code ? `?d=${last.code}` : ''}`;
    const off = make('button', { type: 'button', className: 'btn', textContent: '지우기' });
    off.addEventListener('click', () => { keep.del('mine'); mine.hidden = true; });
    mine.append(
      make('h2', { textContent: `내 청소기: ${own.name}` }),
      make('p', { textContent: own.phone ? `고장 나면 먼저 ${own.phone}에 전화하세요.` : '고객센터 번호를 찾지 못한 제품입니다. 산 곳에 먼저 물어보세요.' }),
      make('div', { className: 'btns' },
        own.phone ? make('a', { className: 'btn main', href: `tel:${own.phone}`, textContent: '전화하기' }) : null,
        make('a', { className: 'btn', href: link, textContent: '고치는 곳 보기' }), off));
  }
  const save = $('#save-mine');
  if (save) {
    save.addEventListener('submit', (e) => {
      e.preventDefault();
      const ok = keep.set('mine', { brand: save.dataset.brand, name: $('select', save).value, phone: save.dataset.phone || '' });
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
})();
