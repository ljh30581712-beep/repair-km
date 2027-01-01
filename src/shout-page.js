// 첫 화면 맨 위의 지도와 외쳐 보기 화면(/shout/). "고장 났어요!" 하고 외치면 소리가 1초에 340m씩 퍼지고, 소리가 닿은 동네마다 불이 켜진다.
// 마이크는 소리 크기만 재고 외치는 소리가 들리면 바로 끈다. 녹음하지 않고 어디로도 보내지 않는다.
import { $, $$, entityHref, load, loadPlaces, loadTowns, make, now, pageOf, params, readData, retry, setTown, share, wayOf } from './base.js';
import { CITIES, group } from './look.js';
import { deafText, goalHtml, goalOf, hearRowHtml, inOrder, leadHtml, SPEED, timeHtml, timeText } from './shout.js';
import { drawMap } from './shout-map.js';
import { distance, josa, nearest, overSea, usable } from './sign.js';
import { passing } from './way.js';

const box = $('#shout');
const home = box.classList.contains('horn'); // 첫 화면이면 먼저 듣는 순서 대신 아래 표지판의 줄이 차오른다
const canvas = $('#air canvas');
const pen = canvas.getContext('2d');
const said = $('#shout-said');
const kind = $('#shout-kind') ?? $('#product');
const start = JSON.parse(box.dataset.start);
const land = readData('shore');
const NEAR = 1.1; // 동그라미가 이만큼(km) 커질 때까지는 지도가 움직이지 않는다

let from = start.town;
let list = []; // 먼저 듣는 순서
let goal = null; // 이야기할 한 곳. 소리가 여기로 가는 동안 지나는 곳을 적는다
let posts = []; // 지도에 세울 표지판
let dots = []; // 읍·면·동. 가까운 순서
let shore = []; // 땅 테두리
let areas = []; // 시·군·구 이름을 적을 자리
let cities = [];
let marks = []; // 그곳까지 가면서 지나는 시·군·구
let state = 'idle'; // idle, listening, flying, done
let demo = false; // 첫 화면을 열거나 제품·동네를 바꾸면, 누르지 않아도 소리 없이 한 번 날려 보여 준다
let clock = 0; // 외친 뒤 지난 시간(초)
let rate = 1; // 빨리 보내기를 누르면 커진다
let began = 0; // 외친 순간. 지도가 가까워지는 움직임에 쓴다
let last = 0;
let loud = 0; // 지금 마이크에 들리는 크기(0~1)
let force = 0.5; // 외친 크기. 동그라미 굵기가 된다
let mute = false;
let W = 0;
let H = 0;

/* 지도의 크기: 동그라미가 늘 같은 크기로 보이도록 소리가 갈수록 지도가 멀어진다 */
const flat = (p) => { // 외친 곳에서 잰 거리와 쪽을 그대로 살려 편다
  const x = (p.lo - from.lo) * Math.cos((from.la * Math.PI) / 180);
  const y = from.la - p.la;
  const d = distance(from, p);
  const h = Math.hypot(x, y) || 1;
  return { x: (x / h) * d, y: (y / h) * d, d };
};
const half = () => Math.min(W, H) / 2;
const wide = () => (half() * 0.76) / Math.max(list.at(-1)?.hit.km ?? 1, 1.5);
const close = () => (half() * 0.78) / Math.max(clock * SPEED, NEAR);
function scale() { // 1km가 몇 px인지
  if (state === 'idle' || state === 'listening') return wide();
  const t = Math.min(1, (performance.now() - began) / 900);
  const e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
  return Math.exp(Math.log(wide()) * (1 - e) + Math.log(close()) * e);
}
const paint = () => drawMap(pen, { W, H, s: scale(), clock, state, force, loud, shore, dots, areas, cities, posts, used: home ? [[0, 0, 140, 56], [W - 170, 0, 170, 56], [0, H - 38, said.textContent ? W : 0, 38]] : [] });
function size() {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  pen.setTransform(dpr, 0, 0, dpr, 0, 0);
  paint();
}

