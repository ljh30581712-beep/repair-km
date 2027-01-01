// 외쳐 보기의 지도. 외친 곳이 한가운데이고, 소리가 지나간 동네마다 불이 켜진다.
import { nameOf } from './look.js';
import { SPEED, timeText } from './shout.js';
import { kmText } from './sign.js';

const COLOR = { sea: '#16201d', land: '#2b302f', off: '#6a7672', on: '#f2b705', white: '#fff', sign: '#0b6a4a', me: '#1c4f9c', name: '#b3bfbb' };
const STEPS = [1200, 600, 300, 180, 120, 60, 30, 20, 10, 5, 3, 2, 1]; // 외치기 전에 그려 두는 동그라미(초)

// m: { W, H, s: 1km가 몇 px인지, clock: 외친 뒤 몇 초, state, force: 외친 크기, loud: 지금 들리는 크기, shore, dots, areas, cities, posts, used: 지도 위에 얹은 글자의 자리 }
export function drawMap(pen, m) {
  const { W, H, s, state } = m;
  const cx = W / 2;
  const cy = H / 2;
  const r = m.clock * SPEED;
  const at = (p) => [cx + p.x * s, cy + p.y * s];
  const inside = (x, y, gap = 0) => x > gap && x < W - gap && y > gap && y < H - gap;
  const face = (px, weight = 800) => { pen.font = `${weight} ${px}px "Sign Num", "Sign KR", sans-serif`; };
  const ring = (q, width, alpha) => { if (q <= 0) return; pen.globalAlpha = alpha; pen.lineWidth = width; pen.beginPath(); pen.arc(cx, cy, q, 0, 7); pen.stroke(); pen.globalAlpha = 1; };
  const box = (x, y, w, h, round) => { pen.beginPath(); if (pen.roundRect) pen.roundRect(x, y, w, h, round); else pen.rect(x, y, w, h); };
  // 글자끼리 겹치지 않게 이미 쓴 자리를 적어 둔다.
  const taken = [[cx - 20, cy - 20, 40, 40], ...(m.used ?? [])];
  const free = (x, y, w, h) => x >= 4 && y >= 4 && x + w <= W - 4 && y + h <= H - 4 && !taken.some(([a, b, c, d]) => x < a + c && a < x + w && y < b + d && b < y + h);
  const word = (text, x, y, color) => { pen.lineJoin = 'round'; pen.lineWidth = 4; pen.strokeStyle = COLOR.sea; pen.strokeText(text, x, y); pen.fillStyle = color; pen.fillText(text, x, y); };
  pen.textBaseline = 'middle';
  pen.textAlign = 'center';

  // 바다와 땅. 바닷가 테두리가 성기어서, 가까이 갈수록 바다를 지우고 온통 땅으로 칠한다.
  pen.fillStyle = COLOR.sea;
  pen.fillRect(0, 0, W, H);
  pen.fillStyle = COLOR.land;
  const near = Math.max(0, Math.min(1, (s - 5) / 9));
  if (near) { pen.globalAlpha = near; pen.fillRect(0, 0, W, H); pen.globalAlpha = 1; }
  if (near < 1) {
    pen.beginPath();
    for (const line of m.shore) { line.forEach((p, i) => { const [x, y] = at(p); if (i) pen.lineTo(x, y); else pen.moveTo(x, y); }); pen.closePath(); }
    pen.fill();
  }

  // 읍·면·동. 소리가 막 닿은 곳은 희고 크게 켜졌다가 노란 불로 남는다. 같은 색끼리 모아 한 번에 칠한다.
  const big = 1.3 + 2.7 * Math.max(0, Math.min(1, Math.log(s / 0.7) / Math.log(140)));
  const flash = Math.max(0.12 * r, 0.25);
  const lamps = { off: new Path2D(), on: new Path2D(), white: new Path2D() };
  for (const p of m.dots) {
    const [x, y] = at(p);
    if (!inside(x, y, -6)) continue;
    const lit = r > 0 && p.d <= r;
    const fresh = lit && state === 'flying' ? Math.max(0, 1 - (r - p.d) / flash) : 0;
    const q = big * (lit ? 1.15 + 0.9 * fresh : 1);
    const lamp = lamps[lit ? (fresh > 0.45 ? 'white' : 'on') : 'off'];
    lamp.moveTo(x + q, y);
    lamp.arc(x, y, q, 0, 7);
  }
  for (const c of ['off', 'on', 'white']) { pen.fillStyle = COLOR[c]; pen.fill(lamps[c]); }

  // 소리의 앞머리와 뒤따르는 두 겹. 크게 외칠수록 굵다. 외치기 전에는 몇 분이면 어디까지 가는지 보여 준다.
  pen.strokeStyle = COLOR.on;
  if (state === 'flying' || state === 'done') { ring(r * s, 2.5 + 4 * m.force, 1); ring(r * s - 13, 2, 0.55); ring(r * s - 25, 1.5, 0.28); }
  if (state === 'listening') ring(22 + 90 * m.loud, 3, 1);
  if (state === 'idle') {
    let last = Infinity;
    face(14);
    for (const t of STEPS) {
      const q = t * SPEED * s;
      if (q > Math.min(cx, cy) + 30 || q < 34 || last - q < 40) continue;
      last = q;
      pen.strokeStyle = COLOR.on;
      ring(q, 1.5, 0.5);
      const x = cx + q * 0.77;
      const y = cy - q * 0.64;
      if (!inside(x, y, 16)) continue;
      word(timeText(t), x, y, COLOR.on);
      taken.push([x - 18, y - 9, 36, 18]);
    }
  }

  // 표지판. 나와 너무 가까우면 빼고, 화면 밖에 있으면 가장자리에 어느 쪽인지 적는다.
  for (const p of m.posts) {
    const [x, y] = at(p);
    const heard = r > 0 && r >= p.d;
    const answered = r > 0 && r >= 2 * p.d;
    const name = nameOf(p.post);
    const km = kmText(p.d);
    face(15);
    const seen = inside(x, y, 6);
    if (p.d * s < 34) continue;
    const arrow = seen ? 0 : 19; // 화면 밖이면 그쪽을 가리키는 화살표를 앞에 단다
    const w = arrow + pen.measureText(name).width + pen.measureText(km).width + 30;
    const h = seen ? 32 : 28;
    const k = Math.min((cx - 10) / Math.abs(p.x || 1e-6), (cy - 10) / Math.abs(p.y || 1e-6));
    const ex = seen ? x : cx + p.x * k;
    const ey = seen ? y : cy + p.y * k;
    const fix = ([a, b]) => [Math.max(5, Math.min(W - w - 5, a)), seen ? b : Math.max(5, Math.min(H - h - 5, b))];
    const tries = seen
      ? [[x - w / 2, y - h - 12], [x - w / 2, y + 12], [x + 14, y - h / 2], [x - w - 14, y - h / 2], [x - w / 2, y - 2 * h - 20], [x - w / 2, y + h + 20]]
      : [0, 1, -1, 2, -2, 3, -3].map((i) => [ex - w / 2, ey - h / 2 + i * (h + 5)]);
    const spot = tries.map(fix).find(([a, b]) => free(a, b, w, h));
    if (seen) { pen.fillStyle = COLOR.white; pen.strokeStyle = COLOR.sea; pen.lineWidth = 2; pen.fillRect(x - 4, y - 4, 8, 8); pen.strokeRect(x - 5, y - 5, 10, 10); }
    if (!spot) continue;
    const [left, top] = spot;
    taken.push([left - 3, top - 3, w + 6, h + 6]);
    if (seen && answered) taken.push([left + w - 24, top - 22, 44, 24]); // "네!" 말풍선 자리
    if (seen) {
      pen.strokeStyle = COLOR.name; pen.lineWidth = 2.5; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(Math.max(left + 6, Math.min(left + w - 6, x)), Math.max(top, Math.min(top + h, y))); pen.stroke();
      pen.fillStyle = COLOR.sign; box(left, top, w, h, 6); pen.fill();
      pen.strokeStyle = heard ? COLOR.on : COLOR.white; pen.lineWidth = heard ? 3 : 1.6; box(left + 3.5, top + 3.5, w - 7, h - 7, 4); pen.stroke();
    } else {
      pen.fillStyle = COLOR.sea; box(left, top, w, h, 6); pen.fill();
      pen.strokeStyle = COLOR.off; pen.lineWidth = 1.5; pen.stroke();
      pen.save(); pen.translate(left + 17, top + h / 2); pen.rotate(Math.atan2(p.y, p.x));
      pen.fillStyle = COLOR.on; pen.beginPath(); pen.moveTo(9, 0); pen.lineTo(-7, 6); pen.lineTo(-3.5, 0); pen.lineTo(-7, -6); pen.fill(); pen.restore();
    }
    pen.fillStyle = COLOR.white;
    pen.textAlign = 'left'; pen.fillText(name, left + arrow + 11, top + h / 2 + 1);
    pen.textAlign = 'right'; pen.fillText(km, left + w - 11, top + h / 2 + 1);
    pen.textAlign = 'center';
    if (seen && answered) { face(16); pen.fillStyle = COLOR.white; box(left + w - 22, top - 20, 40, 26, 8); pen.fill(); pen.fillStyle = COLOR.sea; pen.fillText('네!', left + w - 2, top - 6); }
  }

  // 이름. 가까이에서는 읍·면·동, 멀어지면 시·군·구, 더 멀어지면 큰 도시. 겹치면 먼 쪽을 뺀다.
  face(13, 600);
  for (const p of s > 11 ? m.dots.slice(0, 60) : s > 2.6 ? m.areas : m.cities) {
    const [x, y] = at(p);
    const w = pen.measureText(p.name).width + 6;
    if (!free(x - w / 2, y + 7, w, 17)) continue;
    taken.push([x - w / 2, y + 7, w, 17]);
    word(p.name, x, y + 16, r > 0 && r >= p.d ? COLOR.white : COLOR.name);
  }

  // 외친 사람
  pen.fillStyle = COLOR.me; pen.strokeStyle = COLOR.white; pen.lineWidth = 2.5; pen.beginPath(); pen.arc(cx, cy, 15, 0, 7); pen.fill(); pen.stroke();
  pen.fillStyle = COLOR.white; face(15); pen.fillText('나', cx, cy + 1);
}
