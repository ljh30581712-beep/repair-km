// 저장해 둔 파일을 읽어 화면을 만드는 데 쓸 값으로 묶는다.
import { readFile, readdir } from 'node:fs/promises';
import { distance, nearest } from './geo.mjs';

const ROOT = new URL('../../', import.meta.url);
const json = async (path, fallback) => {
  try { return JSON.parse(await readFile(new URL(path, ROOT), 'utf8')); } catch (e) {
    if (fallback !== undefined && e.code === 'ENOENT') return fallback;
    throw e;
  }
};

export async function loadAll(genrankDir = 'data/genrank/') {
  const [{ brands, checked }, regions, townRows, himart, status] = await Promise.all([
    json('data/brands.json'), json('data/regions.json'), json('data/towns.json'),
    json('data/places/himart.json'), json(`${genrankDir}status.json`, {}),
  ]);
  for (const b of brands) b.places = b.centers.file ? await json(`data/places/${b.centers.file}.json`) : [];

  const byCode = new Map(regions.map((r) => [r.code, { ...r, towns: [] }]));
  for (const [code, name, sgg, la, lo] of townRows) byCode.get(sgg).towns.push({ code, name, la, lo });
  for (const r of byCode.values()) r.repTown = r.towns.find((t) => t.code === r.rep);

  const files = (await readdir(new URL(`${genrankDir}weeks/`, ROOT)).catch(() => [])).filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort();
  const weeks = await Promise.all(files.map((f) => json(`${genrankDir}weeks/${f}`)));
  return { brands, checked, regions: [...byCode.values()], himart, status, weeks, week: weeks.at(-1) ?? null };
}

// 이름에 브랜드가 둘 나오면 먼저 적힌 쪽으로 본다. AI가 '드리미 Qrevo'처럼 섞어 쓸 때가 있다.
export function brandOf(name, brands) {
  const n = `${name.toLowerCase()} `;
  let best = null;
  for (const brand of brands) {
    for (const w of brand.match) {
      const at = n.indexOf(w.toLowerCase());
      if (at >= 0 && (!best || at < best.at)) best = { brand, at };
    }
  }
  return best?.brand;
}

// AI 답에 나온 제품 이름을 브랜드로 묶는다. 'Qrevo'처럼 제품 이름으로도 찾는다.
export function groupBrands(week, brands) {
  const groups = new Map();
  const rest = [];
  for (const e of week?.entities ?? []) {
    const brand = brandOf(e.name, brands);
    if (!brand) { rest.push(e); continue; }
    if (!groups.has(brand.id)) groups.set(brand.id, { brand, items: [] });
    groups.get(brand.id).items.push(e);
  }
  const named = (week?.answers ?? []).map((a) => new Set(a.named.map((n) => brandOf(n.name, brands)?.id)));
  const list = [...groups.values()].map((g) => ({
    ...g,
    top: g.items[0],
    now: named.filter((s) => s.has(g.brand.id)).length,
    sum: g.items.reduce((a, e) => a + e.mentions, 0),
  }));
  list.sort((a, b) => b.top.mentions - a.top.mentions || b.sum - a.sum || b.now - a.now);
  return { list, rest };
}

// 한 주의 답에서 브랜드마다 몇 개의 답에 나왔는지 센다.
function tally(week, brands) {
  const answers = week.answers.filter((a) => a.ok);
  const n = new Map();
  for (const a of answers) {
    const ids = new Set(a.named.map((e) => brandOf(e.name, brands)?.id).filter(Boolean));
    for (const id of ids) n.set(id, (n.get(id) ?? 0) + 1);
  }
  return { total: answers.length, n };
}

// 지난주보다 나온 답의 비율이 0.3 넘게 달라진 브랜드(답이 6개면 2개 차이부터)
export function changes(week, before, brands) {
  if (!week || !before) return [];
  const a = tally(week, brands);
  const b = tally(before, brands);
  if (!a.total || !b.total) return [];
  return brands
    .map((brand) => ({ brand, now: a.n.get(brand.id) ?? 0, total: a.total, was: b.n.get(brand.id) ?? 0, totalWas: b.total }))
    .map((c) => ({ ...c, diff: c.now / c.total - c.was / c.totalWas }))
    .filter((c) => Math.abs(c.diff) >= 0.3)
    .sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff));
}

export function modelName(entity, brand) {
  let n = entity.name;
  for (const w of [`${brand.name}전자`, brand.name, ...brand.match.filter((m) => m.trim().length > 1)]) {
    const re = new RegExp(`^${w.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=[\\s])\\s*`, 'i');
    if (re.test(n)) { n = n.replace(re, ''); break; }
  }
  return n.trim() || entity.name;
}

const isIsland = (sido) => sido === '제주';

// 한 동네에서 한 브랜드를 어디서 고치는지
export function reach(from, region, brand) {
  const c = brand.centers;
  if (c.kind === 'partial') {
    const here = brand.places.filter((p) => p.addr.includes(` ${region.name} `));
    if (here.length) { const [n] = nearest(from, here); return { ...n, state: 'km' }; }
    return { state: 'wait', text: '받는 중' };
  }
  if (c.kind === 'list') {
    const [n] = nearest(from, brand.places);
    const sea = isIsland(region.sido) !== n.place.addr.startsWith('제주') || region.name === '울릉군';
    return { ...n, state: 'km', sea };
  }
  if (c.kind === 'todo') return { state: 'todo', text: '조사 전' };
  return { state: c.kind, text: c.sign };
}

export const dropPlaces = (from, himart, count = 3) => nearest(from, himart, count);
export { distance, nearest };