/* 소리 내기 */
let sound = null;
const voice = (text, pitch = 1) => { if (mute || !window.speechSynthesis) return; const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = 1.15; u.pitch = pitch; speechSynthesis.speak(u); };
function ding(...notes) {
  if (mute || !sound) return;
  notes.forEach((f, i) => {
    const o = sound.createOscillator(); const g = sound.createGain(); const t = sound.currentTime + i * 0.13;
    o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(g).connect(sound.destination); o.start(t); o.stop(t + 0.55);
  });
}

/* 듣기: 외치는 소리가 나면 그 순간을 알려 준다. 돌려주는 값은 소리 크기, 8초 동안 조용하면 0 */
async function listen() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  const wire = sound.createMediaStreamSource(stream);
  const ear = sound.createAnalyser();
  ear.fftSize = 1024;
  wire.connect(ear);
  const wave = new Uint8Array(ear.fftSize);
  const from0 = performance.now();
  let calm = 0;
  let n = 0;
  let over = 0;
  let top = 0;
  return new Promise((done) => {
    const end = (v) => { loud = 0; wire.disconnect(); stream.getTracks().forEach((t) => t.stop()); done(v); };
    const hear = () => {
      if (state !== 'listening') { end(-1); return; }
      ear.getByteTimeDomainData(wave);
      const level = Math.sqrt(wave.reduce((a, v) => a + ((v - 128) / 128) ** 2, 0) / wave.length);
      const t = performance.now() - from0;
      loud = loud * 0.7 + Math.min(1, level * 2.2) * 0.3;
      if (t < 350) { calm = (calm * n + level) / (n + 1); n += 1; } else {
        over = level > Math.max(0.06, Math.min(0.3, calm * 3)) ? over + 1 : 0;
        top = Math.max(top, level);
        if (over >= 4) { end(Math.min(1, top / 0.45)); return; }
      }
      if (t > 8000) { end(0); return; }
      paint();
      requestAnimationFrame(hear);
    };
    hear();
  });
}

/* 소리가 퍼지는 동안. 몇 분이 걸려도 화면이 꺼지지 않게 한다 */
let awake = null;
const stayAwake = async () => { awake ??= await navigator.wakeLock?.request('screen').catch(() => null); if (state !== 'flying') rest(); };
const rest = () => { awake?.release(); awake = null; };
const rowOf = (x) => $(`:is(#hear-list, #sign) [data-id="${CSS.escape(x.row.id)}"]`);
const endAt = () => { if (demo) return goal.sec; const { sec } = list.at(-1); return sec < 30 ? sec * 2 : sec; }; // 다 가까우면 대답까지 듣는다
function buttons() {
  const fly = state === 'flying' && !demo;
  ($('#go-shout b') ?? $('#go-shout')).textContent = state === 'listening' ? '그만두기' : !demo && (fly || state === 'done') ? '다시 외치기' : '외치기';
  $('#go-quiet').hidden = fly;
  $('#go-fast').hidden = !fly || (rate === 1 && endAt() - clock < 20);
  $('#go-fast').textContent = rate === 1 ? '빨리 보내기' : '진짜 빠르기로';
  $('#prompt').hidden = state !== 'listening';
}
let told = -1;
let early = Boolean(box.dataset.early);
function tell(force0 = false) { // 글자는 1초에 몇 번만 바꾼다
  const tick = Math.floor(clock * 5);
  if (!force0 && tick === told && rate === 1) return;
  told = tick;
  const r = clock * SPEED;
  $('#sec').innerHTML = clock < 10 ? `<span class="num">${clock.toFixed(1)}</span><span class="unit">초</span>` : timeHtml(clock);
  let lit = 0;
  while (lit < dots.length && dots[lit].d <= r) lit += 1;
  if ($('#gone')) $('#gone').textContent = `${r < 10 ? r.toFixed(1) : Math.round(r)}km 갔습니다. 읍·면·동 ${lit.toLocaleString('ko-KR')}곳을 지났습니다.`;
  const mark = marks.findLast((m) => m.at <= r);
  const next = r >= goal.hit.km ? list.find((x) => x.sec > clock) : goal;
  const to = next && josa(next.hit.place.label, '으로/로');
  if (demo) { $('#pass').textContent = clock >= goal.sec ? `${josa(goal.row.name, '이/가')} 들었습니다` : mark && r >= 3 && mark.area !== '바다' ? `${josa(mark.area, '을/를')} 지나는 중` : `${from.name}에서 출발`; return; }
  $('#pass').textContent = !next ? '다 들었습니다' : next !== goal || !mark || r < 3 ? `${to} 가는 중` : `${josa(mark.area === '바다' ? '바다 위' : mark.area, '을/를')} 지나 ${to} 가는 중`;
  for (const x of list) {
    const li = rowOf(x);
    if (!li) continue;
    li.style.setProperty('--part', Math.min(1, clock / x.sec).toFixed(4));
    const word = clock >= 2 * x.sec ? '“네!” 대답이 돌아왔습니다' : clock >= x.sec ? '방금 들었습니다' : `${timeText(x.sec - clock)} 남음`;
    const el = $('[data-hear]', li);
    if (el && el.textContent !== word) el.textContent = word;
  }
  if (!home) document.title = state === 'flying' && next ? `${timeText(next.sec - clock)} 남음, ${next.row.name}` : title();
}
const title = () => `“고장 났어요!” 외치면 몇 초 뒤에 들릴까? ${from.name}에서 ${kind.selectedOptions[0].textContent}`;

