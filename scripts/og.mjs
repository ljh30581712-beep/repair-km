// 링크를 보낼 때 나오는 그림. 지역과 제품마다 다른 표지판을 그린다.
import { Resvg } from '@resvg/resvg-js';
import { kmParts } from './lib/geo.mjs';
import { esc } from './lib/html.mjs';

const KR = 800;
const MID = 500;

const frame = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#dfe5e3"/>
<rect x="250" y="560" width="22" height="70" fill="#84928d"/><rect x="928" y="560" width="22" height="70" fill="#84928d"/>
<rect x="40" y="36" width="1120" height="534" rx="34" fill="#0b6a4a"/><rect x="54" y="50" width="1092" height="506" rx="24" fill="none" stroke="#fff" stroke-width="5"/>
${inner}</svg>`;
const t = (x, y, size, s, { font = KR, anchor = 'start', fill = '#fff' } = {}) => `<text x="${x}" y="${y}" font-family="Gothic A1" font-weight="${font}" font-size="${size}" text-anchor="${anchor}" fill="${fill}">${esc(s)}</text>`;
const wide = (s) => Math.max(1, [...s].reduce((a, c) => a + (/[가-힣]/.test(c) ? 0.98 : /[A-Z]/.test(c) ? 0.66 : 0.58), 0));
const fit = (s, size, width) => Math.min(size, width / wide(s));
const cut = (s, size, width) => { let out = s; while (out && wide(out) * size > width) out = out.slice(0, -1); return out === s ? s : `${out.trimEnd()}…`; };

function row({ name, sub, km, place, word }, i) {
  const y = 300 + i * 104;
  const mark = `<line x1="90" x2="1110" y1="${y - 72}" y2="${y - 72}" stroke="#5fa48c" stroke-width="2"/>`;
  let right;
  let used;
  if (km == null) {
    const w = wide(word) * 38 + 48;
    used = w;
    right = `<rect x="${1110 - w}" y="${y - 48}" width="${w}" height="62" rx="8" fill="${word === '집으로 옴' ? '#fff' : '#f2b705'}"/>${t(1110 - w / 2, y - 4, 38, word, { anchor: 'middle', fill: '#1b1600' })}`;
  } else {
    const [n, unit] = kmParts(km);
    const u = unit.length > 2 ? 112 : 66;
    used = u + n.length * 46 + 26 + wide(place) * 42;
    right = t(1110, y, 40, unit, { anchor: 'end' }) + t(1110 - u, y, 76, n, { anchor: 'end' }) + t(1110 - u - n.length * 46 - 26, y, 42, place, { anchor: 'end' });
  }
  const left = 90 + wide(name) * 54;
  const room = 1110 - used - left - 50;
  return `${mark}${t(90, y, 54, name)}${sub && room > 90 ? t(left + 22, y, 28, cut(sub, 28, room), { font: MID }) : ''}${right}`;
}

export function drawCards({ cards, week, fontDir }) {
  const font = { fontFiles: [`${fontDir}GothicA1-Medium.ttf`, `${fontDir}GothicA1-ExtraBold.ttf`], loadSystemFonts: false, defaultFontFamily: 'Gothic A1' };
  const foot = t(1110, 532, 24, `출처: GenRank.com${week ? `, ${week.replaceAll('-', '. ')}. 주` : ''}`, { font: MID, anchor: 'end' });
  return cards.map((c) => {
    const inner = c.rows
      ? `${t(90, 128, fit(c.title, 62, 1000), c.title)}${t(90, 188, 32, c.sub, { font: MID })}${c.rows.map(row).join('')}`
      : `${t(90, 280, fit(c.title, 84, 1000), c.title)}${t(90, 360, fit(c.sub, 42, 1000), c.sub, { font: MID })}${t(90, 500, 40, '고장 나면 몇 km')}${foot}`;
    return [c.id, new Resvg(frame(inner), { font, fitTo: { mode: 'width', value: 1200 } }).render().asPng()];
  });
}

// 휴대폰 홈 화면에 놓는 그림
export const drawIcon = (size) => new Resvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#0b6a4a"/><rect x="8" y="8" width="48" height="48" rx="8" fill="none" stroke="#fff" stroke-width="2.6"/><path d="M32 48V20M21.500 31L32 20.500L42.500 31" fill="none" stroke="#fff" stroke-width="6"/></svg>', { fitTo: { mode: 'width', value: size } }).render().asPng();
