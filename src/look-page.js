// 벽 너머 보기 화면. 휴대폰을 돌린 만큼 표지판이 움직이고, 고치는 곳 쪽을 보면 짧게 떨린다.
// 방향과 카메라 화면은 이 기기 안에서만 쓰고 어디로도 보내지 않는다.
import { $, $$, entityHref, here, load, loadPlaces, loadTowns, make, now, pageOf, params, retry, setTown, wayOf } from './base.js';
import { aimHtml, declination, facing, gap, group, highOf, nameOf, round, sceneHtml, side, stand, VIEW, waysHtml, xOf } from './look.js';
import { kmText, nearest, overSea, usable } from './sign.js';
import { pickFar } from './way.js';

const CAMERA_VIEW = 46; // 휴대폰을 세워 들었을 때 뒷면 카메라에 가로로 들어오는 각도(기기마다 조금 다르다)
const box = $('#look');
const scene = $('#scene');
const picture = $('#picture');
const said = $('#look-said');
const kind = $('#look-kind');
const start = JSON.parse(box.dataset.start);

let from = start.town;
let product = null;
let posts = [];
let moving = []; // [요소, 방위]
let heading = start.heading; // 지금 그림이 보는 쪽
let goal = heading; // 돌아가야 할 쪽
let view = VIEW;
let aim = -1; // 한가운데 온 표지판
let want = -1; // 사람이 고른 표지판. 그쪽을 볼 때까지 얼마나 더 돌지 알려 준다
let held = -1; // 겹친 표지판 가운데 사람이 누른 것. 고개를 돌릴 때까지 놓지 않는다
let live = false; // 나침반을 쓰는 중인지
let fix = 0; // 나침반이 틀렸을 때 그림을 밀어서 맞춘 각도
let tilt = 0;

