// docs/design.md에 적은 화면 규칙을 시험으로 지킨다. 어기면 배포되지 않는다.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const css = ['tokens', 'style', 'phone', 'wide'].map((f) => read(`src/${f}.css`)).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({ sel: sel.trim(), body }));
const color = (name) => css.match(new RegExp(`--${name}: (#[0-9a-f]{3,6});`))[1];
const code = ['scripts/build.mjs', 'scripts/og.mjs', ...['src', 'scripts/lib'].flatMap((d) => readdirSync(new URL(`../${d}`, import.meta.url)).filter((f) => /\.m?js$/.test(f)).map((f) => `${d}/${f}`))].map((f) => [f, read(f)]);

test('그라데이션은 도로의 차선과 길에만 쓰고, 번지는 그림자와 유리 효과는 쓰지 않는다', () => {
  const road = /^(\.trip::after|\.bars i|\.road|\.road::before)$/;
  for (const { sel, body } of rules) {
    if (/gradient\(/.test(body)) assert.match(sel, road);
    if (/shadow:/.test(body)) assert.ok(/shadow: (none|inset)/.test(body) && !/shadow:[^;]*0 0 [1-9]/.test(body.replace(/inset 0 0 0 [\d.]+px/g, '')), sel);
    assert.ok(!/backdrop-filter|filter: *blur|border-left: *[1-9]/.test(body), sel);
  }
});

test('정해 둔 색 말고는 쓰지 않는다', () => {
  const palette = new Set(['#dfe5e3', '#16201d', '#3d4a46', '#b3bfbb', '#0b6a4a', '#5fa48c', '#1c4f9c', '#f2b705', '#1b1600', '#84928d', '#2b302f', '#fff',
    '#6a7672', '#e4efe9', '#c4ccc9', '#c6d0cc', '#cfe0d8', '#cfd6d3']);
  for (const [f, text] of [['스타일', css], ...code]) {
    for (const [c] of text.matchAll(/(?<!&)#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi)) assert.ok(palette.has(c.toLowerCase()), `${f} ${c}는 정해 둔 색이 아닙니다`);
  }
});

test('글자와 바탕의 밝기 차이가 4.5 : 1보다 크다', () => {
  const light = (hex) => { const h = hex.length === 4 ? hex.replace(/[0-9a-f]/g, '$&$&') : hex; return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0); };
  for (const [text, back] of [['ink', 'ground'], ['soft', 'ground'], ['white', 'sign'], ['white', 'shield'], ['white', 'road'], ['white', 'ink'], ['warn-ink', 'warn'], ['ink', 'white']]) {
    const [a, b] = [light(color(text)), light(color(back))].sort((x, y) => y - x);
    assert.ok((a + 0.05) / (b + 0.05) > 4.5, `${text} / ${back} ${((a + 0.05) / (b + 0.05)).toFixed(2)}`);
  }
});

test('README에 적은 휴대폰 배치와 색은 진짜 파일에 있는 줄이다', () => {
  const [, block] = read('README.md').match(/```css\n([\s\S]*?)```/);
  const lines = read('src/phone.css').split('\n');
  for (const line of block.trim().split('\n')) {
    if (line.startsWith(':root')) for (const [, name, value] of line.matchAll(/--([\w-]+): (#[0-9a-f]+);/g)) assert.equal(color(name), value, name);
    else assert.ok(lines.includes(line), line);
  }
});

test('글자는 13px보다 작게 쓰지 않는다', () => {
  for (const { sel, body } of rules) for (const [, n] of body.matchAll(/font-size: ([\d.]+)px/g)) assert.ok(Number(n) >= 13, `${sel} ${n}px`);
});

test('화면 문구에 이모지와 빈말을 쓰지 않는다', () => {
  for (const [f, text] of code) {
    const said = text.replace(/^\s*\/\/.*$/gm, '');
    assert.ok(!/\p{Extended_Pictographic}/u.test(said.replace(/©/g, '')), `${f} 이모지`);
    assert.ok(!/AI 기반|한눈에|인사이트|스마트한|혁신적|최적의|놀라운/.test(said), `${f} ${said.match(/.{0,20}(AI 기반|한눈에|인사이트|스마트한|혁신적|최적의|놀라운).{0,20}/)?.[0]}`);
  }
});
