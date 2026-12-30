// data/ 폴더의 자료로 dist/에 HTML을 만든다. 글자는 전부 HTML 안에 들어 있어 자바스크립트 없이도 읽힌다.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';
import { areaRowHtml, areaTableRow, distance, nearest, onlyNote, overSea, usable } from '../src/sign.js';
import { kmText, median } from './lib/geo.mjs';
import { entityUrl, esc, josa, jsonFor, kst, longDate, mapUrl, questionUrl, shortDate } from './lib/html.mjs';
import { changes, fix, goodExample, hasPage, loadAll, reach, rows as rowsOf, townTable } from './lib/model.mjs';
import { answerList, askCard, board, data, dotMap, finder, from, fullName, landShape, mapKey, others, plate, productPick, productSign, rowData, source, weekLabel } from './lib/parts.mjs';
import { repairCount } from './lib/week.mjs';
import { drawCards } from './og.mjs';

const ROOT = new URL('../', import.meta.url);
const OUT = new URL(process.env.OUT_DIR ? `${process.env.OUT_DIR}/` : 'dist/', ROOT);
const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? 'example/repair-km').split('/');
const SITE = (process.env.SITE_URL ?? `https://${owner}.github.io/${repo}`).replace(/\/$/, '');
const REPO = process.env.REPO_URL ?? `https://github.com/${owner}/${repo}`;
const INDEX = process.env.EXPLICIT_INDEX ? 'index.html' : '';
const NAME = '고장 나면 몇 km';

const ctx = await loadAll();
const { brands, products, groups, regions, status } = ctx;
for (const p of products) p.rows = rowsOf(p);
const pages = [];
const cards = [];

const home = regions.find((r) => r.name === '홍성군');
const inRows = (b) => products.filter((p) => p.rows.some((r) => r.id === b.id));
for (const b of brands) b.products = inRows(b);
const shop = brands.find((b) => b.id === 'himart');
shop.takesFrom = brands.filter((b) => b.via && b.products.some((p) => fix(b, p.id).via));
shop.products = products.filter((p) => p.rows.some((r) => r.via || r.alt));
// 거리를 재서 비교할 브랜드. 기사님이 오기만 하는 브랜드는 뺀다.
const listed = brands.filter((b) => b.places.length && !b.via && (b === shop || b.products.some((p) => fix(b, p.id).state === 'km')));
const makers = listed.filter((b) => b !== shop); // 하이마트는 접수만 받으므로 브랜드 수에 넣지 않는다
// '냉장고, TV, 노트북 말고 14가지'
const what = (b, n = 2) => {
  if (b === shop) { const names = b.takesFrom.map((x) => x.name); return `${names.slice(0, n).join(', ')} 말고 ${names.length - n}개 브랜드 접수`; }
  // 거리는 모든 센터에서 재므로, 어느 센터에서나 받는 제품만 적는다.
  const own = b.products.filter((p) => { const f = fix(b, p.id); return f.state === 'km' && !f.tag && !f.skip; }).map((p) => p.name);
  return own.length > n + 1 ? `${own.slice(0, n).join(', ')} 말고 ${own.length - n}가지` : own.join(', ');
};
// 첫 화면의 브랜드 목록. 고치는 방법이 같은 것끼리 묶는다.
const brandShelves = (href) => {
  const way = (b) => (listed.includes(b) ? '고치는 곳까지 거리를 재는 브랜드' : b.via ? '가까운 하이마트에 접수하는 브랜드' : b.come ? '기사님이 집으로 오는 브랜드' : '전화나 온라인으로 접수하는 브랜드');
  const list = brands.filter((b) => hasPage(b) && b.products.length && b !== shop).sort((x, y) => y.products.length - x.products.length);
  return ['고치는 곳까지 거리를 재는 브랜드', '기사님이 집으로 오는 브랜드', '가까운 하이마트에 접수하는 브랜드', '전화나 온라인으로 접수하는 브랜드'].map((w) => `<div class="shelf"><h3>${w}</h3><ul>${list.filter((b) => way(b) === w).map((b) => `<li><a data-keep href="${href(`brand/${b.id}`)}">${esc(b.name)}</a></li>`).join('')}${/하이마트/.test(w) ? `<li><a data-keep href="${href('brand/himart')}">가까운 하이마트 찾기</a></li>` : ''}</ul></div>`).join('');
};
const plainRow = (b) => ({ state: 'km', file: b.file });
const spotsCache = new Map();
const spots = (row) => {
  const key = `${row.file}|${row.tag ?? ''}|${row.skip ?? ''}`;
  if (!spotsCache.has(key)) spotsCache.set(key, regions.map((r) => { const h = reach(r.repTown, r.area, row, brands); return { r, ...h }; }));
  return spotsCache.get(key);
};
const overCount = (row) => spots(row).filter((s) => s.km > 50).length;

// '북구'만으로는 어느 도시인지 모르니 특별시와 광역시의 구는 도시 이름을 붙인다.
const callName = (r) => (/^(서울|부산|대구|인천|대전|울산|전남광주)$/.test(r.sido) && /[구군]$/.test(r.name) && !(r.sido === '전남광주' && /군$/.test(r.name))
  ? `${r.sido === '전남광주' ? '광주' : r.sido} ${r.name}` : r.name);

// '시·군·구'와 '읍·면·동'이 두 줄로 갈라지지 않게 묶는다.
const nb = '<span class="nb">$&</span>';
const keepTogether = (html) => html.replace(/>([^<]*[시읍]·[군면]·[구동][^<]*)</g, (_, text) => `>${text.replace(/시·군·구|읍·면·동/g, nb)}<`)
  .replace(/<h[12][^>]*>[\s\S]*?<\/h[12]>/g, (h) => h.replace(/고장 나면|고장 난|고칠 곳/g, nb));

