// data/ 폴더의 자료로 dist/에 HTML을 만든다. 글자는 전부 HTML 안에 들어 있어 자바스크립트 없이도 읽힌다.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';
import { esc, entityUrl, josa, jsonFor, kst, longDate, mapUrl, questionUrl, shortDate } from './lib/html.mjs';
import { distance, median, textKm } from './lib/geo.mjs';
import { changes, dropPlaces, groupBrands, loadAll, modelName, reach } from './lib/model.mjs';
import { repairCount } from './lib/week.mjs';
import { dotMap, finder, landShape, mapKey, others, sign, source, STATE, ways, weekLabel } from './lib/parts.mjs';
import { drawCards } from './og.mjs';

const ROOT = new URL('../', import.meta.url);
const OUT = new URL(process.env.OUT_DIR ? `${process.env.OUT_DIR}/` : 'dist/', ROOT);
const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? 'example/repair-km').split('/');
const SITE = (process.env.SITE_URL ?? `https://${owner}.github.io/${repo}`).replace(/\/$/, '');
const REPO = process.env.REPO_URL ?? `https://github.com/${owner}/${repo}`;
const INDEX = process.env.EXPLICIT_INDEX ? 'index.html' : '';
const SAMPLE = Boolean(process.env.GENRANK_DIR);
const NAME = '고장 나면 몇 km';

const ctx = await loadAll(process.env.GENRANK_DIR ? `${process.env.GENRANK_DIR}/` : undefined);
const { brands, regions, himart, week, weeks, status } = ctx;
const { list: groups, rest } = groupBrands(week, brands);
const shown = groups.filter((g) => g.brand.centers.kind !== 'todo');
const known = brands.filter((b) => b.ways);
const pages = [];
const cards = [];

const areaName = (r) => `${r.sido} ${r.name}`;
// '북구'만으로는 어느 도시인지 모르니 특별시와 광역시의 구는 도시 이름을 붙인다.
const callName = (r) => (/^(서울|부산|대구|인천|대전|울산|전남광주)$/.test(r.sido) && /[구군]$/.test(r.name) && !(r.sido === '전남광주' && /군$/.test(r.name))
  ? `${r.sido === '전남광주' ? '광주' : r.sido} ${r.name}` : r.name);
const alias = (r) => (r.sido === '전남광주' ? (/구$/.test(r.name) ? '광주광역시' : '전남전라남도') : '');

// 제목에서 '시·군·구'가 두 줄로 갈라지지 않게 묶는다.
const keepTogether = (html) => html.replace(/(<h[12][^>]*>)([^<]*)/g, (_, tag, text) => tag + text.replaceAll('시·군·구', '<span class="nb">시·군·구</span>'));

/* 틀 */
function page({ path, title, desc, body, crumbs = [], card = 'home', data = '' }) {
  const depth = path ? path.split('/').length : 0;
  const root = '../'.repeat(depth) || './';
  const href = (p) => `${root}${p ? `${p}/` : ''}${INDEX}`;
  const url = `${SITE}/${path ? `${path}/` : ''}`;
  const trail = [['', NAME], ...crumbs];
  const old = status.ok === false && week
    ? `<p class="notice" role="status">${kst(status.checkedAt)}에 새 자료를 받지 못해 ${shortDate(week.week)} 주 자료를 보여 줍니다. 몇 시간 뒤에 다시 받습니다.</p>` : '';
  const sample = SAMPLE ? '<p class="notice">미리보기입니다. AI 답 숫자는 12월 27일 GenRank.com 화면에서 옮겨 적었고, 배포하면 API로 받은 자료로 바뀝니다.</p>' : '';
  const html = `<!doctype html>
<html lang="ko" data-root="${root}" data-index="${INDEX}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${SAMPLE ? `<meta name="claude:search" content="동네 이름을 넣으면 AI가 추천한 로봇청소기 브랜드마다 제일 가까운 수리센터까지 몇 km인지 보여 주는 사이트의 미리보기. 초록 고속도로 표지판 모양이다.">\n` : ''}<meta name="description" content="${esc(desc)}">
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
${crumbs.length ? `<script type="application/ld+json">${jsonFor({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: trail.map(([p, n], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: `${SITE}/${p ? `${p}/` : ''}` })) })}</script>` : ''}
</head>
<body>
<header class="wrap">
<div class="top"><a href="${href('')}">${NAME}</a><span>${esc(weekLabel(week))}<br>출처: GenRank.com</span></div>
${old}${sample}${crumbs.length > 1 ? `<nav aria-label="위치"><ol class="crumb">${crumbs.slice(0, -1).map(([p, n]) => `<li><a href="${p.startsWith('#') ? `${href('')}${p}` : href(p)}">${esc(n)}</a></li>`).join('')}<li>${esc(crumbs.at(-1)[1])}</li></ol></nav>` : ''}
</header>
<main class="wrap">
${keepTogether(body({ href, root }))}
</main>
<footer class="wrap"><div class="foot">
<nav class="links" aria-label="다른 화면"><a href="${href('')}">처음으로</a><a href="${href('ai-answers')}">AI 답 근거</a><a href="${href('far')}">먼 동네</a><a href="${href('about')}">거리 재는 방법</a><a href="${REPO}">만든 코드</a></nav>
<p>출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a>${week ? `, ${longDate(week.week)} 주` : ''}${status.receivedAt ? `(${kst(status.receivedAt)}에 받음)` : ''}. 고치는 곳은 ${longDate(ctx.checked)}에 확인했습니다. 가기 전에 꼭 전화해 보세요.</p>
<p>틀린 곳을 찾으면 <a href="${REPO}/issues">여기에 알려 주세요</a>. 이 사이트는 제조사, 판매처, GenRank.com과 관계없이 만들었습니다.</p>
</div></footer>
${data}<script src="${root}app.js" defer></script>
</body>
</html>
`;
  pages.push({ path, html });
}