function loop(t) {
  if (state !== 'flying') return;
  clock += Math.max(0, (t - last) / 1000) * rate;
  last = t;
  const end = endAt();
  if (clock >= end) clock = end;
  let n = 0;
  for (const x of demo ? [] : list) {
    if (!x.heard && clock >= x.sec) {
      x.heard = true;
      rowOf(x)?.classList.add('heard');
      navigator.vibrate?.(60);
      ding(880, 1175);
      said.textContent = `${josa(x.row.name, '이/가')} ${timeText(x.sec)} 만에 들었습니다.`;
    }
    if (!x.back && clock >= 2 * x.sec) { x.back = true; if (rate === 1 && n < 1) voice('네!', 0.9 + 0.25 * (list.indexOf(x) % 3)); n += 1; }
  }
  paint();
  tell(clock >= end);
  buttons();
  if (clock < end) { requestAnimationFrame(loop); return; }
  state = 'done';
  rate = 1;
  if (demo) return;
  rest();
  said.textContent = `${josa(goal.row.name, '은/는')} ${timeText(goal.sec)} 뒤에 들었습니다. 전화는 바로 들립니다.`;
  if (!home) document.title = title();
  buttons();
}
function fly(power) {
  demo = false;
  force = power;
  state = 'flying';
  clock = 0;
  rate = 1;
  told = -1;
  for (const x of list) { x.heard = false; x.back = false; rowOf(x)?.classList.remove('heard'); }
  began = performance.now();
  last = began;
  navigator.vibrate?.(30);
  said.textContent = '';
  buttons();
  stayAwake();
  requestAnimationFrame(loop);
}
// 첫 화면의 맛보기: 몇 분짜리 길도 5초에 끝낸다. 움직임을 줄여 달라고 한 기기에서는 다 간 모습만 보여 준다.
function glance() {
  demo = true;
  mute = true;
  force = 0.3;
  told = -1;
  began = performance.now();
  last = began;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { clock = goal.sec; began -= 2000; state = 'done'; paint(); tell(true); } else {
    clock = 0;
    rate = Math.max(1, goal.sec / 5);
    state = 'flying';
    requestAnimationFrame(loop);
  }
  buttons();
}
function stop() {
  demo = false;
  state = 'idle';
  rest();
  clock = 0;
  rate = 1;
  said.textContent = '';
  $('#sec').innerHTML = '<span class="num">0</span><span class="unit">초</span>';
  if ($('#gone')) $('#gone').textContent = '소리는 1초에 340m를 갑니다.';
  $('#pass').textContent = `${from.name}에서 출발`;
  for (const x of list) { const li = rowOf(x); if (!li) continue; li.classList.remove('heard'); li.style.setProperty('--part', 0); const el = $('[data-hear]', li); if (el) el.textContent = x.hit.place.name; }
  buttons();
  paint();
}