/* 틀 */
function page({ path, title, desc, body, crumbs = [], card = 'home', extra = '' }) {
  const depth = path ? path.split('/').length : 0;
  const root = '../'.repeat(depth) || './';
  const href = (p) => `${root}${p ? `${p}/` : ''}${INDEX}`;
  const url = `${SITE}/${path ? `${path}/` : ''}`;
  const trail = [['', NAME], ...crumbs];
  const old = status.ok === false && ctx.week
    ? `<p class="notice" role="status">${kst(status.checkedAt)}에 새 자료를 받지 못해 ${shortDate(ctx.week)} 주 자료를 보여 줍니다. 몇 시간 뒤에 다시 받습니다.</p>` : '';
  const html = `<!doctype html>
<html lang="ko" data-root="${root}" data-index="${INDEX}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:locale" content="ko_KR">
<meta property="og:site_name" content="${NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/og/${card}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0b6a4a">
<link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
<link rel="preload" href="${root}fonts/sign-kr-800.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${root}style.css">
${crumbs.length ? `<script type="application/ld+json">${jsonFor({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: trail.map(([p, n], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: `${SITE}/${p && !p.startsWith('#') ? `${p}/` : ''}` })) })}</script>` : ''}
</head>
<body>
<header class="wrap">
<div class="top"><a href="${href('')}">${NAME}</a><span>${esc(weekLabel(ctx.week))}<br>출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a></span></div>
${old}${crumbs.length > 1 ? `<nav aria-label="위치"><ol class="crumb">${crumbs.slice(0, -1).map(([p, n]) => `<li><a href="${p.startsWith('#') ? `${href('')}${p}` : href(p)}">${esc(n)}</a></li>`).join('')}<li>${esc(crumbs.at(-1)[1])}</li></ol></nav>` : ''}
</header>
<main class="wrap">
${keepTogether(body({ href, root }))}
</main>
<footer class="wrap"><div class="foot">
<nav class="links" aria-label="다른 화면"><a href="${href('')}">처음으로</a><a href="${href('ai-answers')}">AI 답 근거</a><a href="${href('far')}">브랜드별 거리</a><a href="${href('about')}">거리 재는 방법</a><a href="${REPO}">만든 코드</a></nav>
<p>출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a>${ctx.week ? `, ${longDate(ctx.week)} 주` : ''}${status.receivedAt ? `(${kst(status.receivedAt)}에 받음)` : ''}. 고치는 곳은 ${longDate(ctx.checked)}에 브랜드 안내를 보고 정리했습니다. 가기 전에 꼭 전화해 보세요.</p>
<p>틀린 곳을 찾으면 <a href="${REPO}/issues">여기에 알려 주세요</a>. 이 사이트는 제조사, 판매처, GenRank.com과 관계없이 만들었습니다.</p>
</div></footer>
${extra}<script type="module" src="${root}app.js"></script>
</body>
</html>
`;
  pages.push({ path, html });
}

const BIG = new Set(['refrigerator', 'kimchi-refrigerator', 'induction', 'dishwasher', 'water-purifier', 'washer-dryer', 'clothing-care', 'air-conditioner', 'massage-chair', 'bidet', 'door-lock', 'tv']);
const questions = (p) => (p.group === '자동차와 오토바이' && p.id !== 'dash-cam'
  ? ['{town}에서 제일 가까운 정비소가 어디인가요?', '예약하면 보통 며칠 뒤에 들어갈 수 있나요?', '길에서 멈추면 몇 km까지 무료로 실어다 주나요?']
  : BIG.has(p.id)
    ? ['{town}까지 기사님이 오나요? 출장비는 얼마인가요?', '고장 나면 기사님이 오기까지 보통 며칠 걸리나요?', '무상 보증은 몇 년이고 비싼 부품도 들어가나요?']
    : ['{town}에서 제일 가까운 고치는 곳이 어디인가요?', '택배로 보내도 고쳐 주나요? 배송비는 누가 내나요?', '국내 정식 유통 제품이고 무상 보증은 몇 년인가요?']);

const stateText = (row, area, town) => {
  const hit = reach(town, area, row, brands);
  return hit ? `${row.name} ${hit.place.label} ${kmText(hit.km)}` : `${row.name} ${row.word}`;
};
const linkRows = (row) => (row.state === 'km' ? { name: row.name, sub: row.model, tag: null } : { name: row.name, sub: row.model, tag: row.word });

const areaIndex = (href) => [...Map.groupBy(regions, (r) => r.sido)].map(([sido, list]) => `<details><summary>${esc(sido === '전남광주' ? '전남광주(광주, 전남)' : sido)}</summary><ul>${list.map((r) => `<li><a href="${href(r.path)}">${esc(r.name)}</a></li>`).join('')}</ul></details>`).join('');

const productLinks = (href, code = '') => groups.map((g) => `<div class="shelf"><h3>${esc(g)}</h3><ul>${products.filter((p) => p.group === g).map((p) => `<li><a data-keep href="${href(p.id)}${code ? `?d=${code}` : ''}">${esc(p.name)}</a></li>`).join('')}</ul></div>`).join('');

/* 제품마다 거리가 제일 크게 갈리는 두 브랜드. AI 답 절반 넘게 나온 브랜드끼리만 비교한다. */
const gaps = products.map((p) => {
  const list = p.rows.filter((r) => r.state === 'km' && !r.via && r.count * 2 > p.total).map((r) => ({ row: r, over: overCount(r) })).sort((a, b) => b.over - a.over);
  return list.length > 1 && { p, far: list[0], near: list.at(-1), gap: list[0].over - list.at(-1).over };
}).filter((g) => g && g.gap >= 30).sort((a, b) => b.gap - a.gap);
const gap = gaps.find((g) => g.p.id === 'robot-vacuum') ?? gaps[0]; // 지도로 보여 줄 하나
const land = landShape(JSON.parse(await readFile(new URL('data/outline.json', ROOT), 'utf8')));
const placesOf = (row) => usable(brands.find((b) => b.file === row.file).places, row);
const gapMaps = gap ? `${land}<div class="maps">${[gap.far, gap.near].map(({ row, over }) => `<figure><figcaption><b>${over}곳</b>${esc(row.name)} 50km 밖</figcaption>${dotMap({ name: row.name, spots: spots(row), places: placesOf(row) })}</figure>`).join('')}</div>${mapKey}` : '';
const gapTitle = gap ? `${josa(gap.p.name, '을/를')} 들고 가서 고치려면, ${josa(gap.far.row.name, '은/는')} 시·군·구 ${regions.length}곳 가운데 ${gap.far.over}곳에서 50km 넘게 가야 합니다` : '';
const gapText = gap ? `AI 답 ${gap.p.total}개 중 ${gap.far.row.count}개가 ${josa(gap.far.row.name, '을/를')}, ${gap.near.row.count}개가 ${josa(gap.near.row.name, '을/를')} 꼽았습니다. 그런데 ${josa(gap.near.row.name, '은/는')} 50km가 넘는 시·군·구가 ${gap.near.over}곳뿐입니다.${gap.far.row.send ? ` ${josa(gap.far.row.name, '은/는')} 택배로도 받으니 멀면 전화로 먼저 신청하세요.` : ''}` : '';
const gapFrom = gap ? from(ctx.week, { slug: gap.p.week.question.slug }) : '';