/* 그리기 */
let frame = 0;
const wake = () => { frame ||= requestAnimationFrame(step); };
function step() {
  frame = 0;
  const left = gap(goal, heading);
  if (Math.abs(left) < 0.05) heading = round(goal);
  else { heading = round(heading + left * (live ? 0.24 : 0.16)); wake(); }
  render();
}
function render() {
  for (const [el, to] of moving) {
    const x = xOf(to, heading, view);
    el.hidden = x < -45 || x > 145;
    if (!el.hidden) el.style.setProperty('--x', x.toFixed(2));
  }
  $('.hills', scene)?.style.setProperty('--pan', (((heading - VIEW / 2) / (360 - VIEW)) * 100).toFixed(2));
  // 위아래로 기울이면 지평선도 따라 움직인다. 표지판이 화면 밖으로 나가지 않을 만큼만.
  const most = scene.classList.contains('cam') ? 130 : 40;
  picture.style.transform = tilt ? `translateY(${Math.max(-most, Math.min(most, (tilt * scene.clientWidth) / view)).toFixed(1)}px)` : '';
  const off0 = posts.map((p) => Math.abs(gap(p.to, heading)));
  const near = off0.map((d, i) => [d, i]).sort((a, b) => a[0] - b[0])[0];
  if (!near) return;
  if (held >= 0 && off0[held] > 12) held = -1;
  // 손이 조금 흔들려도 옆 표지판으로 바로 넘어가지 않게, 2.5도보다 더 가까워져야 바꾼다.
  const keep = aim >= 0 && off0[aim] < 9 && near[0] > off0[aim] - 2.5;
  look(held >= 0 && off0[held] < 9 ? held : keep ? aim : near[0] < 7 ? near[1] : -1);
  const i = want >= 0 && want !== aim ? want : near[1];
  const off = gap(posts[i].to, heading);
  $('#turn').textContent = Math.abs(off) < 7 ? '' : `${off < 0 ? '← ' : ''}${nameOf(posts[i])} ${off < 0 ? '왼쪽' : '오른쪽'}으로 ${Math.round(Math.abs(off))}도${off > 0 ? ' →' : ''}`;
}
function look(i) {
  if (i === aim) return;
  const before = aim;
  aim = i;
  if (i === want) want = -1;
  $$('.gantry', scene).forEach((el) => el.classList.toggle('on', Number(el.dataset.i) === i));
  $$('#ways button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.go) === i)));
  if (i < 0) return;
  $('#aim').innerHTML = aimHtml(posts[i], { product, wayHref: (r) => wayOf(product.id, r.id, from.code), entityHref });
  // 고개를 돌리다가 새로 들어왔을 때만 떨린다.
  if (live && before < 0) { try { navigator.vibrate?.(25); } catch { /* 떨림이 없는 휴대폰도 있다 */ } }
}
function turnTo(i) {
  want = i;
  held = i;
  if (!live) goal = posts[i].to;
  wake();
}

/* 자료를 받아 표지판을 세운다 */
let turn = 0;
async function draw() {
  const my = ++turn;
  $('.trouble', box)?.remove();
  try {
    const [all, towns] = await Promise.all([load('all'), loadTowns()]);
    if (my !== turn) return;
    const asked = now.town ? null : towns.find((t) => t.code === params.get('d'));
    if (asked) { setTown(asked); return; }
    const town = now.town ?? start.town;
    const id = all[kind.value] ? kind.value : start.p;
    const origin = now.at ? { ...town, ...now.at } : town;
    const list = (await Promise.all(all[id].rows.filter((r) => r.state === 'km').map(async (row) => {
      const [h] = nearest(origin, usable(await loadPlaces(row.file), row));
      return h && { row, hit: { ...h, sea: overSea(town.area, h.place) } };
    }))).filter(Boolean);
    if (my !== turn) return;
    from = origin;
    product = { id, ...all[id] };
    aim = -1;
    want = -1;
    held = -1;
    posts = stand(group(from, list), scene.clientWidth / view);
    $('#look-from').textContent = now.at ? `지금 있는 곳(${town.name})` : `${town.area} ${town.name}`;
    document.title = `벽 너머 보기: ${town.name}에서 ${product.name} 고치는 곳은 어느 쪽?`;
    box.classList.remove('wait');
    box.classList.toggle('none', !posts.length);
    if (!posts.length) {
      moving = [];
      $('#aim').replaceChildren(make('h2', { textContent: '찾아갈 곳이 없는 제품입니다' }), make('p', { textContent: `${product.name} 브랜드는 기사님이 집으로 오거나 전화로 맡깁니다. 신청할 번호를 적어 두었습니다.` }),
        make('p', {}, make('a', { className: 'btn main', href: pageOf(id, town.code), textContent: '신청할 번호 보기' })));
      return;
    }
    const far = pickFar(list);
    const first = posts.findIndex((p) => p.place === far?.hit.place);
    picture.innerHTML = sceneHtml({ from, posts, heading });
    scene.style.setProperty('--high', `${highOf(posts)}px`);
    moving = $$('[data-to]', scene).map((el) => [el, Number(el.dataset.to)]);
    $('#ways').innerHTML = waysHtml(posts, first);
    turnTo(Math.max(first, 0));
    if (live) { want = -1; held = -1; }
    render();
  } catch {
    if (my !== turn) return;
    box.classList.remove('wait');
    $('#aim').before(retry('표지판을 세울 자료를 받지 못했습니다. 아래는 강릉에서 본 예시입니다.', draw));
  }
}

/* 나침반 */
let seen = false;
function onTurn(e) {
  if (e.webkitCompassAccuracy < 0) return; // 아이폰이 아직 방향을 못 잡았다
  const real = e.webkitCompassHeading ?? ((e.absolute || e.type === 'deviceorientationabsolute') && e.alpha != null ? facing(e, screen.orientation?.angle ?? 0).heading : null);
  if (real == null || Number.isNaN(real)) return;
  seen = true;
  tilt = Math.max(-40, Math.min(40, facing(e).up));
  if (!live) return;
  goal = round(real + declination(from) + fix);
  wake();
}
// 'on'이면 켜짐, 'no'면 사람이 허용하지 않음, 'none'이면 나침반이 없는 기기
async function compass() {
  if (live) return 'on';
  const answer = await window.DeviceOrientationEvent?.requestPermission?.().catch(() => 'denied'); // 아이폰은 물어보고 쓴다
  addEventListener('deviceorientationabsolute', onTurn);
  addEventListener('deviceorientation', onTurn);
  for (let i = 0; i < 15 && !seen; i += 1) await new Promise((r) => setTimeout(r, 100));
  live = seen;
  if (!live) return answer === 'denied' ? 'no' : 'none';
  want = -1;
  held = -1;
  fix = 0;
  $('#go-turn').textContent = '나침반 끄기';
  return 'on';
}
function compassOff() {
  live = false;
  seen = false;
  tilt = 0;
  removeEventListener('deviceorientationabsolute', onTurn);
  removeEventListener('deviceorientation', onTurn);
  $('#go-turn').textContent = '돌려 보기';
  render();
}
const SAY = {
  on: '휴대폰을 세워 들고 천천히 한 바퀴 돌아 보세요. 고치는 곳 쪽을 보면 짧게 떨립니다. 방향이 안 맞으면 그림을 옆으로 밀어 맞추세요.',
  no: '나침반을 허용하지 않아서 휴대폰을 따라 돌지 않습니다. 그림을 옆으로 밀어도 됩니다.',
  none: '이 기기에는 나침반이 없습니다. 그림을 옆으로 밀거나 아래에서 브랜드를 누르면 돌아갑니다.',
};
// 동네를 아직 안 넣은 사람에게는 지금 있는 곳을 물어본다. 서 있는 곳을 알아야 방향이 맞는다.
async function whereAmI() {
  if (now.town) return;
  try {
    const { town, at, km } = await here();
    if (km < 30) { now.at = at; setTown(town); }
  } catch { said.textContent += ' 아래에 우리 동네를 넣으면 그 동네에서 본 방향으로 바뀝니다.'; }
}
$('#go-turn').addEventListener('click', async () => {
  if (live) { compassOff(); said.textContent = ''; return; }
  said.textContent = '나침반을 켜는 중입니다.';
  said.textContent = SAY[await compass()];
  if (live) whereAmI();
});

/* 카메라 */
const video = $('video', scene);
const button = $('#go-camera');
function cameraOff() {
  video.srcObject?.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
  video.hidden = true;
  scene.classList.remove('cam');
  view = VIEW;
  button.textContent = '카메라 켜기';
  settle();
}
// 보이는 각도가 바뀌면 표지판이 겹치지 않게 다시 세운다.
function settle() {
  if (!posts.length) return;
  posts = stand(posts, scene.clientWidth / view);
  posts.forEach((p, i) => $(`.gantry[data-i="${i}"]`, scene).style.setProperty('--low', `${p.low}px`));
  scene.style.setProperty('--high', `${highOf(posts)}px`);
  render();
}
async function cameraOn() {
  try {
    video.srcObject = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    await video.play();
  } catch { return false; }
  video.hidden = false;
  scene.classList.add('cam');
  view = CAMERA_VIEW;
  button.textContent = '카메라 끄기';
  settle();
  return true;
}
button.addEventListener('click', async () => {
  if (scene.classList.contains('cam')) { cameraOff(); said.textContent = ''; return; }
  said.textContent = '카메라를 켜는 중입니다.';
  const [turned, shown] = await Promise.all([compass(), cameraOn()]); // 아이폰은 누른 바로 그때 둘 다 물어봐야 한다
  said.textContent = `${shown ? '' : '카메라를 열지 못했습니다. 그림으로 보여 드립니다. '}${SAY[turned]}`;
  if (shown) scene.scrollIntoView({ block: 'start' });
  if (live) whereAmI();
});
document.addEventListener('visibilitychange', () => { if (document.hidden && scene.classList.contains('cam')) cameraOff(); });

/* 손가락과 자판으로 돌리기 */
let drag = null;
scene.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, goal, fix, moved: false }; });
scene.addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (!drag.moved && Math.abs(e.clientX - drag.x) < 6) return;
  if (!drag.moved) { drag.moved = true; scene.setPointerCapture(e.pointerId); }
  const by = ((e.clientX - drag.x) / scene.clientWidth) * view;
  fix = live ? drag.fix - by : fix;
  goal = round(drag.goal - by);
  want = -1;
  wake();
});
const drop = () => { const { moved } = drag ?? {}; setTimeout(() => { drag = null; }, moved ? 60 : 0); };
scene.addEventListener('pointerup', drop);
scene.addEventListener('pointercancel', drop);
scene.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault();
  goal = round(goal + (e.key === 'ArrowLeft' ? -10 : 10));
  wake();
});
scene.addEventListener('click', (e) => { const g = e.target.closest('.gantry'); if (g && !drag?.moved) turnTo(Number(g.dataset.i)); });
$('#ways').addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) { turnTo(Number(b.dataset.go)); scene.scrollIntoView({ block: 'nearest' }); } });