const askCard = (brand, town) => `<div class="ask"><h2>사기 전에 판매자에게 물어볼 말</h2>
<ul id="ask-list">${brand.ask.map((q) => `<li><span>${esc(q).replace('{town}', `<span data-town-name>${esc(town)}</span>`)}</span></li>`).join('')}</ul>
<div class="btns"><button type="button" class="btn main" data-copy="#ask-list">복사하기</button>${brand.phone ? `<a class="btn" href="tel:${brand.phone}">${brand.phone} 전화하기</a>` : ''}</div>
<p class="said" role="status"></p></div>`;

const areaIndex = (href) => {
  const bySido = Map.groupBy(regions, (r) => r.sido);
  return [...bySido].map(([sido, list]) => `<details><summary>${esc(sido === '전남광주' ? '전남광주(광주, 전남)' : sido)}</summary><ul>${list.map((r) => `<li><a href="${href(r.path)}">${esc(r.name)}</a></li>`).join('')}</ul></details>`).join('');
};

const brandLine = (b) => {
  const c = b.centers;
  if (c.kind === 'list') return `고치는 곳 ${b.places.length}곳. ${b.signNote}`;
  if (c.kind === 'partial') return `센터 목록을 받는 중. ${b.signNote}`;
  return `${c.kind === 'hidden' ? '센터 위치를 전화로 물어봐야 함' : b.drop ? '하이마트에 맡기기만 됨' : '고치는 곳을 못 찾음'}. ${b.signNote}`;
};

/* 첫 화면 */
const moved = changes(week, weeks.at(-2), known);
const home = regions.find((r) => r.name === '홍성군');
const first = shown[0]?.brand.places.length ? shown[0].brand : brands.find((b) => b.id === 'roborock');
const compare = brands.find((b) => b.id === 'lg');
const land = landShape(JSON.parse(await readFile(new URL('data/outline.json', ROOT), 'utf8')));
const mapA = dotMap({ regions, brand: first });
const mapB = dotMap({ regions, brand: compare });
const factTitle = `${josa(first.name, '은/는')} 시·군·구 ${regions.length}곳 가운데 ${mapA.over}곳에서 수리센터까지 50km가 넘습니다`;
const factText = `${week ? 'AI가 제일 많이 꼽은 ' : ''}${first.name}의 수리센터는 ${first.places.length}곳이고, ${compare.name}는 ${compare.places.length}곳입니다. 같은 방법으로 재면 ${compare.name}에서 50km가 넘는 시·군·구는 ${mapB.over}곳입니다.`;
const factMaps = `${land}<div class="maps"><figure><figcaption><b>${mapA.over}곳</b>${esc(first.name)} 50km 밖</figcaption>${mapA.svg}</figure><figure><figcaption><b>${mapB.over}곳</b>${esc(compare.name)} 50km 밖</figcaption>${mapB.svg}</figure></div>${mapKey}`;

const noData = '<div class="state">아직 GenRank.com 자료를 받지 못했습니다. 브랜드별 고치는 곳은 아래에서 볼 수 있습니다.</div>';