/* 첫 화면 */
const first = goodExample(products, home.repTown, home.area, brands);
const moved = products.flatMap((p) => changes(p, brands).filter((c) => p.rows.some((r) => r.id === c.brand.id))).sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff) || b.now - a.now).slice(0, 6);
const weekStat = repairCount(products.flatMap((p) => p.weeks.slice(-4)));
const AI = `AI ${new Set(products.flatMap((p) => (p.week?.answers ?? []).map((a) => a.model))).size}곳`;
page({
  path: '',
  title: 'AI가 추천한 제품, 고장 나면 고치는 곳까지 몇 km?',
  desc: `${products.slice(0, 1).map((p) => p.name)}, 노트북, 휴대폰, 자동차까지 ${products.length}가지. 제품과 동네를 고르면 AI가 추천한 브랜드마다 제일 가까운 고치는 곳까지 몇 km인지 보여 줍니다.`,
  body: ({ href }) => `<section id="mine" class="mine" hidden></section>
<div class="stage">
<div class="left">
<div><h1>AI가 추천한 제품, 고장 나면 어디로 가야 할까?</h1>
<p class="lead">제품과 동네를 고르면 브랜드마다 고치는 곳까지 <span class="nb">몇 km인지,</span> 기사님이 집으로 오는지 알려 드립니다.</p></div>
${finder({ goto: 'product', before: productPick(ctx, first.id) })}
<p id="again" class="again" hidden></p>
</div>
<div id="result">${productSign({ ctx, product: first, rows: first.rows, town: home.repTown, area: home.area, href, example: true })}
<div class="after">${source(first)}</div></div>
</div>
<section class="block"><div class="head"><h2>제품 ${products.length}가지</h2><p class="small">${AI}이 매주 답하는 추천을 GenRank.com에서 받아 옵니다.</p></div><div class="body shelves">${productLinks(href)}</div></section>
<section class="block"><div class="head"><h2>AI는 고장 난 뒤를 거의 말하지 않습니다</h2><p>제품 ${products.length}가지를 물은 최근 4주 답에서 A/S라는 말이 나온 답은 ${weekStat.said}개, 맡길 곳을 말한 답은 ${weekStat.where}개였습니다.</p>${from(ctx.week)}</div><div class="body"><div class="plate wide"><b>${weekStat.where}<small>/${weekStat.total.toLocaleString('ko-KR')}</small></b><p>고장 나면 어디에 맡기는지 말한 답의 수입니다. <a href="${href('ai-answers')}">답마다 확인하기</a></p></div></div></section>
${gap ? `<section class="block"><div class="head"><h2>${esc(gapTitle)}</h2><p>${esc(gapText)}</p>${gapFrom}<p><a href="${href('far')}#pairs">다른 제품도 보기</a></p></div><div class="body">${gapMaps}</div></section>` : ''}
${moved.length ? `<section class="block"><div class="head"><h2>지난주와 달라진 추천</h2><p>${shortDate(ctx.before)} 주와 비교해 AI 답에 나온 비율이 크게 바뀐 브랜드입니다.</p>${from(ctx.week, { span: ' 주', more: '. 숫자를 누르면 원래 질문이 열립니다.' })}</div><ul class="places body">${moved.map((c) => `<li><a href="${href(c.product.id)}"><b>${esc(c.product.name)}, ${esc(c.brand.name)}</b></a><span class="d"><a href="${questionUrl(c.product.week.question.slug)}">${c.total === c.totalWas ? `답 ${c.total}개 중 ${c.was}개 → ${c.now}개` : `${c.totalWas}개 중 ${c.was}개 → ${c.total}개 중 ${c.now}개`}</a></span></li>`).join('')}</ul></section>` : ''}
<section class="block"><div class="head"><h2>브랜드로 찾기</h2><p class="small">고치는 곳이나 맡기는 방법을 확인한 브랜드입니다.</p></div><div class="body shelves">${brandShelves(href)}</div></section>
<section class="block" id="areas"><div class="head"><h2>시·군·구로 찾기</h2><p class="small">우리 지역에서 어느 브랜드가 가깝고 먼지 한 번에 봅니다.</p></div><div class="areas body">${areaIndex(href)}</div></section>`,
  extra: data('all-products', { home: home.repTown, area: home.area, products: Object.fromEntries(products.map((p) => [p.id, { ...rowData(p, p.rows), q: p.week?.question.slug, ask: p.week?.question.text }])) }),
});
cards.push({ id: 'home', title: '고장 나면 몇 km?', sub: `${home.repTown.name}에서 ${josa(first.name, '을/를')} 고치러 가면`, rows: cardRows(first, home) });

function cardRows(p, r) {
  return p.rows.slice(0, 3).map((row) => { const hit = reach(r.repTown, r.area, row, brands); return { name: row.name, sub: row.model, ...(hit ? { km: hit.km, place: hit.place.label } : { word: row.word }) }; });
}

