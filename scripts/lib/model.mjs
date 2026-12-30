// 저장해 둔 파일을 읽어 화면을 만드는 데 쓸 값으로 묶는다.
import { readFile } from 'node:fs/promises';
import { nearest, overSea, unpack, usable, withAlt } from '../../src/sign.js';
import { brandOf, modelName } from './brand.mjs';

const ROOT = new URL('../../', import.meta.url);
const json = async (path, fallback) => {
  try { return JSON.parse(await readFile(new URL(path, ROOT), 'utf8')); } catch (e) {
    if (fallback !== undefined && e.code === 'ENOENT') return fallback;
    throw e;
  }
};
export const WINDOW = 4; // 몇 주치 답을 합쳐서 셀지

export async function loadAll({ genrank = 'data/genrank/' } = {}) {
  const [{ groups, products }, { brands, checked }, regions, townRows, status] = await Promise.all([
    json('data/products.json'), json('data/brands.json'), json('data/regions.json'), json('data/towns.json'),
    json(`${genrank}status.json`, {}),
  ]);
  for (const b of brands) b.places = b.file ? (await json(`data/places/${b.file}.json`, [])).map(unpack) : [];
  // 자기 센터 목록은 없지만 하이마트에서 접수하는 브랜드
  const himart = brands.find((b) => b.id === 'himart');
  for (const b of brands) if (!b.file && b.himart?.length) Object.assign(b, { via: true, file: 'himart', place: himart.place, places: himart.places });

  const byCode = new Map(regions.map((r) => [r.code, { ...r, towns: [] }]));
  for (const [code, name, sgg, la, lo] of townRows) byCode.get(sgg).towns.push({ code, name, la, lo });
  for (const r of byCode.values()) { r.repTown = r.towns.find((t) => t.code === r.rep); r.area = `${r.sido} ${r.name}`; }

  for (const p of products) {
    const saved = await json(`${genrank}products/${p.id}.json`, { weeks: [] });
    p.weeks = saved.weeks;
    p.week = saved.weeks.at(-1) ?? null;
    Object.assign(p, rank(p, brands));
  }
  const weeks = [...new Set(products.flatMap((p) => p.weeks.map((w) => w.week)))].sort();
  return { groups, products, brands, checked, regions: [...byCode.values()], status, week: weeks.at(-1) ?? null, before: weeks.at(-2) ?? null };
}

// 브라우저가 동네를 찾을 때 받는 표
export const townTable = (regions) => ({
  r: regions.map((r) => [r.path, r.area, r.rep]),
  t: regions.flatMap((r, i) => r.towns.map((t) => [t.code, t.name, i, t.la, t.lo])),
});

const okAnswers = (weeks) => weeks.flatMap((w) => w.answers.filter((a) => a.ok));

// 최근 4주 답마다 어떤 브랜드가 나왔는지 센다. 한 답에 같은 브랜드가 여러 번 나와도 한 번으로 센다.
export function rank(product, brands, span = WINDOW) {
  const answers = okAnswers(product.weeks.slice(-span));
  const found = new Map();
  const other = new Map();
  for (const a of answers) {
    const seen = new Set();
    for (const e of a.named) {
      const brand = brandOf(e.name, brands, product.id);
      if (!brand) { const o = other.get(e.name) ?? { ...e, count: 0 }; o.count += 1; other.set(e.name, o); continue; }
      const f = found.get(brand.id) ?? { brand, count: 0, items: new Map() };
      if (!seen.has(brand.id)) { f.count += 1; seen.add(brand.id); }
      const item = f.items.get(e.slug) ?? { ...e, count: 0, model: modelName(e.name, brand) };
      item.count += 1;
      f.items.set(e.slug, item);
      found.set(brand.id, f);
    }
  }
  const ranked = [...found.values()].map((f) => {
    const items = [...f.items.values()].sort((a, b) => b.count - a.count || a.name.length - b.name.length);
    return { brand: f.brand, count: f.count, items, top: items.find((x) => x.model) ?? items[0] };
  }).sort((a, b) => b.count - a.count || b.items.length - a.items.length || a.brand.name.localeCompare(b.brand.name, 'ko'));
  return { total: answers.length, ranked, other: [...other.values()].sort((a, b) => b.count - a.count) };
}