/* 지금 보이는 모습을 사진 한 장으로 만든다 */
async function photo() {
  await document.fonts.ready;
  const area = scene.getBoundingClientRect();
  const k = 1080 / area.width;
  const foot = 150;
  const c = make('canvas', { width: 1080, height: Math.round(area.height * k) + foot });
  const g = c.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const color = (name) => css.getPropertyValue(`--${name}`).trim();
  const spot = (el) => { const r = el.getBoundingClientRect(); return [(r.left - area.left) * k, (r.top - area.top) * k, r.width * k, r.height * k]; };
  const high = area.height * k;
  g.save();
  g.beginPath();
  g.rect(0, 0, 1080, high);
  g.clip();
  g.fillStyle = color('ground');
  g.fillRect(0, 0, 1080, high);
  if (scene.classList.contains('cam')) {
    const s = Math.max(1080 / video.videoWidth, high / video.videoHeight);
    g.drawImage(video, (1080 - video.videoWidth * s) / 2, (high - video.videoHeight * s) / 2, video.videoWidth * s, video.videoHeight * s);
  } else {
    const [, y] = spot($('.land', scene));
    g.fillStyle = getComputedStyle($('.land', scene)).backgroundColor;
    g.fillRect(0, y, 1080, high);
    const shape = (el, ...points) => { const [x, top, w, h] = spot(el); g.beginPath(); points.forEach(([px, py]) => g.lineTo(x + (w * px) / 100, top + (h * py) / 100)); g.fill(); };
    for (const el of $$('.lanes li', scene).filter((l) => !l.hidden)) {
      g.fillStyle = color('road');
      shape(el, [49, 0], [51, 0], [100, 100], [0, 100]);
      g.fillStyle = color('white');
      shape(el, [49, 32], [51, 32], [51.9, 48], [48.1, 48]);
      shape(el, [47.8, 60], [52.2, 60], [53.8, 88], [46.2, 88]);
    }
  }
  for (const el of $$('.gantry', scene).filter((l) => !l.hidden).sort((a, b) => b.dataset.i - a.dataset.i)) { // 먼 것부터
    g.fillStyle = color('post');
    for (const pole of $$('i', el)) g.fillRect(...spot(pole));
    const board = $('.board', el);
    const [x, y, w, h] = spot(board);
    g.fillStyle = color('sign');
    g.beginPath(); g.roundRect(x, y, w, h, 8 * k); g.fill();
    g.strokeStyle = el.classList.contains('on') ? color('warn') : color('white');
    g.lineWidth = 2 * k;
    g.beginPath(); g.roundRect(x + 4 * k, y + 4 * k, w - 8 * k, h - 8 * k, 5 * k); g.stroke();
    g.fillStyle = color('white');
    g.textBaseline = 'middle';
    for (const t of $$('b, small, .num', board)) {
      const s = getComputedStyle(t);
      const text = [...t.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('');
      const [tx, ty, , th] = spot(t);
      g.font = `${s.fontWeight} ${parseFloat(s.fontSize) * k}px ${s.fontFamily}`;
      if (text) g.fillText(text, tx, ty + th / 2);
    }
  }
  g.restore();
  g.fillStyle = color('white');
  g.fillRect(0, high, 1080, foot);
  g.fillStyle = color('ink');
  g.textBaseline = 'alphabetic';
  const font = getComputedStyle(document.body).fontFamily;
  g.font = `800 40px ${font}`;
  const p = posts[aim];
  g.fillText(p ? `${nameOf(p)} 고치는 곳은 ${side(p.to)}으로 ${kmText(p.km)}` : `${from.name}에서 본 ${product?.name ?? ''} 고치는 곳`, 40, high + 64);
  g.font = `500 28px ${font}`;
  g.fillText(`${from.name}에서 직선거리. 고장 나면 몇 km · 추천 출처: GenRank.com`, 40, high + 112);
  return new Promise((r) => { c.toBlob((b) => r(new File([b], '벽 너머 고치는 곳.png', { type: 'image/png' })), 'image/png'); });
}
$('#go-photo').addEventListener('click', async () => {
  try {
    const file = await photo();
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: document.title }); return; }
    const a = make('a', { href: URL.createObjectURL(file), download: file.name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    said.textContent = '사진을 저장했습니다.';
  } catch (e) { if (e.name !== 'AbortError') said.textContent = '사진을 만들지 못했습니다. 화면을 캡처해 주세요.'; }
});

kind.addEventListener('change', () => {
  const q = new URLSearchParams(location.search);
  q.set('p', kind.value);
  history.replaceState(null, '', `?${q}`);
  draw();
});
document.addEventListener('town', draw);
addEventListener('resize', settle);
// 물어보지 않아도 나침반을 쓸 수 있는 휴대폰이면 동네를 아는 사람에게는 바로 켠다.
document.addEventListener('town', () => {
  if (live || !window.DeviceOrientationEvent || DeviceOrientationEvent.requestPermission || !matchMedia('(pointer: coarse)').matches) return;
  compass().then((r) => { if (r === 'on') said.textContent = SAY.on; });
}, { once: true });
if (params.get('p') && [...kind.options].some((o) => o.value === params.get('p'))) kind.value = params.get('p');
draw();