/* 제품 화면 */
for (const p of products) {
  const town = home.repTown;
  const full = fullName(p);
  const kmRows = p.rows.filter((r) => r.state === 'km' && !r.via);
  const top = p.rows.slice(0, 3).map((r) => r.name).join(', ');
  const n = repairCount(p.weeks.slice(-4));
  const same = products.filter((o) => o.group === p.group && o !== p);
  // 전부 집으로 오거나 전화로 접수하는 제품은 동네를 넣어도 바뀌는 것이 없어서 제품만 고르게 한다.
  const km = p.rows.some((r) => r.state === 'km');
  const ways = p.rows.slice(0, 4).map((r) => stateText(r, home.area, town)).join(', ');
  page({
    path: p.id,
    title: km ? `${full} 고장 나면 몇 km? ${top} 고치는 곳 거리` : `${full} 고장 나면 어디로? ${p.rows.slice(0, 3).map((r) => stateText(r, home.area, town)).join(', ')}`,
    desc: km ? `AI가 많이 추천한 ${full} 브랜드를 고치러 가는 거리입니다. ${home.repTown.name}이라면 ${ways}. 동네를 넣으면 바뀝니다.`
      : `AI가 많이 추천한 ${full} 브랜드에 수리를 맡기는 방법입니다. ${ways}. 신청할 전화번호와 근거를 같이 적었습니다.`,
    card: p.id,
    crumbs: [[p.id, full]],
    extra: data('product-data', { id: p.id, ...rowData(p, p.rows) }),
    body: ({ href }) => `<div class="stage three">
<div class="left">
<div><h1>${esc(josa(p.name, '이/가'))} 고장 나면</h1>
<p class="lead">${km ? 'AI 답에 많이 나온 브랜드부터 고치는 곳까지 거리를 잽니다.' : `${p.rows.some((r) => r.state === 'come') ? '기사님이 집으로 오거나 전화로 접수하는 제품입니다.' : '찾아갈 곳을 확인한 브랜드가 없는 제품입니다.'} 거리 대신 신청할 번호를 적었습니다.`}</p></div>
${km ? finder({ goto: 'self', before: productPick(ctx, p.id) }) : `<div class="find">${productPick(ctx, p.id)}</div>`}
<div><div class="btns"><button type="button" class="btn" data-share>이 결과 보내기</button></div><p class="said" role="status"></p></div>
</div>
<div class="right">${productSign({ ctx, product: p, rows: p.rows, town, area: home.area, href, example: true })}
<div class="after">${source(p)}${others(p)}</div></div>
<div class="low">${askCard(questions(p), '우리 동네')}${plate({ product: p, href: '#answers' })}</div>
</div>
${kmRows.length ? `<section class="block"><div class="head"><h2>전국에서 재 보면</h2><p>${esc(josa(p.name, '을/를'))} 받는 곳만 골라 시·군·구 ${regions.length}곳의 한가운데 동네에서 쟀습니다. '제일 먼 곳'은 섬을 빼고 골랐습니다.</p></div><div class="body scroll"><table><thead><tr><th scope="col">브랜드</th><th scope="col">고치는 곳</th><th scope="col">50km 밖</th><th scope="col">제일 먼 곳</th></tr></thead><tbody>${kmRows.map((r) => { const s = spots(r); const far = [...s].filter((x) => !x.sea).sort((a, b) => b.km - a.km)[0]; const count = placesOf(r).filter((x) => (!r.tag || x.tags.includes(r.tag)) && (!r.skip || !x.tags.includes(r.skip))).length; return `<tr><th scope="row"><a href="${href(`brand/${r.id}`)}">${esc(r.name)}</a></th><td>${count.toLocaleString('ko-KR')}곳</td><td>${overCount(r)}곳</td><td><a href="${href(far.r.path)}">${esc(callName(far.r))}</a> ${kmText(far.km)}</td></tr>`; }).join('')}</tbody></table></div></section>` : ''}
${p.week ? `<section class="block" id="answers"><div class="head"><h2>이번 주 ${AI}의 답</h2><p>"${esc(p.week.question.text)}"라고 물은 답에 수리 이야기가 있는지 봤습니다. 최근 4주 답 ${n.total}개 중 A/S 말은 ${n.said}개, 맡길 곳은 ${n.where}개였습니다.</p><p class="src">출처: <a href="${questionUrl(p.week.question.slug)}">GenRank.com</a>, ${longDate(p.week.week)} 주. AI가 만든 글이라 사실과 다를 수 있습니다.</p></div><div class="body">${answerList(p.week)}</div></section>` : ''}
<section class="block"><div class="head"><h2>${esc(p.group)}의 다른 제품</h2></div><div class="links body">${same.map((o) => `<a data-keep href="${href(o.id)}">${esc(fullName(o))}</a>`).join('')}</div></section>`,
  });
  cards.push({ id: p.id, title: `${josa(p.name, '이/가')} 고장 나면${km ? ' 몇 km' : ''}?`, sub: km ? `${town.name}에서 고치러 가면` : 'AI가 많이 추천한 브랜드에 맡기는 방법', rows: cardRows(p, home) });
}

