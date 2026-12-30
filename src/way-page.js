// 고치러 가는 길 화면. 스크롤한 만큼 차가 간다.
import { $, load, loadPlaces, loadTowns, now, pageOf, params, retry, setTown, share, wayOf } from './base.js';
import { kmText, nearest, overSea, usable } from './sign.js';
import { arriveHtml, barsHtml, passing, pickFar, roadHtml, stops } from './way.js';

const box = $('#way');
const road = $('#road');
let km = Number(road.style.getPropertyValue('--km'));
let marks = [];
let passed = 0;

/* 차가 간 만큼 남은 길을 줄인다 */
let waiting = false;
function drive() {
  waiting = false;
  const car = $('.car', road);
  const r = road.getBoundingClientRect();
  const c = car.getBoundingClientRect();
  const gone = Math.min(1, Math.max(0, (c.top - r.top) / Math.max(1, r.height - c.height)));
  const left = Math.round(km * (1 - gone));
  $('#way-left').textContent = left;
  $('#way-say').textContent = gone >= 0.998 ? '도착' : '남은 길';
  const n = marks.filter((m) => m.at <= km * gone).length;
  // 새 시·군·구에 들어설 때 짧게 떨린다. 떨림이 없는 휴대폰에서는 아무 일도 없다.
  if (n > passed && passed && !matchMedia('(prefers-reduced-motion: reduce)').matches) { try { navigator.vibrate?.(12); } catch { /* 없어도 된다 */ } }
  passed = n;
}
const queue = () => { if (!waiting) { waiting = true; requestAnimationFrame(drive); } };
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', queue);

const shareWay = () => $('#way-share')?.addEventListener('click', () => share({ title: document.title, url: location.href, said: $('.said', $('#arrive')) }));

let turn = 0;
async function draw() {
  const my = ++turn;
  try {
    const [all, towns] = await Promise.all([load('all'), loadTowns()]);
    if (my !== turn) return;
    // 다시 불러오기를 눌렀을 때: 주소에 적힌 동네를 이제 알았으면 그 동네로 다시 그린다.
    const asked = now.town ? null : towns.find((t) => t.code === params.get('d'));
    if (asked) { setTown(asked); return; }
    const town = now.town ?? JSON.parse(box.dataset.town);
    const p = all[params.get('p')] ? params.get('p') : box.dataset.p;
    const product = all[p];
    const list = (await Promise.all(product.rows.filter((r) => r.state === 'km').map(async (row) => {
      const [h] = nearest(town, usable(await loadPlaces(row.file), row));
      return h && { row, hit: { ...h, sea: overSea(town.area, h.place) } };
    }))).filter(Boolean).sort((a, b) => a.hit.km - b.hit.km);
    if (my !== turn) return;
    // 고른 브랜드가 거리를 재는 브랜드가 아니면 먼 브랜드 하나를 골라 간다.
    const go = list.find((x) => x.row.id === params.get('b')) ?? pickFar(list) ?? list.at(-1);
    if (!go) { location.replace(pageOf(p, town.code)); return; }
    const { row, hit } = go;
    km = hit.km;
    marks = passing(town, hit.place, km, towns);
    passed = 0;
    const short = town.area.split(' ').slice(1).join(' ');
    const start = short && short !== town.name ? `${short} ${town.name}` : town.name;
    $('#way-title').textContent = `${row.name} ${product.name} 고치러 가는 길`;
    $('#way-from').textContent = `${town.area} ${town.name}`;
    $('#way-same').textContent = `${product.name}, 브랜드마다 이만큼 갑니다`;
    $('#way-bars').innerHTML = barsHtml(list.map((x) => ({ id: x.row.id, name: x.row.name, label: x.hit.place.label, km: x.hit.km, via: x.row.via, now: x === go })), (x) => wayOf(p, x.id, town.code));
    $('#way-place').textContent = hit.place.label;
    $('#way-name').textContent = hit.place.name;
    road.style.setProperty('--km', km.toFixed(1));
    road.innerHTML = roadHtml({ km, marks, start, goal: hit.place.label, others: stops(list, go) });
    $('#arrive').innerHTML = arriveHtml({ row, hit, from: `${town.area} ${town.name}`, brandUrl: pageOf(`brand/${row.id}`, town.code) });
    document.title = `엄지로 가 보는 ${kmText(km)}: ${town.name}에서 ${row.name} 고치러 가는 길`;
    box.classList.remove('wait');
    shareWay();
    drive();
  } catch {
    if (my !== turn) return;
    box.classList.remove('wait');
    $('#way-bars').prepend(retry('길을 그릴 자료를 받지 못했습니다. 아래는 강릉에서 출발한 예시입니다.', () => { $('.trouble')?.remove(); draw(); }));
  }
}

shareWay();
drive();
document.addEventListener('town', draw);
if (now.town || params.has('p') || params.has('b')) draw(); else if (!params.has('d')) box.classList.remove('wait');