page({
  path: '',
  title: `로봇청소기 고장 나면 수리센터까지 몇 km? 동네별로 재 보기`,
  desc: `AI가 추천한 로봇청소기를 사기 전에 우리 동네에서 수리센터까지 거리를 재 보세요. ${shown.slice(0, 5).map((g) => g.brand.name).join(', ')} 등을 전국 ${regions.length}개 시·군·구에서 비교합니다.`,
  body: ({ href }) => `<section id="mine" class="mine" hidden></section>
<div class="stage">
<div class="left">
<div><h1>AI가 추천한 로봇청소기, 고장 나면 어디로 가야 할까?</h1>
<p class="lead">동네 이름을 넣으면 브랜드마다 제일 가까운 수리센터까지 몇 km인지 재 드립니다.</p></div>
${finder({})}
<p id="again" class="again" hidden></p>
</div>
<div>${week ? sign({ ctx, region: home, town: home.repTown, groups: shown, href, example: true }) : noData}
<div style="margin-top:12px">${source({ ctx })}${others({ groups, rest })}</div></div>
</div>
<section class="block"><div class="head"><h2>${esc(factTitle)}</h2><p>${esc(factText)}</p><p><a href="${href('far')}">어느 동네가 제일 먼지 보기</a></p></div><div class="body">${factMaps}</div></section>
${moved.length ? `<section class="block"><div class="head"><h2>지난주와 달라진 추천</h2><p>${shortDate(weeks.at(-2).week)} 주와 비교해 AI 답에 나온 비율이 크게 바뀐 브랜드입니다.</p><p class="src">출처: <a href="${questionUrl(week.question.slug)}">GenRank.com</a>, ${longDate(week.week)} 주</p></div><ul class="places body">${moved.slice(0, 5).map((c) => `<li><a href="${href(`brand/${c.brand.id}`)}"><b>${esc(c.brand.name)}</b></a><span class="d">${c.total === c.totalWas ? `답 ${c.total}개 중 ${c.was}개 → ${c.now}개` : `${c.totalWas}개 중 ${c.was}개 → ${c.total}개 중 ${c.now}개`}</span></li>`).join('')}</ul></section>` : ''}
<section class="block"><div class="head"><h2>브랜드로 찾기</h2><p class="small">출장이 되는지, 하이마트에 맡길 수 있는지, 사기 전에 무엇을 물어볼지 적어 두었습니다.</p></div><ul class="brands body">${known.map((b) => `<li><a href="${href(`brand/${b.id}`)}"><b>${esc(b.name)}</b><span>${esc(brandLine(b))}</span></a></li>`).join('')}</ul></section>
<section class="block" id="areas"><div class="head"><h2>시·군·구로 찾기</h2></div><div class="areas body">${areaIndex(href)}</div></section>`,
});
cards.push({ id: 'home', title: '고장 나면 수리센터까지 몇 km?', sub: '충남 홍성군 홍성읍에서', region: home, town: home.repTown });