/* 시군구 화면 */
const areaBrands = listed.map((b) => [b.id, b.name, what(b, 2)]);
for (const r of regions) {
  const spotsIndex = new Map();
  const spot = (place) => { const k = `${place.label}|${place.name}`; if (!spotsIndex.has(k)) spotsIndex.set(k, spotsIndex.size); return spotsIndex.get(k); };
  const measure = (t) => listed.map((b) => { const [h] = nearest(t, b.places); return { place: h.place, km: h.km, sea: overSea(r.area, h.place) }; });
  const towns = Object.fromEntries(r.towns.map((t) => [t.code, { n: t.name, la: t.la, lo: t.lo, d: measure(t).map((h) => [spot(h.place), Math.round(h.km * 10) / 10, ...(h.sea ? [1] : [])]) }]));
  const now = measure(r.repTown).map((h, i) => ({ b: areaBrands[i], d: { label: h.place.label, name: h.place.name, km: h.km, sea: h.sea } })).sort((a, b) => a.d.km - b.d.km);
  const town = r.repTown;
  const around = regions.filter((o) => o !== r).map((o) => ({ o, km: distance(r, o) })).sort((a, b) => a.km - b.km).slice(0, 5);
  const label = r.name.includes(' ') ? r.name : `${r.sido} ${r.name}`;
  const pick = [now[0], now[Math.floor(now.length / 2)], now.at(-1)];
  page({
    path: r.path,
    title: `${label}에서 고장 나면 몇 km? ${pick.map((x) => `${x.b[1]} ${kmText(x.d.km)}`).join(', ')}`,
    desc: `${r.area} ${town.name}에서 잰 직선거리입니다. 가까운 곳은 ${now.slice(0, 3).map((x) => `${x.b[1]} ${x.d.label} ${kmText(x.d.km)}`).join(', ')}, 먼 곳은 ${now.slice(-3).map((x) => `${x.b[1]} ${x.d.label} ${kmText(x.d.km)}`).join(', ')}입니다.`,
    card: r.path.replace('/', '-'),
    crumbs: [['#areas', r.sido], [r.path, r.name]],
    extra: data('area-data', { path: r.path, area: r.area, brands: areaBrands, spots: [...spotsIndex.keys()].map((k) => k.split('|')), towns }),
    body: ({ href }) => {
      const to = (id) => `${href(`brand/${id}`)}?d=${town.code}`;
      const line = (x) => areaRowHtml(x.b, x.d, to);
      return `<div class="stage">
<div class="left">
<div><h1>${esc(callName(r))}에서 고장 나면</h1>
<p class="lead">브랜드 ${makers.length}개와 하이마트에서 제일 가까운 곳까지 거리를 재 두었습니다.</p></div>
<div class="pick"><label for="town">${esc(r.name)} 읍·면·동</label><select id="town">${r.towns.map((t) => `<option value="${t.code}"${t === town ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>
<div><div class="btns"><button type="button" class="btn" data-share>이 결과 보내기</button><a class="btn" href="${href('')}">다른 지역 재기</a></div><p class="said" role="status"></p></div>
</div>
<div>${board({ id: 'area-near', top: `<strong><span data-town-name>${esc(town.name)}</span>에서 가까운 곳</strong><span>직선거리</span>`, body: now.slice(0, 3).map(line).join('') })}
<div class="gap"></div>
${board({ id: 'area-far', top: `<strong><span data-town-name>${esc(town.name)}</span>에서 먼 곳</strong><span>직선거리</span>`, body: now.slice(-3).reverse().map(line).join('') })}</div>
</div>
<section class="block"><div class="head"><h2>제품으로 보기</h2><p>제품을 고르면 AI가 추천한 브랜드 순서로 보여 줍니다.</p></div><div class="body shelves">${productLinks(href, town.code)}</div></section>
<section class="block"><div class="head"><h2>브랜드마다 잰 거리</h2><p>50km가 넘으면 노란 밑줄을 그었습니다. 여기 없는 브랜드는 집으로 오거나, 하이마트나 전화로 접수하거나, 아직 확인하지 못한 곳입니다.</p></div>
<div class="body scroll"><table id="area-table"><thead><tr><th scope="col">브랜드</th><th scope="col">어디</th><th scope="col">거리</th></tr></thead><tbody>${now.map((x) => areaTableRow(x.b, x.d, to)).join('')}</tbody></table></div></section>
<section class="block"><div class="head"><h2>가까운 다른 지역</h2></div><div class="links body">${around.map(({ o }) => `<a href="${href(o.path)}">${esc(o.area)}</a>`).join('')}</div></section>`;
    },
  });
  cards.push({ id: r.path.replace('/', '-'), title: `${callName(r)}에서 고장 나면 몇 km?`, sub: `${r.area} ${town.name}에서 잰 직선거리`, rows: pick.map((x) => ({ name: x.b[1], sub: x.b[2], km: x.d.km, place: x.d.label })) });
}

/* 브랜드 화면 */
const SHOW_ALL = 130;
const howTo = (b, p, row) => {
  if (row.state === 'come') return '집으로 옴';
  if (row.via) return '하이마트에 접수';
  if (row.state !== 'km') return row.word;
  if (row.also) return '들고 가도 되고 집으로도 옴';
  if (b.ask?.includes(p.id)) return '집으로 오는지 먼저 물어보기';
  return p.group === '자동차와 오토바이' ? '가까운 정비소로 감' : `가까운 곳으로 가져감${row.alt ? '. 하이마트에도 접수됨' : ''}`;
};
for (const b of brands.filter((x) => hasPage(x) && x.products.length)) {
  const mineRows = b === shop ? [] : b.products.map((p) => ({ p, row: p.rows.find((r) => r.id === b.id) }));
  const has = b.places.length > 0 && (b === shop || mineRows.some(({ row }) => row.state === 'km'));
  const n = b.places.length.toLocaleString('ko-KR');
  const over = has ? overCount(plainRow(b)) : 0;
  const word = b.call ?? '집으로 옴';
  const by = b.places.length ? [...Map.groupBy(b.places, (p) => p.addr.split(' ')[0])].sort((x, y) => y[1].length - x[1].length) : [];
  const short = b.places.length <= SHOW_ALL;
  const line = (p, i) => `<li data-i="${i}"><b>${esc(p.name)}</b><span class="d"></span><span class="a"><a href="${mapUrl(p.addr)}">${esc(p.addr)}</a>${p.tel ? ` <a href="tel:${p.tel}">${p.tel}</a>` : ''}${onlyNote(p) ? ` <em>${onlyNote(p)}</em>` : ''}</span></li>`;
  const sourceLinks = [b.site, ...(b.sources ?? [])].filter(Boolean).map((s) => `<a href="${esc(s.url)}">${esc(s.label)}</a>`).join(', ');
  const title = b.via ? `${josa(b.name, '이/가')} 고장 나면 하이마트에 접수, 우리 동네에서 몇 km?`
    : has ? `${b.name} ${b === shop ? '수리 접수하는 곳' : '고치는 곳'} ${n}곳, 우리 동네에서 몇 km?` : `${josa(b.name, '이/가')} 고장 나면 어디로? ${word}`;
  const desc = b.via ? `${b.name} ${b.products.filter((p) => fix(b, p.id).via).map((p) => p.name).join(', ')} 수리를 접수하는 롯데하이마트까지 우리 동네에서 몇 km인지 잽니다. 전국 ${n}곳입니다.`
    : has ? `${b.place}까지 우리 동네에서 몇 km인지 잽니다. 전국 ${n}곳, 50km 넘게 가야 하는 시·군·구는 ${over}곳입니다.` : `${b.about}`.slice(0, 150);
  page({
    path: `brand/${b.id}`,
    title,
    desc,
    card: `brand-${b.id}`,
    crumbs: [[`brand/${b.id}`, b.name]],
    extra: has ? data('brand-data', { file: b.file, all: short }) : '',
    body: ({ href }) => `<div class="stage">
<div class="left">
<h1>${b === shop ? '가까운 하이마트에 맡기기' : `${esc(b.name)} 제품이 고장 나면`}</h1>
${has ? finder({ goto: 'self', id: 'town-brand', label: '우리 동네에서 재기' }) : ''}
<div><div class="sign"><div class="sign-in"><div class="sign-top loose"><strong>${esc(b.place ?? b.name)}</strong><span id="from">${has ? '동네를 넣으면 거리로 바뀝니다' : `${longDate((b.site ?? b.sources[0]).date)}에 확인`}</span></div>
<div class="big" id="big">${has ? `<span class="place">전국</span><span class="side"><span class="num">${n}</span><span class="unit">곳</span></span>` : `<span class="place">고치는 법</span><span class="side"><span class="tag ${b.come ? 'good' : ''}">${esc(word)}</span></span>`}</div></div></div>
${posts()}</div>
${b.phone ? `<div class="btns"><a class="btn main" href="tel:${b.phone}">${b.phone} 전화하기</a></div>` : ''}
</div>
<div class="stack">
<div><h2>알아 둘 것</h2><p>${esc(b.about ?? '')}</p>${over ? `<p>직접 간다면 시·군·구 ${regions.length}곳 가운데 ${over}곳에서 50km 넘게 가야 합니다.</p>` : ''}<p class="src">확인한 곳: ${sourceLinks}. ${longDate((b.site ?? b.sources[0]).date)}에 봤습니다.</p></div>
${b === shop ? `<div><h2>맡길 수 있는 브랜드</h2><p>이 사이트에 나오는 제품만 적었습니다. 하이마트가 받는 브랜드는 더 많습니다.</p><ul class="places">${brands.filter((x) => x.himart?.length && x.products.length).map((x) => `<li><a href="${href(`brand/${x.id}`)}"><b>${esc(x.name)}</b></a><span class="d"></span><span class="a">${x.himart.map((id) => products.find((p) => p.id === id)?.name).filter(Boolean).map(esc).join(', ')}</span></li>`).join('')}</ul></div>`
    : `<div><h2>AI가 추천한 ${esc(b.name)} 제품</h2><ul class="places">${mineRows.map(({ p, row }) => `<li><a data-keep href="${href(p.id)}"><b>${esc(p.name)}</b></a><span class="d">${row.count}/${p.total}</span><span class="a">${esc(howTo(b, p, row))}${row.model ? `. 많이 나온 이름은 <a href="${entityUrl(row.slug)}">${esc(row.model)}</a>` : ''}</span></li>`).join('')}</ul>
${from(ctx.week, { slug: b.products.length === 1 ? b.products[0].week.question.slug : '', more: '. 숫자는 AI 답 가운데 이 브랜드가 나온 답의 수입니다.' })}</div>
<form id="save-mine" class="mine" data-brand="${b.id}" data-name="${esc(b.name)}" data-phone="${b.phone ?? ''}"><h2>이 브랜드 제품을 샀다면 저장해 두세요</h2><p>고장 났을 때 이 사이트를 다시 열면 전화번호와 고치는 곳이 맨 위에 나옵니다. 지금 쓰는 기기에만 저장됩니다.</p>
<div class="pick"><label for="model">산 제품</label><select id="model">${b.products.map((p) => `<option>${esc(p.name)}</option>`).join('')}</select></div>
<div class="btns"><button class="btn main" type="submit">저장하기</button></div><p class="said" role="status"></p></form>`}
</div>
</div>
${b.places.length ? `<section class="block"><div class="head"><h2 id="places-title">${short ? `${b.via || b === shop ? '맡기는 곳' : has ? '고치는 곳' : '서비스센터'} ${n}곳` : '지역마다 몇 곳인지'}</h2><p class="small">${short ? '주소를 누르면 지도가 열립니다.' : '동네를 넣으면 가까운 10곳의 주소와 전화번호가 나옵니다.'} ${b.via || b === shop ? '가기 전에 매장에 전화해 받는 제품인지 확인하세요.' : has ? '부품이 없을 수 있으니 먼저 전화하세요.' : '기사님이 집으로 오는 제품이라 거리는 재지 않았습니다.'}</p></div><ul class="places body" id="places" data-unit="${short ? '곳' : '개 시·도'}">${short ? b.places.map(line).join('') : by.map(([sido, list]) => `<li><b>${esc(sido)}</b><span class="d">${list.length}곳</span></li>`).join('')}</ul></section>` : ''}`,
  });
  cards.push({ id: `brand-${b.id}`, title: b === shop ? '가까운 하이마트에 수리 맡기기' : `${b.name} 고장 나면 어디로?`, sub: b.via ? `롯데하이마트 전국 ${n}곳에서 접수` : has ? `${b.place} 전국 ${n}곳` : word, plain: true });
}
function posts() { return '<div class="posts" aria-hidden="true"><i></i><i></i></div>'; }

/* AI 답 근거 */
{
  const table = products.map((p) => ({ p, n: repairCount(p.weeks.slice(-4)) }));
  const told = products.flatMap((p) => p.weeks.slice(-4).flatMap((w) => w.answers.filter((a) => a.where).map((a) => ({ p, w, a }))));
  const said = products.flatMap((p) => (p.week?.answers ?? []).filter((a) => a.said && !a.where && a.quote).map((a) => ({ p, a })));
  page({
    path: 'ai-answers',
    title: `AI 답 ${weekStat.total.toLocaleString('ko-KR')}개를 봤더니, 고칠 곳을 말한 답은 ${weekStat.where}개`,
    desc: `제품 ${products.length}가지를 ${AI}에 물은 최근 4주 답에서 고장 난 뒤의 이야기를 찾았습니다. A/S라는 말이 나온 답은 ${weekStat.said}개, 맡길 곳까지 말한 답은 ${weekStat.where}개입니다.`,
    card: 'ai-answers',
    crumbs: [['ai-answers', 'AI 답 근거']],
    body: ({ href }) => `<div class="stage">
<div class="left"><h1>AI 답 ${weekStat.total.toLocaleString('ko-KR')}개 중 고칠 곳을 말한 답은 ${weekStat.where}개</h1>
<p>${AI}에 제품 ${products.length}가지를 추천해 달라고 물은 최근 4주 답입니다. 고장 나면 어디에 어떻게 맡기는지 적혀 있는지 봤습니다.</p>
<div class="plate"><b>${weekStat.said}</b><p>A/S나 보증이라는 말이 한 번이라도 나온 답의 수입니다.</p></div>
${from(ctx.week, { more: '. AI가 만든 글이라 사실과 다를 수 있습니다.' })}</div>
<div class="stack">${told.length ? `<div><h2>맡길 곳을 말했다고 센 문장</h2><ol class="answers">${told.map(({ p, w, a }) => `<li><div class="way-top"><h3>${esc(p.name)}, ${esc(a.name)}</h3><span class="lamp yes">${shortDate(w.week)} 주</span></div><q>${esc(a.quote)}</q><p class="small"><a href="${questionUrl(p.week.question.slug)}">GenRank.com에서 질문 보기</a></p></li>`).join('')}</ol></div>` : ''}
<div><h2>확인한 방법</h2><p>답변 글에서 A/S, 수리, 서비스센터, 보증 가운데 하나라도 있으면 "A/S 말 있음"으로 셉니다. 그 문장에 맡길 곳과 맡기는 방법이 같이 있거나 전화번호가 있으면 "맡길 곳 있음"으로 셉니다. 프로그램이 세므로 틀릴 수 있어서 찾은 문장을 그대로 보여 줍니다.</p></div></div></div>
<section class="block"><div class="head"><h2>제품마다 센 결과</h2><p>제품 이름을 누르면 이번 주 답을 하나씩 볼 수 있습니다.</p></div><div class="body scroll"><table><thead><tr><th scope="col">제품</th><th scope="col">답</th><th scope="col">A/S 말</th><th scope="col">맡길 곳</th></tr></thead><tbody>${table.map(({ p, n }) => `<tr><th scope="row"><a href="${href(p.id)}#answers">${esc(p.name)}</a><small><a href="${questionUrl(p.week.question.slug)}">GenRank.com 질문</a></small></th><td>${n.total}</td><td>${n.said}</td><td>${n.where}</td></tr>`).join('')}</tbody></table></div></section>
<section class="block"><div class="head"><h2>이번 주에 나온 A/S 말</h2><p>말은 있지만 어디로 가야 하는지는 없는 문장들입니다.</p></div><ul class="places body">${said.slice(0, 24).map(({ p, a }) => `<li><b><a href="${href(p.id)}#answers">${esc(p.name)}</a></b><span class="small"><a href="${questionUrl(p.week.question.slug)}">${esc(a.name)}</a></span><span class="a">${esc(a.quote)}</span></li>`).join('')}</ul></section>`,
  });
  cards.push({ id: 'ai-answers', title: `AI 답 ${weekStat.total.toLocaleString('ko-KR')}개 중 고칠 곳을 말한 답 ${weekStat.where}개`, sub: `제품 ${products.length}가지, 최근 4주`, plain: true });
}

/* 브랜드별 거리 */
{
  const table = listed.map((b) => { const s = spots(plainRow(b)); return { b, over: s.filter((x) => x.km > 50).length, mid: median(s.map((x) => x.km)), far: [...s].filter((x) => !x.sea).sort((p, q) => q.km - p.km)[0] }; }).sort((a, b) => b.over - a.over || b.mid - a.mid);
  const lonely = regions.map((r) => { const kms = makers.map((b) => spots(plainRow(b)).find((s) => s.r === r)); return { r, over: kms.filter((k) => k.km > 50).length, near: [...kms].sort((a, b) => a.km - b.km)[0] }; }).sort((a, b) => b.over - a.over);
  const own = table.filter((t) => t.b !== shop);
  const most = own[0];
  page({
    path: 'far',
    title: `고치러 제일 멀리 가야 하는 브랜드는? ${table.slice(0, 3).map((t) => `${t.b.name} ${t.over}곳`).join(', ')}`,
    desc: `브랜드 ${makers.length}개의 고치는 곳까지 전국 시·군·구 ${regions.length}곳에서 쟀습니다. 50km 넘게 가야 하는 시·군·구 수와 제일 먼 동네를 비교합니다.`,
    card: 'far',
    crumbs: [['far', '브랜드별 거리']],
    body: ({ href }) => `<div class="stage"><div class="left"><h1>브랜드마다 고치러 가는 거리가 이렇게 다릅니다</h1>
<p>전국 시·군·구 ${regions.length}곳의 한가운데 동네에서 브랜드 ${makers.length}개와 하이마트의 제일 가까운 곳까지 쟀습니다.</p>
<p>고치러 50km 넘게 가야 하는 시·군·구가 제일 많은 브랜드는 ${esc(most.b.name)}(${most.over}곳)이고, 제일 적은 브랜드는 ${esc(own.at(-1).b.name)}(${own.at(-1).over}곳)입니다.</p>
<p class="small">고치는 곳은 ${longDate(ctx.checked)}에 확인한 목록입니다. 택배나 출장으로 고치는 브랜드는 멀어도 괜찮을 수 있습니다.</p></div>
<div class="scroll"><table><thead><tr><th scope="col">브랜드</th><th scope="col">고치는 곳</th><th scope="col">가운데</th><th scope="col">50km 밖</th></tr></thead><tbody>${table.map((t) => `<tr><th scope="row"><a href="${href(`brand/${t.b.id}`)}">${esc(t.b.name)}</a><small>${esc(what(t.b, 1))}</small></th><td>${t.b.places.length.toLocaleString('ko-KR')}곳</td><td>${kmText(t.mid)}</td><td${t.over > 50 ? ' class="over"' : ''}><span>${t.over}곳</span></td></tr>`).join('')}</tbody></table><p class="small">'가운데'는 시·군·구를 가까운 순서로 줄 세웠을 때 한가운데에 있는 곳의 거리입니다. 이 표는 브랜드의 모든 센터로 쟀습니다. 제품마다 받는 센터가 다르면 아래 비교나 제품 화면의 숫자와 다를 수 있습니다.</p></div></div>
${gaps.length ? `<section class="block" id="pairs"><div class="head"><h2>둘 다 많이 추천됐는데 거리가 크게 다른 브랜드</h2><p>AI 답 절반 넘게 나온 브랜드끼리 비교했습니다. 숫자는 그 제품을 고치러 50km 넘게 가야 하는 시·군·구의 수입니다.</p>${from(ctx.week)}</div><div class="body scroll"><table class="pairs"><thead><tr><th scope="col">제품</th><th scope="col">먼 쪽</th><th scope="col">가까운 쪽</th></tr></thead><tbody>${gaps.map((g) => `<tr><th scope="row"><a href="${href(g.p.id)}">${esc(g.p.name)}</a><small><a href="${questionUrl(g.p.week.question.slug)}">AI 답 ${g.p.total}개</a></small></th>${[g.far, g.near].map(({ row, over }, i) => `<td><b>${esc(row.name)}</b> <span${i ? '' : ' class="over"'}>${over}곳</span><small><span>${row.count}개 답에 나옴</span>${row.send ? ', <span>택배 됨</span>' : row.also ? ', <span>집으로도 옴</span>' : ''}</small></td>`).join('')}</tr>`).join('')}</tbody></table></div></section>` : ''}
${gap ? `<section class="block"><div class="head"><h2>${esc(gapTitle)}</h2><p>${esc(gapText)}</p>${gapFrom}</div><div class="body">${gapMaps}</div></section>` : ''}
<section class="block"><div class="head"><h2>먼 브랜드가 많은 동네</h2><p>브랜드 ${makers.length}개 가운데 50km 넘게 가야 하는 브랜드가 많은 순서입니다.</p></div><div class="body scroll"><table><thead><tr><th scope="col">지역</th><th scope="col">50km 넘는 브랜드</th><th scope="col">제일 가까운 곳</th></tr></thead><tbody>${lonely.slice(0, 25).map((x) => `<tr><th scope="row"><a href="${href(x.r.path)}">${esc(x.r.area)}</a></th><td>${x.over}개</td><td>${kmText(x.near.km)}</td></tr>`).join('')}</tbody></table></div></section>`,
  });
  cards.push({ id: 'far', title: '브랜드마다 고치러 가는 거리', sub: `50km 넘는 시·군·구: ${table.slice(0, 2).map((t) => `${t.b.name} ${t.over}곳`).join(', ')}`, plain: true });
}

/* 재는 방법 */
page({
  path: 'about',
  title: '거리를 재는 방법과 자료 출처',
  desc: '읍·면·동 한가운데에서 고치는 곳까지 직선거리를 어떻게 쟀는지, 어떤 자료를 언제 확인했는지, 틀릴 수 있는 곳은 어디인지 적었습니다.',
  card: 'far',
  crumbs: [['about', '거리 재는 방법']],
  body: ({ href }) => `<div class="stage"><div class="left"><div><h1>거리를 재는 방법</h1><p class="lead">사기 전에 대략 얼마나 먼지 보려고 만든 숫자입니다. 실제로 갈 때는 지도 앱에서 길을 확인하세요.</p></div></div>
<div class="stack">
<div><h2>어디에서 어디까지인가요</h2><p>읍·면·동 한가운데에서 고치는 곳까지의 직선거리입니다. 길을 따라가면 보통 더 멉니다.</p></div>
<div><h2>브랜드 순서는 어떻게 정하나요</h2><p>제품마다 ${AI}에 물은 답을 GenRank.com에서 받아, 최근 4주 답 가운데 브랜드 이름이 나온 답을 셉니다. 많이 나온 순서로 일곱 개까지 보여 줍니다. 답 하나에만 나온 이름과, 다섯 번째부터 고치는 곳을 확인하지 못한 이름은 아래에 작게 적습니다.</p></div>
<div><h2>고치는 곳 위치는 얼마나 정확한가요</h2><p>브랜드 홈페이지가 위치를 주면 그대로 썼습니다. 주소만 있는 곳은 그 길이나 동의 한가운데로 잡아서 몇 km 다를 수 있습니다. 다이슨, 엡손, 야마하, 혼다, 파인뷰, 샤오미, 소니, 로보락, 레노버, 로지텍과 삼성 일부가 그렇습니다.</p></div>
<div><h2>고치는 곳은 어떻게 모았나요</h2><p>각 회사 홈페이지의 서비스센터 찾기 화면을 열어 이름, 주소, 전화번호, 위치를 옮겼습니다. 사이트가 방문할 때마다 자동으로 긁어 오지 않습니다. 홈페이지가 목록을 프로그램으로 모으지 못하게 막아 둔 아이나비와, 찾아갈 곳을 홈페이지에 적어 두지 않은 에코백스는 거리를 재지 않고 전화번호만 적었습니다.</p></div>
<div><h2>표지판에 나오는 말은 무슨 뜻인가요</h2><ul class="places">
<li><b>집으로 옴</b><span></span><span class="a">홈페이지에서 출장을 받는 제품입니다. 멀어도 기사님이 옵니다.</span></li>
<li><b>접수</b><span></span><span class="a">가까운 롯데하이마트에 맡기면 다른 곳에서 고쳐 돌려줍니다. 하이마트는 최소 7일이 걸린다고 안내합니다.</span></li>
<li><b>전화 접수, 온라인 신청</b><span></span><span class="a">찾아갈 곳은 찾지 못했지만 전화번호나 신청 화면은 확인한 브랜드입니다.</span></li>
<li><b>확인 못 함</b><span></span><span class="a">고치는 곳이 없다는 뜻이 아니라 아직 확인하지 못했다는 뜻입니다. 공식 화면이나 지도 검색으로 이어 두었습니다.</span></li></ul></div>
<div><h2>어떤 자료를 썼나요</h2><ul class="places">
<li><b>AI 추천</b><span></span><span class="a">출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> API. 매주 새 자료가 나오면 제품 ${products.length}가지를 받아서 저장합니다. 답변 전문은 저장하지 않습니다.</span></li>
${brands.filter((b) => b.places.length && !b.via).map((b) => `<li><b>${esc(b.name)}</b><span class="small">${b.places.length.toLocaleString('ko-KR')}곳</span><span class="a">${[b.site, ...(b.sources ?? [])].filter(Boolean).map((s) => `<a href="${esc(s.url)}">${esc(s.label)}</a>`).join(', ') || '<a href="' + href(`brand/${b.id}`) + '">브랜드 화면에 적음</a>'}</span></li>`).join('')}
<li><b>읍·면·동 위치</b><span></span><span class="a"><a href="https://github.com/vuski/admdongkor">대한민국 행정동 경계 파일(vuski/admdongkor)</a> 2026년 10월 판에서 한가운데 점을 계산했습니다.</span></li>
<li><b>주소 찾기</b><span></span><span class="a">위치가 없는 주소 일부는 <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>에서 찾았습니다. © OpenStreetMap 기여자</span></li></ul></div>
</div></div>`,
});

/* 없는 주소 */
const notFound = () => {
  page({ path: '404-tmp', title: '없는 주소입니다', desc: '주소가 바뀌었거나 없는 화면입니다.', body: () => `<div class="stage"><div class="left"><h1>이 길은 막혀 있습니다</h1><p>주소가 바뀌었거나 없는 화면입니다.</p><p><a class="btn main" href="${SITE}/">처음으로</a></p></div></div>` });
  const p = pages.pop();
  return p.html.replaceAll('"../', `"${SITE}/`).replace(`<link rel="canonical" href="${SITE}/404-tmp/">\n`, '<meta name="robots" content="noindex">\n');
};

/* 파일로 쓰기 */
await rm(OUT, { recursive: true, force: true });
const put = async (path, body) => {
  const f = fileURLToPath(new URL(path, OUT));
  await mkdir(dirname(f), { recursive: true });
  await writeFile(f, body);
};
const missing = notFound();
await put('404.html', missing);
await Promise.all(pages.map((p) => put(`${p.path ? `${p.path}/` : ''}index.html`, p.html)));

const js = await readFile(new URL('src/app.js', ROOT), 'utf8');
for (const f of ['style.css', 'app.js', 'search.js', 'sign.js']) await cp(new URL(`src/${f}`, ROOT), new URL(f, OUT));
await put('data/towns.json', JSON.stringify(townTable(regions)));
const placeText = [];
for (const b of brands.filter((x) => x.places.length && !x.via)) {
  const raw = await readFile(new URL(`data/places/${b.file}.json`, ROOT), 'utf8');
  placeText.push(raw);
  await put(`data/places/${b.file}.json`, JSON.stringify(JSON.parse(raw)));
}
await put('favicon.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="13" fill="#0b6a4a"/><rect x="5" y="5" width="54" height="54" rx="9" fill="none" stroke="#fff" stroke-width="3"/><path d="M32 51V19M19 32l13-13 13 13" fill="none" stroke="#fff" stroke-width="7"/></svg>');
await put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `<url><loc>${SITE}/${p.path ? `${p.path}/` : ''}</loc>${ctx.week ? `<lastmod>${(status.receivedAt ?? ctx.week).slice(0, 10)}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
await put('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
await put('.nojekyll', '');

// 화면에 나오는 글자만 남겨 글꼴을 가볍게 만든다. 동네를 바꾸면 나오는 이름과 주소의 글자도 넣는다.
const signJs = await readFile(new URL('src/sign.js', ROOT), 'utf8');
const text = [...new Set(pages.map((p) => p.html).join('') + missing + js + signJs + placeText.join('') + regions.flatMap((r) => r.towns.map((t) => t.name)).join(''))].join('');
const font = (f) => readFile(new URL(`assets/fonts/${f}`, ROOT));
const [w5, w8, num] = await Promise.all([font('GothicA1-Medium.ttf'), font('GothicA1-ExtraBold.ttf'), font('Overpass.ttf')]);
await put('fonts/sign-kr-500.woff2', await subsetFont(w5, text, { targetFormat: 'woff2' }));
await put('fonts/sign-kr-800.woff2', await subsetFont(w8, text, { targetFormat: 'woff2' }));
await put('fonts/sign-num.woff2', await subsetFont(num, '0123456789.,km', { targetFormat: 'woff2', variationAxes: { wght: { min: 600, max: 900 } } }));

if (!process.env.NO_CARDS) {
  const made = drawCards({ cards, week: ctx.week, fontDir: fileURLToPath(new URL('assets/fonts/', ROOT)) });
  await Promise.all(made.map(([id, png]) => put(`og/${id}.png`, png)));
}
console.log(`${pages.length}쪽, 그림 ${process.env.NO_CARDS ? 0 : cards.length}장을 만들었습니다. 주소: ${SITE}/`);