// 지난주보다 나온 답의 비율이 0.3 넘게 달라진 브랜드(답이 6개면 2개 차이부터)
export function changes(product, brands) {
  const [before, now] = product.weeks.slice(-2);
  if (!before || !now) return [];
  const tally = (week) => {
    const r = rank({ id: product.id, weeks: [week] }, brands);
    return { total: r.total, n: new Map(r.ranked.map((x) => [x.brand.id, x.count])) };
  };
  const a = tally(now);
  const b = tally(before);
  if (!a.total || !b.total) return [];
  return brands.map((brand) => ({ brand, product, now: a.n.get(brand.id) ?? 0, total: a.total, was: b.n.get(brand.id) ?? 0, totalWas: b.total }))
    .map((c) => ({ ...c, diff: c.now / c.total - c.was / c.totalWas }))
    .filter((c) => Math.abs(c.diff) >= 0.3)
    .sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff));
}

const mapSearch = (name) => `https://map.naver.com/p/search/${encodeURIComponent(`${name} 서비스센터`)}`;

// 이 브랜드의 이 제품은 어떻게 고치는지. 자기 센터 → 집으로 옴 → 하이마트 접수 → 전화 순서로 본다.
// 화면과 브라우저가 같이 쓰는 한 줄로 만든다.
export function fix(brand, product) {
  return { ...way(brand, product), phone: brand.phone, rough: brand.rough };
}
function way(brand, product) {
  const come = brand.come?.includes(product) ?? false;
  const drop = brand.himart?.includes(product) ?? false;
  const tip = brand.tips?.[product];
  const common = brand.takes ? undefined : brand.tip; // 받는 제품을 따로 적은 브랜드의 tip은 센터 이야기라 다른 방법에는 쓰지 않는다
  const go = Boolean(brand.file && brand.places.length) && !brand.via && (!brand.takes || brand.takes.includes(product));
  if (go && !(come && !brand.takes?.includes(product))) {
    return { state: 'km', file: brand.file, tag: brand.tag?.[product], skip: brand.drop?.[product], tip: tip ?? (brand.ask?.includes(product) ? '집으로 오는지 먼저 물어보기' : brand.tip), also: come, alt: drop, send: brand.send };
  }
  if (come) return { state: 'come', word: '집으로 옴', tip: tip ?? common ?? (brand.phone ? `${brand.phone}에 출장 신청` : '') };
  if (drop) return { state: 'km', file: 'himart', via: true, tip: '맡기면 7일 넘게 걸림' };
  if (brand.call) return { state: 'call', word: brand.call, tip: tip ?? common ?? brand.phone };
  return { state: 'none', word: '확인 못 함', find: brand.site ? { url: brand.site.url, label: '공식 찾기 화면' } : { url: mapSearch(brand.name.replace(/\(.*\)/, '')), label: '지도에서 찾아보기' } };
}

export const hasPage = (brand) => Boolean(brand.about || (brand.file && !brand.via));

// 표지판에 올릴 줄. 답 두 개 이상에 나온 브랜드를 많아도 일곱 줄까지 보여 준다.
// 고치는 곳을 확인하지 못한 브랜드는 네 번째까지만 올리고, 나머지는 아래에 이름만 적는다.
export function rows(product, limit = 7) {
  return product.ranked.filter((r) => r.count >= 2).slice(0, limit).map(({ brand, count, top }) => ({
    id: brand.id, name: brand.name, model: top.model, slug: top.slug, count, page: hasPage(brand), ...fix(brand, product.id),
  })).filter((r, i) => i < 4 || r.state !== 'none');
}

// 첫 화면 예시로 보여 줄 제품: 위쪽 다섯 브랜드의 센터를 직접 확인했고 거리가 서로 다른 것
export function goodExample(products, from, area, brands) {
  const score = (p) => {
    const top = p.rows.slice(0, 5);
    const own = top.filter((r) => (r.state === 'km' && !r.via) || r.state === 'come');
    const kms = own.map((r) => reach(from, area, r, brands)?.km).filter((k) => k != null);
    return own.length * 10 + new Set(kms.map((k) => Math.round(k / 10))).size * 8 + (p.total ? top[0].count / p.total : 0);
  };
  return [...products].sort((a, b) => score(b) - score(a))[0];
}

// 한 동네에서 제일 가까운 곳
const cache = new Map();
export function reach(from, area, row, brands) {
  if (row.state !== 'km') return null;
  const key = `${row.file}|${row.tag ?? ''}|${row.skip ?? ''}`;
  if (!cache.has(key)) cache.set(key, usable(brands.find((b) => b.file === row.file).places, row));
  const [hit] = nearest(from, cache.get(key));
  if (!hit) return null;
  const alt = row.alt ? nearest(from, brands.find((b) => b.id === 'himart').places)[0] : null;
  return withAlt({ ...hit, sea: overSea(area, hit.place) }, alt);
}
