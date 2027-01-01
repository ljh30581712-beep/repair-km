// 화면마다 같이 쓰는 것: 요소 만들기, 저장소, 자료 받기, 지금 동네
import { openTowns } from './search.js';
import { nearest, unpack } from './sign.js';

const html = document.documentElement;
export const ROOT = html.dataset.root || './';
export const INDEX = html.dataset.index || '';
export const $ = (q, el = document) => el.querySelector(q);
export const $$ = (q, el = document) => [...el.querySelectorAll(q)];
export const make = (tag, props = {}, ...kids) => {
  const el = Object.assign(document.createElement(tag), props);
  el.append(...kids.filter((k) => k != null));
  return el;
};
export const params = new URLSearchParams(location.search);
export const readData = (id) => { const el = $(`#${id}`); return el ? JSON.parse(el.textContent) : null; };

// 저장소가 막힌 브라우저에서도 화면은 그대로 나온다.
export const keep = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* 지울 것이 없다 */ } },
};

export const pageOf = (path, code) => `${ROOT}${path}/${INDEX}${code ? `?d=${code}` : ''}`;
export const entityHref = (r) => `https://www.genrank.com/ko-kr/e/${encodeURIComponent(r.slug)}`;
export const questionHref = (slug) => `https://www.genrank.com/ko-kr/q/${encodeURIComponent(slug)}`;
// 고치러 가는 길 화면. p: 제품, b: 브랜드, d: 동네
export const wayOf = (p, b, d) => `${ROOT}way/${INDEX}?p=${p}&b=${b}&d=${d}`;
// 벽 너머 보기와 외쳐 보기 화면
export const lookOf = (p, d) => `${ROOT}look/${INDEX}?p=${p}&d=${d}`;
export const shoutOf = (p, d) => `${ROOT}shout/${INDEX}?p=${p}&d=${d}`;

/* 자료 받기: 한 번 받은 파일은 다시 받지 않는다 */
const files = new Map();
export function load(path) {
  if (!files.has(path)) {
    files.set(path, fetch(`${ROOT}data/${path}.json`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .catch((e) => { files.delete(path); throw e; }));
  }
  return files.get(path);
}
export const loadPlaces = (file) => load(`places/${file}`).then((list) => list.map(unpack));
let towns = null;
export const loadTowns = () => load('towns').then((d) => { towns ??= openTowns(d); return towns; });

export const remember = (t) => keep.set('town', { code: t.code, name: t.name, la: t.la, lo: t.lo, path: t.path, area: t.area });
export const now = { town: null, at: null }; // 지금 화면에 쓰는 동네. at: 사람이 지금 있는 곳을 알려 주었을 때의 위치
export function setTown(t, { url = true } = {}) {
  now.town = t;
  remember(t);
  if (url) {
    const q = new URLSearchParams(location.search);
    q.set('d', t.code);
    history.replaceState(null, '', `?${q}`);
  }
  $$('[data-town-name]').forEach((el) => { el.textContent = t.name; });
  $$('[data-town-full]').forEach((el) => { el.textContent = `${t.area} ${t.name}`; }); // 판매자에게 보낼 말. 같은 이름의 동네가 많다
  $$('a[data-keep]').forEach((a) => { a.href = `${a.href.split('?')[0].split('#')[0]}?d=${t.code}`; });
  document.dispatchEvent(new CustomEvent('town', { detail: t }));
}

// 지금 있는 곳에서 제일 가까운 동네. 위치는 이 기기 안에서만 쓴다.
export async function here() {
  const [list, spot] = await Promise.all([loadTowns(), new Promise((ok, no) => {
    if (!navigator.geolocation) { no(new Error('없음')); return; }
    navigator.geolocation.getCurrentPosition((p) => ok({ la: p.coords.latitude, lo: p.coords.longitude }), no, { timeout: 9000, maximumAge: 6e5 });
  })]);
  const [near] = nearest(spot, list);
  return { town: near.place, at: spot, km: near.km };
}

export async function copy(text) {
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

// 휴대폰의 공유 창을 열고, 없으면 주소를 복사한다.
export async function share({ title, url, said }) {
  if (navigator.share) {
    try { await navigator.share({ title, url }); return; } catch (e) {
      if (e.name === 'AbortError') return; // 공유 창을 그냥 닫았다
    }
  }
  said.textContent = (await copy(url)) ? '주소를 복사했습니다. 붙여 넣어 보내세요.' : '주소를 복사하지 못했습니다. 주소창의 주소를 복사해 주세요.';
}

// 자료를 못 받았을 때 보여 줄 말과 다시 받는 단추
export function retry(text, again) {
  const b = make('button', { type: 'button', textContent: '다시 불러오기' });
  b.addEventListener('click', again);
  return make('p', { className: 'trouble' }, text, ' ', b);
}