$('#go-shout').addEventListener('click', async () => {
  if (!list.length) { early = true; if ($('.trouble', box)) draw(); return; } // 자료를 받는 중에 누르면 받자마자 시작한다
  early = false;
  ready = true;
  if (state === 'listening') { stop(); return; }
  if (state !== 'idle') stop();
  mute = false;
  const Sound = window.AudioContext ?? window.webkitAudioContext;
  sound ??= Sound ? new Sound() : null;
  sound?.resume?.();
  if (!sound || !navigator.mediaDevices?.getUserMedia) { voice('고장 났어요!', 1.1); fly(0.5); said.textContent = '마이크를 쓸 수 없어 휴대폰이 대신 외쳤습니다.'; return; }
  state = 'listening';
  said.textContent = '';
  buttons();
  $('#air').scrollIntoView({ block: 'nearest' });
  let power;
  try { power = await listen(); } catch { power = null; }
  if (state !== 'listening') return;
  if (power > 0) { fly(power); return; }
  if (power == null) { voice('고장 났어요!', 1.1); fly(0.5); said.textContent = '마이크를 켤 수 없어 휴대폰이 대신 외쳤습니다.'; return; }
  stop();
  said.textContent = '소리가 잘 안 들렸습니다. 더 크게 외치거나 ‘조용히 보내기’를 눌러 주세요.';
});
$('#go-quiet').addEventListener('click', () => { if (!list.length) return; if (state !== 'idle') stop(); mute = true; fly(0.3); });
$('#go-fast').addEventListener('click', () => { rate = rate === 1 ? Math.max(12, (endAt() - clock) / 8) : 1; buttons(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'listening') stop(); });
box.addEventListener('click', (e) => {
  if (!e.target.closest('#tell')) return;
  share({ title: `“고장 났어요!” 외치면 ${josa(goal.row.name, '은/는')} ${timeText(goal.sec)} 뒤에 듣습니다`, url: location.href, said });
});

