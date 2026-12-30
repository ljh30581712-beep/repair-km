// AI 답에 km 달기. 붙여 넣은 글은 이 기기 안에서만 읽는다.
import { $, copy, load, loadPlaces, now, pageOf, retry, wayOf } from './base.js';
import { annotate, findBrands, guessProduct } from './mentions.js';
import { actsHtml, esc, farHtml, headHtml, kmText, nearest, overSea, underHtml, usable, withAlt } from './sign.js';

const box = $('#paste');
const input = $('#answer');
const kind = $('#kind');
const said = $('#paste-said');
let chosen = false; // 제품을 직접 골랐으면 글을 보고 바꾸지 않는다
let copied = '';
let turn = 0;

const mentionRow = (b, row, hit, i, town, p) => {
  const name = `<b>${esc(b.name)}</b><small>${esc(row.state === 'km' ? hit.place.addr : '')}</small>`;
  return `<li class="row"><span class="shield"><span class="sr">글에 나온 순서 </span>${i + 1}</span>
<div class="who">${b.page ? `<a href="${pageOf(`brand/${b.id}`, town.code)}">${name}</a>` : name}</div>
<div class="far">${farHtml(row, hit)}</div>
<div class="under">${underHtml(row, hit, (r) => pageOf(`brand/${r.id}`, town.code))}</div>
${actsHtml({ ...row, id: b.id, name: b.name }, hit, (r) => wayOf(p, r.id, town.code))}</li>`;
};

async function read() {
  const text = input.value.replace(/\*\*|__|^#{1,4} /gm, ''); // 굵게, 제목 표시만 걷어 낸다
  if (!text.trim()) return;
  const my = ++turn;
  const town = now.town ?? JSON.parse(box.dataset.town);
  $('.trouble', box)?.remove();
  try {
    const names = await load('names');
    if (!chosen) { const guess = guessProduct(text, names.products.map(([id, , words]) => [id, words])); if (guess) kind.value = guess; }
    const at = names.products.findIndex(([id]) => id === kind.value);
    const found = findBrands(text, names.brands, kind.value);
    const byId = new Map(names.brands.map((b) => [b.id, b]));
    const got = new Map(await Promise.all(found.map(async ({ id }) => {
      const row = names.how[byId.get(id).how[at]];
      if (row.state !== 'km') return [id, { row, hit: null }];
      const [h] = nearest(town, usable(await loadPlaces(row.file), row));
      return [id, { row, hit: withAlt({ ...h, sea: overSea(town.area, h.place) }, row.alt ? nearest(town, await loadPlaces('himart'))[0] : null) }];
    })));
    if (my !== turn) return;
    const product = names.products[at][1];
    if (!found.length) {
      said.textContent = '아는 브랜드 이름을 찾지 못했습니다. 제품 이름이 들어 있는 부분까지 붙여 넣어 주세요.';
      return;
    }
    const sign = (id) => { const { row, hit } = got.get(id); return hit ? { text: `${hit.place.label}${row.via ? ' 접수' : ''} ${kmText(hit.km)}` } : { text: row.word, call: row.state !== 'come' }; };
    const out = annotate(text, found, sign, esc);
    copied = `${out.plain}\n\n${town.name}에서 고치는 곳까지 직선거리. 고장 나면 몇 km: ${location.href.split('?')[0]}`;
    $('#noted').innerHTML = out.html;
    $('#noted-title').textContent = `${town.name}에서 잰 거리를 달았습니다`;
    $('#noted-do').hidden = false;
    $('#noted-said').textContent = '';
    const board = $('#noted-board');
    const rows = found.map(({ id }) => ({ b: byId.get(id), ...got.get(id) }));
    $('.sign-top', board).innerHTML = headHtml({ town: town.name, name: product, rows: rows.map((r) => r.row) });
    $('ol', board).innerHTML = rows.map(({ b, row, hit }, i) => mentionRow(b, row, hit, i, town, kind.value)).join('');
    said.textContent = `브랜드 ${found.length}개를 찾았습니다.`;
    document.title = `${product} 추천 답에 km 달기`;
  } catch {
    if (my !== turn) return;
    said.after(retry('거리를 잴 자료를 받지 못했습니다. 인터넷 연결을 확인해 주세요.', () => read()));
  }
}

let wait = 0;
input.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(read, 250); });
kind.addEventListener('change', () => { chosen = true; if (!input.value.trim()) input.value = box.dataset.sample; read(); });
document.addEventListener('town', () => { if (!input.value.trim()) input.value = box.dataset.sample; read(); });
$('#paste-in').addEventListener('click', async () => {
  try {
    const text = await navigator.clipboard.readText();
    if (!text.trim()) { said.textContent = '복사한 글이 없습니다. AI 답을 먼저 복사해 주세요.'; return; }
    input.value = text;
    chosen = false;
    read();
    $('#noted-title').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  } catch { input.focus(); said.textContent = '칸을 길게 눌러 붙여 넣어 주세요.'; }
});
$('#noted-copy').addEventListener('click', async () => { $('#noted-said').textContent = (await copy(copied)) ? '복사했습니다.' : '복사하지 못했습니다. 글을 길게 눌러 복사해 주세요.'; });
if (now.town) { input.value = box.dataset.sample; read().then(() => { input.value = ''; $('#noted-do').hidden = true; said.textContent = ''; $('#noted-title').textContent = `예시: ${now.town.name}에서 받은 답이라면`; }); }
