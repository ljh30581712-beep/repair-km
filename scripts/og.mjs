// 링크를 보낼 때 나오는 그림. 지역마다 다른 표지판을 그린다.
import { Resvg } from '@resvg/resvg-js';
import { esc } from './lib/html.mjs';
import { showKm } from './lib/geo.mjs';
import { modelName, reach } from './lib/model.mjs';

const KR = 800;
const MID = 500;

const frame = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#dfe5e3"/>
<rect x="250" y="560" width="22" height="70" fill="#84928d"/><rect x="928" y="560" width="22" height="70" fill="#84928d"/>
<rect x="40" y="36" width="1120" height="534" rx="34" fill="#0b6a4a"/><rect x="54" y="50" width="1092" height="506" rx="24" fill="none" stroke="#fff" stroke-width="5"/>
${inner}</svg>`;
const t = (x, y, size, s, { font = KR, anchor = 'start', fill = '#fff' } = {}) => `<text x="${x}" y="${y}" font-family="Gothic A1" font-weight="${font}" font-size="${size}" text-anchor="${anchor}" fill="${fill}">${esc(s)}</text>`;
const fit = (s, size, width) => Math.min(size, width / Math.max(1, [...s].reduce((a, c) => a + (/[가-힣]/.test(c) ? 0.92 : 0.56), 0)));

function rows(card, shown) {
  return shown.map((g) => ({ g, x: reach(card.town, card.region, g.brand) }))
    .filter(({ g }, i) => i < 2 || g.brand.id === 'lg').slice(0, 3)
    .map(({ g, x }, i) => {
      const y = 300 + i * 104;
      const mark = `<line x1="90" x2="1110" y1="${y - 72}" y2="${y - 72}" stroke="#5fa48c" stroke-width="2"/>`;
      const right = x.km == null
        ? `<rect x="${1110 - 190}" y="${y - 48}" width="190" height="62" rx="8" fill="#f2b705"/>${t(1015, y - 4, 38, x.text, { anchor: 'middle', fill: '#1b1600' })}`
        : (() => { const k = showKm(x.km); const u = k.unit.length > 2 ? 128 : 66; return t(1110, y, 40, k.unit, { anchor: 'end' }) + t(1110 - u, y, 76, k.n, { anchor: 'end' }) + t(1110 - u - k.n.length * 46 - 26, y, 42, x.place.label, { anchor: 'end' }); })();
      return `${mark}${t(90, y, 54, g.brand.name)}${t(90 + [...g.brand.name].length * 52 + 22, y, 28, modelName(g.top, g.brand).slice(0, 14), { font: MID })}${right}`;
    }).join('');
}

export async function drawCards({ cards, shown, week, fontDir }) {
  const font = { fontFiles: [`${fontDir}GothicA1-Medium.ttf`, `${fontDir}GothicA1-ExtraBold.ttf`], loadSystemFonts: false, defaultFontFamily: 'Gothic A1' };
  const foot = t(1110, 532, 24, `출처: GenRank.com${week ? `, ${week.week.replaceAll('-', '. ')}. 주` : ''}`, { font: MID, anchor: 'end' });
  return cards.map((c) => {
    const size = fit(c.title, 62, 1000);
    const inner = c.region
      ? `${t(90, 128, size, c.title)}${t(90, 188, 32, `${c.sub} 잰 직선거리`, { font: MID })}${rows(c, shown)}`
      : `${t(90, 280, fit(c.title, 84, 1000), c.title)}${t(90, 360, 42, c.sub, { font: MID })}${t(90, 500, 40, '고장 나면 몇 km')}${foot}`;
    const png = new Resvg(frame(inner), { font, fitTo: { mode: 'width', value: 1200 } }).render().asPng();
    return [c.id, png];
  });
}