/* 시군구 화면 */
const listed = (brands) => brands.filter((b) => b.centers.kind === 'list');
const tableBrands = listed(shown.map((g) => g.brand)).length ? listed(shown.map((g) => g.brand)) : listed(known);
for (const r of regions) {
  const town = r.repTown;
  const list = tableBrands.map((b) => ({ b, x: reach(town, r, b) }));
  const near = dropPlaces(town, himart, 3);
  const shops = new Map();
  const shopIndex = (p) => { if (!shops.has(p.name)) shops.set(p.name, { i: shops.size, p }); return shops.get(p.name).i; };
  const towns = Object.fromEntries(r.towns.map((t) => [t.code, {
    n: t.name, la: t.la, lo: t.lo,
    b: Object.fromEntries(shown.map((g) => [g.brand.id, reach(t, r, g.brand)]).filter(([, x]) => x.km != null).map(([id, x]) => [id, [x.place.label, x.km < 1 ? 0 : Math.round(x.km), Boolean(x.sea)]])),
    h: dropPlaces(t, himart, 3).map((n) => shopIndex(n.place)),
  }]));
  const data = { path: r.path, area: areaName(r), towns, shops: [...shops.values()].map(({ p }) => [p.name, p.addr]) };
  const head = list.slice(0, 1).concat(list.filter((o) => o.b.id === 'lg'));
  const spread = list[0] ? r.towns.map((t) => reach(t, r, list[0].b).km) : [];
  const around = regions.filter((o) => o !== r).map((o) => ({ o, km: distance(r, o) })).sort((a, b) => a.km - b.km).slice(0, 5);
  const label = r.name.includes(' ') ? r.name : `${r.sido} ${r.name}`;
  page({
    path: r.path,
    title: `${label} 로봇청소기 수리센터 거리${head.length ? `: ${head.map((o) => `${o.b.name} ${textKm(o.x.km)}`).join(', ')}` : ''}`,
    desc: `${areaName(r)} ${town.name}에서 잰 직선거리입니다. ${list.map((o) => `${o.b.name} ${o.x.place.label} ${textKm(o.x.km)}`).join(', ')}. 맡길 수 있는 하이마트와 읍·면·동별 거리도 있습니다.`,
    card: r.path.replace('/', '-'),
    crumbs: [['#areas', r.sido], [r.path, r.name]],
    data: `<script type="application/json" id="area-data">${jsonFor(data)}</script>`,
    body: ({ href }) => `<div class="stage">
<div class="left">
<div><h1>${esc(callName(r))}에서 로봇청소기가 고장 나면</h1>
<p class="lead">AI가 추천한 브랜드마다 제일 가까운 수리센터까지 재 두었습니다.</p></div>
<div class="pick"><label for="town">${esc(r.name)} 읍·면·동</label><select id="town">${r.towns.map((t) => `<option value="${t.code}"${t === town ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>
<div><div class="btns"><button type="button" class="btn" data-share>이 결과 보내기</button><a class="btn" href="${href('')}">다른 지역 재기</a></div><p class="said" role="status"></p></div>
</div>
<div>${week ? sign({ ctx, region: r, town, groups: shown, href }) : noData}
<div style="margin-top:12px">${source({ ctx })}${others({ groups, rest })}</div></div>
</div>
<section class="block"><div class="head"><h2>하이마트에 맡기기</h2><p>${esc(josa(known.filter((b) => b.drop).map((b) => b.name).join(', '), '은/는'))} 가까운 하이마트에서 접수합니다. 고치는 일은 다른 곳에서 하고, 다 고치면 돌려줍니다.</p></div>
<ol class="places body" id="near">${near.map(({ place }) => `<li><b>하이마트 ${esc(place.name)}</b><a href="${mapUrl(place.addr)}">지도</a><span class="a">${esc(place.addr)}</span></li>`).join('')}</ol></section>
${list.length ? `<section class="block"><div class="head"><h2>${esc(callName(r))} 안에서도 거리가 다릅니다</h2><p>${esc(list[0].b.name)} 수리센터까지 ${r.towns.length > 1 ? `가까운 동네는 ${textKm(Math.min(...spread))}, 먼 동네는 ${textKm(Math.max(...spread))}입니다.` : `${textKm(spread[0])}입니다.`} 50km가 넘으면 노란 밑줄을 그었습니다.</p></div>
<div class="body scroll"><table><thead><tr><th scope="col">동네</th>${tableBrands.map((b) => `<th scope="col">${esc(b.name)}</th>`).join('')}</tr></thead><tbody>${r.towns.map((t) => `<tr data-code="${t.code}"${t === town ? ' class="on"' : ''}><th scope="row">${esc(t.name)}</th>${tableBrands.map((b) => { const x = reach(t, r, b); return `<td${x.km > 50 ? ' class="over"' : ''}><span>${textKm(x.km).replace(' 안', '')}</span></td>`; }).join('')}</tr>`).join('')}</tbody></table></div></section>` : ''}
<section class="block"><div class="head"><h2>가까운 다른 지역</h2></div><div class="links body">${around.map(({ o }) => `<a href="${href(o.path)}">${esc(areaName(o))}</a>`).join('')}</div></section>`,
  });
  cards.push({ id: r.path.replace('/', '-'), title: `${callName(r)}에서 고장 나면 몇 km?`, sub: `${areaName(r)} ${town.name}에서`, region: r, town });
}

/* 브랜드 화면 */
for (const b of known) {
  const g = groups.find((x) => x.brand === b);
  const list = b.places.map((p, i) => ({ ...p, i }));
  const c = b.centers;
  const dist = c.kind === 'list' ? regions.map((r) => reach(r.repTown, r, b).km) : [];
  const over = dist.filter((k) => k > 50).length;
  const big = c.kind === 'list'
    ? `<span class="place">전국</span><span class="side"><span class="num">${b.places.length}</span><span class="unit">곳</span></span>`
    : `<span class="place">${c.kind === 'partial' ? '전국 목록' : '고치는 곳'}</span><span class="side"><span class="tag">${esc(c.kind === 'partial' ? '받는 중' : c.sign)}</span></span>`;
  const items = (g?.items ?? []).slice(0, 8);
  const answerText = g
    ? `최근 4주 AI 답 ${week.trials}개 중 ${g.top.mentions}개가 ${josa(modelName(g.top, b), '을/를')} 꼽았습니다.`
    : '이번 주 AI 답에는 나오지 않았습니다.';
  const data = { places: c.kind === 'list' ? list.map(({ label, addr, la, lo }) => ({ label, addr, la, lo })) : [] };
  page({
    path: `brand/${b.id}`,
    title: `${b.name} 로봇청소기 고장 나면 어디로? ${c.kind === 'list' ? `수리하는 곳 전국 ${b.places.length}곳` : 'A/S 맡기는 방법'}`,
    desc: `${b.name} 로봇청소기: ${b.ways.map((w) => `${{ come: '출장', drop: '하이마트 접수', go: '들고 가기', send: '택배' }[w.kind]} ${STATE[w.state][0]}`).join(', ')}. 근거와 확인한 날짜, 사기 전에 물어볼 말을 적었습니다.`,
    card: `brand-${b.id}`,
    crumbs: [[`brand/${b.id}`, b.name]],
    data: `<script type="application/json" id="brand-data">${jsonFor(data)}</script>`,
    body: ({ href }) => `<div class="stage">
<div class="left">
<p><a id="back" href="${href('')}">처음으로 돌아가기</a></p>
<h1>${esc(b.name)} 로봇청소기가 고장 나면</h1>
${c.kind === 'list' ? finder({ goto: 'self', id: 'town-brand', label: '우리 동네에서 재기' }) : ''}
<div><div class="sign"><div class="sign-in"><div class="sign-top"><strong>${esc(b.name)}</strong><span id="from">${c.kind === 'list' ? '동네를 넣으면 거리로 바뀝니다' : esc(longDate(ctx.checked))}</span></div>
<div class="big" id="big">${big}</div></div></div>
${c.note || c.confirm ? `<p class="small" style="margin-top:10px">${esc(c.note ?? '공식 목록이 아니라 블로그에 적힌 주소입니다. 가기 전에 전화로 확인하세요.')}</p>` : ''}</div>
${askCard(b, '우리 동네')}
</div>
<div style="display:grid;gap:20px">
<h2>고치는 방법</h2>
${ways(b)}
<div style="display:grid;gap:8px"><h2>AI가 얼마나 추천했나</h2><p>${esc(answerText)}${over ? ` 시·군·구 ${regions.length}곳 가운데 ${over}곳은 ${esc(b.name)} 수리센터까지 50km가 넘습니다.` : ''}</p>
${items.length ? `<ul class="places">${items.map((e) => `<li><a href="${entityUrl(e.slug)}"><b>${esc(e.name)}</b></a><span class="d">${e.mentions}개</span></li>`).join('')}</ul>` : ''}
<p class="src">출처: <a href="${week ? questionUrl(week.question.slug) : 'https://www.genrank.com/ko-kr'}">GenRank.com</a>${week ? `, ${longDate(week.week)} 주. 최근 4주 답 ${week.trials}개에서 센 숫자입니다.` : ''}</p></div>
<form id="save-mine" class="mine" data-brand="${b.id}" data-phone="${b.phone ?? ''}"><h2>이 제품을 샀다면 저장해 두세요</h2><p>고장 났을 때 이 사이트를 다시 열면 전화번호와 고치는 곳이 맨 위에 나옵니다. 이 휴대폰에만 저장됩니다.</p>
<div class="pick"><label for="model">산 제품</label><select id="model">${[...items.map((e) => e.name), `${b.name} 다른 제품`].map((n) => `<option>${esc(n)}</option>`).join('')}</select></div>
<div class="btns"><button class="btn main" type="submit">저장하기</button></div><p class="said" role="status"></p></form>
</div>
</div>
${list.length ? `<section class="block"><div class="head"><h2 id="places-title">${c.kind === 'partial' ? '확인한 센터' : `고치는 곳 ${list.length}곳`}</h2><p class="small">영업시간은 공식 안내에 있는 곳만 적었습니다. 부품이 없을 수 있으니 먼저 전화하세요.</p></div><ul class="places body" id="places">${list.map((p) => `<li data-i="${p.i}"><b>${esc(p.name)}</b><span class="d"></span><span class="a"><a href="${mapUrl(p.addr)}">${esc(p.addr)}</a>${p.hours ? `<br>${esc(p.hours)}` : ''}</span></li>`).join('')}</ul></section>` : ''}`,
  });
  cards.push({ id: `brand-${b.id}`, title: `${b.name} 고장 나면 어디로?`, sub: c.kind === 'list' ? `고치는 곳 전국 ${b.places.length}곳` : (c.kind === 'partial' ? '삼성전자서비스 센터' : `고치는 곳: ${c.sign}`), brand: b });
}

/* AI 답 근거 */
function answersPage(w, path, latest) {
  const n = repairCount(w);
  const all = weeks.map((x) => ({ w: x, n: repairCount(x) }));
  const sum = all.reduce((a, x) => ({ total: a.total + x.n.total, said: a.said + x.n.said, where: a.where + x.n.where }), { total: 0, said: 0, where: 0 });
  page({
    path,
    title: `${shortDate(w.week)} 주 AI 답 ${n.total}개, 고치는 곳을 알려 준 답은 ${n.where}개`,
    desc: `${longDate(w.week)} 주에 "${w.question.text}"라고 물었을 때 AI ${w.answers.length}곳이 고장 난 뒤의 일을 말해 줬는지 답마다 확인했습니다. A/S 이야기가 나온 답은 ${n.said}개, 맡기는 곳까지 알려 준 답은 ${n.where}개입니다.`,
    card: 'ai-answers',
    crumbs: latest ? [['ai-answers', 'AI 답 근거']] : [['ai-answers', 'AI 답 근거'], [path, `${shortDate(w.week)} 주`]],
    body: ({ href }) => `<div class="stage">
<div class="left"><h1>AI 답 ${n.total}개 중 고치는 곳을 알려 준 답은 ${n.where}개</h1>
<p>AI ${w.answers.length}곳에 "${esc(w.question.text)}"라고 물은 답입니다. 고장 나면 어디에 어떻게 맡기는지 적혀 있는지 하나씩 확인했습니다.</p>
<div class="plate"><b>${n.said}</b><p>A/S나 보증 이야기가 한 번이라도 나온 답의 수입니다.</p></div>
<p class="src">출처: <a href="${questionUrl(w.question.slug)}">GenRank.com</a>, ${longDate(w.week)} 주. 답변은 AI가 만든 글이라 사실과 다를 수 있습니다.</p></div>
<ol class="answers">${w.answers.map((a) => {
    const [text, cls] = !a.ok ? ['답이 없음', ''] : a.where ? ['맡길 곳 있음', 'yes'] : a.said ? ['A/S 말만 있음', 'half'] : ['수리 이야기 없음', ''];
    return `<li><div class="way-top"><h3>${esc(a.name)}</h3><span class="lamp ${cls}">${text}</span></div>
${a.quote ? `<q>${esc(a.quote)}</q>` : ''}
<p class="small">추천한 이름: ${a.named.length ? a.named.slice(0, 6).map((e) => `<a href="${entityUrl(e.slug)}">${esc(e.name)}</a>`).join(', ') + (a.named.length > 6 ? ` 말고 ${a.named.length - 6}개 더` : '') : '없음'}</p></li>`;
  }).join('')}</ol></div>
<section class="block"><div class="head"><h2>확인한 방법</h2></div><div class="body" style="display:grid;gap:10px"><p>답변 글에서 A/S, 수리, 서비스센터, 보증 가운데 하나라도 있으면 "A/S 말 있음"으로 셉니다.</p><p>그 문장에 하이마트나 서비스센터처럼 맡길 곳과 접수, 방문, 출장, 택배처럼 맡기는 방법이 같이 있거나 전화번호가 있으면 "맡길 곳 있음"으로 셉니다. 프로그램이 세므로 틀릴 수 있어서, 찾은 문장을 그대로 보여 줍니다.</p></div></section>
${all.length > 1 ? `<section class="block"><div class="head"><h2>${all.length}주 동안 답 ${sum.total}개 중 ${sum.where}개</h2><p>고치는 곳을 알려 준 답을 주마다 센 결과입니다.</p></div><div class="body scroll"><table><thead><tr><th scope="col">주</th><th scope="col">답</th><th scope="col">A/S 말</th><th scope="col">맡길 곳</th></tr></thead><tbody>${[...all].reverse().map((x) => `<tr><th scope="row"><a href="${href(x.w === week ? 'ai-answers' : `ai-answers/${x.w.week}`)}">${shortDate(x.w.week)} 주</a></th><td>${x.n.total}</td><td>${x.n.said}</td><td>${x.n.where}</td></tr>`).join('')}</tbody></table></div></section>` : ''}`,
  });
}
if (week) {
  answersPage(week, 'ai-answers', true);
  for (const w of weeks) if (w !== week) answersPage(w, `ai-answers/${w.week}`, false);
  const n = repairCount(week);
  cards.push({ id: 'ai-answers', title: `AI 답 ${n.total}개 중 ${n.where}개만 고치는 곳을 알려 줬다`.replace('0개만 고치는 곳을 알려 줬다', '고치는 곳을 알려 준 답은 0개'), sub: `${longDate(week.week)} 주`, plain: true });
}

if (!week) {
  page({ path: 'ai-answers', title: 'AI 답 근거: 자료를 기다리는 중', desc: 'GenRank.com에서 이번 주 AI 답변을 받으면 고치는 곳을 알려 준 답이 몇 개인지 여기에 적습니다.', crumbs: [['ai-answers', 'AI 답 근거']], body: () => `<div class="stage"><div class="left"><h1>AI 답을 기다리는 중입니다</h1>${noData}</div></div>` });
}

/* 먼 동네 */
const farRows = regions.map((r) => ({ r, d: tableBrands.map((b) => reach(r.repTown, r, b)) }));
const byFirst = [...farRows].sort((a, b) => b.d[0].km - a.d[0].km);
const onLand = byFirst.filter((x) => !x.d[0].sea);
const mids = tableBrands.map((b, i) => ({ b, mid: median(farRows.map((x) => x.d[i].km)), over: farRows.filter((x) => x.d[i].km > 50).length, max: [...farRows].filter((x) => !x.d[i].sea).sort((p, q) => q.d[i].km - p.d[i].km)[0], i }));
page({
  path: 'far',
  title: `로봇청소기 수리센터가 제일 먼 동네: ${tableBrands[0].name}은 ${areaName(onLand[0].r)} ${textKm(onLand[0].d[0].km)}`,
  desc: `전국 시·군·구 ${regions.length}곳에서 ${tableBrands.map((b) => b.name).join(', ')} 수리센터까지 잰 직선거리입니다. 50km가 넘는 곳은 ${mids.map((m) => `${m.b.name} ${m.over}곳`).join(', ')}입니다.`,
  card: 'far',
  crumbs: [['far', '먼 동네']],
  body: ({ href }) => `<div class="stage"><div class="left"><h1>${esc(factTitle)}</h1><p>${esc(factText)}</p>
<p>육지에서 제일 먼 곳은 <a href="${href(onLand[0].r.path)}">${esc(areaName(onLand[0].r))}</a>입니다. ${esc(onLand[0].d[0].place.label)}까지 ${textKm(onLand[0].d[0].km)}를 가야 합니다.</p>
<p class="small">추천 횟수는 <a href="${week ? questionUrl(week.question.slug) : 'https://www.genrank.com/ko-kr'}">GenRank.com</a>${week ? ` ${longDate(week.week)} 주 자료` : ''}, 수리센터는 ${longDate(ctx.checked)}에 확인한 목록입니다.</p></div><div>${factMaps}</div></div>
<section class="block"><div class="head"><h2>브랜드마다 재 보면</h2><p>'가운데'는 시·군·구를 가까운 순서로 줄 세웠을 때 한가운데에 있는 곳의 거리입니다. '제일 먼 곳'은 제주도와 울릉도를 빼고 골랐습니다.</p></div><div class="body scroll"><table><thead><tr><th scope="col">브랜드</th><th scope="col">센터</th><th scope="col">가운데</th><th scope="col">50km 밖</th><th scope="col">제일 먼 곳</th></tr></thead><tbody>${mids.map((m) => `<tr><th scope="row"><a href="${href(`brand/${m.b.id}`)}">${esc(m.b.name)}</a></th><td>${m.b.places.length}곳</td><td>${textKm(m.mid)}</td><td>${m.over}곳</td><td>${esc(m.max.r.name)} ${textKm(m.max.d[m.i].km)}</td></tr>`).join('')}</tbody></table></div></section>
<section class="block"><div class="head"><h2>${esc(tableBrands[0].name)} 수리센터가 먼 순서</h2><p>50km가 넘는 ${mapA.over}곳입니다. 이름을 누르면 그 지역 결과로 갑니다.</p></div><div class="body scroll"><table><thead><tr><th scope="col">지역</th>${tableBrands.map((b) => `<th scope="col">${esc(b.name)}</th>`).join('')}</tr></thead><tbody>${byFirst.filter((x) => x.d[0].km > 50).map((x) => `<tr><th scope="row"><a href="${href(x.r.path)}">${esc(areaName(x.r))}</a></th>${x.d.map((d) => `<td${d.km > 50 ? ' class="over"' : ''}><span>${textKm(d.km).replace(' 안', '')}</span></td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`,
});
cards.push({ id: 'far', title: `${first.name} 수리센터까지 50km 넘는 시·군·구 ${mapA.over}곳`, sub: `전국 ${regions.length}곳에서 쟀습니다`, plain: true });

/* 재는 방법 */
page({
  path: 'about',
  title: '거리를 재는 방법과 자료 출처',
  desc: '읍·면·동 한가운데에서 수리센터까지 직선거리를 어떻게 쟀는지, 어떤 자료를 언제 확인했는지, 틀릴 수 있는 곳은 어디인지 적었습니다.',
  card: 'far',
  crumbs: [['about', '거리 재는 방법']],
  body: () => `<div class="stage"><div class="left"><h1>거리를 재는 방법</h1><p class="lead">사기 전에 대략 얼마나 먼지 보려고 만든 숫자입니다. 실제로 갈 때는 지도 앱에서 길을 확인하세요.</p></div>
<div style="display:grid;gap:22px">
<div><h2>어디에서 어디까지인가요</h2><p>읍·면·동 한가운데에서 수리센터까지의 직선거리입니다. 길을 따라가면 보통 더 멉니다. 시·군·구 화면은 시내 한가운데에 있는 동이나, 군 이름과 같은 읍에서 먼저 잽니다.</p></div>
<div><h2>수리센터 위치는 얼마나 정확한가요</h2><p>LG는 공식 사이트에 나온 위치를 그대로 썼습니다. 로보락, 샤오미, 에코백스는 주소에 있는 동의 한가운데로 잡아서 1km쯤 다를 수 있습니다. 하이마트 접수점은 읍·면 또는 시내 한가운데로 잡았기 때문에 거리를 적지 않고 이름과 주소만 보여 줍니다.</p></div>
<div><h2>어떤 자료를 썼나요</h2><ul class="places">
<li><b>AI 추천</b><span></span><span class="a">출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> API. 매주 새 자료가 나오면 받아서 저장합니다. 답변 전문은 저장하지 않습니다.</span></li>
${known.filter((b) => b.sources.length).map((b) => `<li><b>${esc(b.name)}</b><span></span><span class="a">${b.sources.map((s) => `<a href="${esc(s.url)}">${esc(s.label)}</a>`).join(', ')}</span></li>`).join('')}
<li><b>읍·면·동 위치</b><span></span><span class="a"><a href="https://github.com/vuski/admdongkor">대한민국 행정동 경계 파일(vuski/admdongkor)</a> 2026년 10월 1일 판(CC BY 4.0). 원자료는 통계청 SGIS 행정구역 경계(공공누리 제1유형)입니다.</span></li></ul></div>
<div><h2>아직 부족한 점</h2><ul class="ask-plain"><li>삼성은 ${esc(brands.find((b) => b.id === 'samsung').centers.note ?? '전국 센터 목록을 공식 사이트에서 받았습니다.')}</li><li>드리미와 MOVA는 고치는 곳 주소를 공개하지 않아 거리를 잴 수 없습니다.</li><li>나르왈, 에브리봇, 유피, JONR, 홈리아는 아직 조사하지 못했습니다.</li></ul></div>
<div><h2>동네 정보는 어디에 저장되나요</h2><p>넣은 동네와 저장한 제품은 쓰는 사람의 브라우저에만 남습니다. 서버로 보내지 않습니다.</p></div>
</div></div>`,
});

/* 없는 주소 */
const notFound = () => {
  page({ path: '404-tmp', title: '없는 주소입니다', desc: '주소가 바뀌었거나 없는 화면입니다.', body: () => `<div class="stage"><div class="left"><h1>이 길은 막혀 있습니다</h1><p>주소가 바뀌었거나 없는 화면입니다.</p><p><a class="btn main" href="${SITE}/">처음으로</a></p></div></div>` });
  const p = pages.pop();
  return p.html.replaceAll('"../', `"${SITE}/`).replace('<link rel="canonical" href="' + `${SITE}/404-tmp/` + '">\n', '<meta name="robots" content="noindex">\n');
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

const css = await readFile(new URL('src/style.css', ROOT), 'utf8');
const js = await readFile(new URL('src/app.js', ROOT), 'utf8');
await put('style.css', css);
await put('app.js', js);
const rIndex = new Map(regions.map((r, i) => [r.code, i]));
await put('data/towns.json', JSON.stringify({
  r: regions.map((r) => (alias(r) ? [r.path, areaName(r), alias(r)] : [r.path, areaName(r)])),
  t: regions.flatMap((r) => r.towns.map((t) => [t.code, t.name, rIndex.get(r.code), t.la, t.lo])),
}));
await put('favicon.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="13" fill="#0b6a4a"/><rect x="5" y="5" width="54" height="54" rx="9" fill="none" stroke="#fff" stroke-width="3"/><path d="M32 51V19M19 32l13-13 13 13" fill="none" stroke="#fff" stroke-width="7"/></svg>');
await put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `<url><loc>${SITE}/${p.path ? `${p.path}/` : ''}</loc>${week ? `<lastmod>${(status.receivedAt ?? week.week).slice(0, 10)}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
await put('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
await put('.nojekyll', '');

// 화면에 나오는 글자만 남겨 글꼴을 가볍게 만든다.
const text = [...new Set(pages.map((p) => p.html).join('') + missing + js + regions.flatMap((r) => r.towns.map((t) => t.name)).join(''))].join('');
const font = (f) => readFile(new URL(`assets/fonts/${f}`, ROOT));
const [w5, w8, num] = await Promise.all([font('GothicA1-Medium.ttf'), font('GothicA1-ExtraBold.ttf'), font('Overpass.ttf')]);
await put('fonts/sign-kr-500.woff2', await subsetFont(w5, text, { targetFormat: 'woff2' }));
await put('fonts/sign-kr-800.woff2', await subsetFont(w8, text, { targetFormat: 'woff2' }));
await put('fonts/sign-num.woff2', await subsetFont(num, '0123456789.,km', { targetFormat: 'woff2', variationAxes: { wght: { min: 600, max: 900 } } }));

if (!process.env.NO_CARDS) {
  const made = await drawCards({ cards, shown, week, fontDir: fileURLToPath(new URL('assets/fonts/', ROOT)) });
  await Promise.all(made.map(([id, png]) => put(`og/${id}.png`, png)));
}
console.log(`${pages.length}쪽, 그림 ${process.env.NO_CARDS ? 0 : cards.length}장을 만들었습니다. 주소: ${SITE}/`);