/* 제품과 동네를 바꾸면 처음부터 다시 재고, 바뀐 지도가 보이게 올라간다 */
function hush({ name, rows }) { // 찾아갈 곳이 없는 제품: 지도 자리에 바로 걸 수 있는 번호를 놓는다
  const come = rows.some((r) => r.state === 'come');
  const first = rows.find((r) => r.state !== 'none' && r.phone);
  $('#hush').replaceChildren(make('b', { textContent: `${josa(name, '은/는')} ${come ? '기사님이 집으로 옵니다' : '전화로 맡깁니다'}` }),
    first ? make('a', { className: 'btn', href: `tel:${first.phone}`, textContent: `${first.name} ${first.phone}` }) : make('span', { textContent: '번호는 아래 표지판에 있습니다.' }));
}
let turn = 0;
let ready = false;
async function draw() {
  const my = ++turn;
  $('.trouble', box)?.remove();
  try {
    const [all, towns] = await Promise.all([readData('all-products')?.products ?? load('all'), loadTowns()]);
    if (my !== turn) return;
    const asked = now.town ? null : towns.find((t) => t.code === params.get('d'));
    if (asked) { setTown(asked, { url: !home }); return; }
    const town = now.town ?? start.town;
    const id = all[kind.value] ? kind.value : start.p;
    from = now.at && !home ? { ...town, ...now.at } : town; // 첫 화면은 아래 표지판과 같은 곳(동네 한가운데)에서 잰다
    const hits = await Promise.all(all[id].rows.map(async (row) => {
      if (row.state !== 'km') return null;
      const [h] = nearest(from, usable(await loadPlaces(row.file), row));
      return h ? { ...h, sea: overSea(town.area, h.place) } : null;
    }));
    if (my !== turn) return;
    state = 'idle'; // 날아가던 소리는 멈추고 새로 잰다
    rest();
    list = inOrder(all[id].rows, hits);
    goal = goalOf(list);
    box.classList.remove('wait');
    box.classList.toggle('none', !list.length);
    if (home) {
      $('#hush').hidden = list.length > 0;
      $$('.shout-btns .btn', box).forEach((b) => { b.disabled = !list.length; });
      $('#horn-say').textContent = list.length ? `${from.name}에서 외치면 ${josa(goal.row.name, '은/는')} ${timeText(goal.sec)} 뒤에 듣습니다.` : '';
      if (!list.length) { early = false; posts = []; stop(); hush(all[id]); return; }
    } else if (!list.length) {
      $('#shout-lead').textContent = `${josa(all[id].name, '은/는')} 들고 갈 곳이 없어 외쳐도 들을 곳이 없습니다.`;
      $('#goal').replaceChildren(make('h2', { textContent: '외치지 말고 전화하세요' }), make('p', { textContent: `${all[id].name} 브랜드는 기사님이 집으로 오거나 전화로 맡깁니다. 신청할 번호를 적어 두었습니다.` }),
        make('p', {}, make('a', { className: 'btn main', href: pageOf(id, town.code), textContent: '신청할 번호 보기' })));
      return;
    }
    const spot = now.at ? `지금 있는 곳(${town.name})` : `${town.area} ${town.name}`;
    if (!home) { $('#shout-lead').innerHTML = leadHtml(list, spot); $('#deaf').textContent = deafText(all[id].rows); }
    posts = group(from, list).map((post) => ({ ...flat(post.place), post }));
    dots = towns.map((t) => ({ ...flat(t), name: t.name })).sort((a, b) => a.d - b.d);
    const parts = Map.groupBy ? Map.groupBy(towns, (t) => t.area) : new Map();
    areas = [...parts].map(([area, all]) => ({ ...flat({ la: all.reduce((a, t) => a + t.la, 0) / all.length, lo: all.reduce((a, t) => a + t.lo, 0) / all.length }), name: area.split(' ').at(-1) })).sort((a, b) => a.d - b.d);
    shore = land.map((ring) => ring.map(([lo, la]) => flat({ la, lo })));
    cities = CITIES.map((c) => ({ ...flat(c), name: c.name })).filter((c) => c.d > 15);
    marks = passing(from, goal.hit.place, goal.hit.km, towns);
    if (!home) $('#hear-list').innerHTML = list.map((x) => hearRowHtml(x, { total: all[id].total, brandHref: (r) => pageOf(`brand/${r.id}`, town.code), entityHref, wayHref: (r) => wayOf(id, r.id, town.code) })).join('');
    if (!home) $('#goal').innerHTML = goalHtml(goal, town.name);
    size();
    stop();
    if (home) { box.classList.add('on'); if (early) $('#go-shout').click(); else glance(); return; }
    document.title = title();
    if (ready) $('#air').scrollIntoView({ block: 'nearest' });
    ready = true;
  } catch {
    if (my !== turn) return;
    box.classList.remove('wait');
    const sorry = retry('소리가 닿는 시간을 잴 자료를 받지 못했습니다. 지금 보이는 것은 강릉에서 잰 예시입니다.', draw);
    if (home) box.append(sorry); else $('#goal').before(sorry);
  }
}
kind.addEventListener('change', () => {
  if (home) { draw(); return; }
  const q = new URLSearchParams(location.search);
  q.set('p', kind.value);
  history.replaceState(null, '', `?${q}`);
  draw();
});
document.addEventListener('town', draw);
addEventListener('resize', size);
document.fonts?.ready.then(() => paint());
if (!home && params.get('p') && [...kind.options].some((o) => o.value === params.get('p'))) kind.value = params.get('p');
size();
draw();
