// 새 주가 끝났을 때만 GenRank.com API에서 제품마다 AI 답을 받아 data/genrank/products에 저장한다.
// 실패해도 지난 자료를 지우지 않고, 무엇이 실패했는지 status.json에 적어 화면에 알린다.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { borderline, readRepairTalk, RULE, untidy } from './lib/answers.mjs';
import { createClient, GenRankError } from './lib/genrank.mjs';
import { repairCount, shape, toWeek } from './lib/week.mjs';

const DATA = new URL('../data/', import.meta.url);
const KEEP = 12; // 제품마다 남겨 두는 주
const NEED = 4; // 화면에서 합쳐 세는 주. 모자라면 지난주 답도 받는다
const BACKFILL = Number(process.env.BACKFILL) || 40; // 한 번 돌 때 지난주 답을 더 받는 횟수 (하루 한도 1,000번, 일요일 100번)

const readJson = async (url, fallback) => {
  try { return JSON.parse(await readFile(url, 'utf8')); } catch { return fallback; }
};
const sundayBefore = (week, n) => {
  const d = new Date(`${week}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 7 * n);
  return d.toISOString().slice(0, 10);
};

export async function update({ client, products, dir = new URL('genrank/', DATA), now = new Date(), log = console.log }) {
  const folder = new URL('products/', dir);
  await mkdir(folder, { recursive: true });
  const before = await readJson(new URL('status.json', dir), {});
  const status = { checkedAt: now.toISOString(), ok: true, week: before.week ?? null, receivedAt: before.receivedAt ?? null, skip: before.skip ?? [] };
  const saved = new Map();
  for (const p of products) saved.set(p.id, await readJson(new URL(`${p.id}.json`, folder), { id: p.id, q: p.q, weeks: [] }));
  const has = (p, week) => saved.get(p.id).weeks.some((w) => w.week === week);
  // 글을 읽는 규칙이 바뀌었으면 받아 둔 주도 다시 읽는다.
  const fresh = (p, week) => saved.get(p.id).weeks.some((w) => w.week === week && w.rule === RULE);
  const add = async (p, body) => {
    const week = toWeek(body);
    if (!week.week || week.answers.length === 0) return false;
    // 답은 있는데 제품 이름이 하나도 없으면 응답 모양이 바뀐 것이다. 잘못된 자료로 덮어쓰지 않는다.
    if (week.answers.some((a) => a.ok) && week.answers.every((a) => a.named.length === 0)) {
      log(`응답 모양: ${JSON.stringify(shape(body))}`);
      throw new GenRankError(0, 'NO_ENTITIES', '답에 나온 제품을 읽지 못했습니다.');
    }
    const file = saved.get(p.id);
    file.weeks = [...file.weeks.filter((w) => w.week !== week.week), week].sort((a, b) => a.week.localeCompare(b.week)).slice(-KEEP);
    await writeFile(new URL(`${p.id}.json`, folder), JSON.stringify(file));
    for (const r of body.responses ?? []) {
      for (const s of borderline(r.response_text)) log(`  세지 않은 문장(${p.id}, ${r.model_id}): ${s}`);
      const { quote } = readRepairTalk(r.response_text);
      if (untidy(quote)) { const at = r.response_text.indexOf(quote.replace(/^\W+/, '').slice(0, 9)); log(`  덜 다듬어진 문장(${p.id}, ${r.model_id}): ${JSON.stringify(r.response_text.slice(Math.max(0, at - 90), at + 60))}`); }
    }
    return week.week;
  };

  try {
    const { body: runs } = await client.get('/runs', { weeks: 4 });
    const latest = (runs.runs ?? [])
      .filter((r) => r.status === 'completed' && (r.scope ?? 'national') === 'national')
      .map((r) => r.week_start).sort().at(-1);
    if (!latest) throw new GenRankError(0, 'NO_WEEK', '끝난 주가 아직 없습니다.');

    // 새 주: 질문 50개까지 한 번에 받는다.
    const want = products.filter((p) => !fresh(p, latest));
    if (want.length === 0) log(`${latest} 주 자료가 이미 있습니다.`);
    for (let i = 0; i < want.length; i += 50) {
      const part = want.slice(i, i + 50);
      const { body } = await client.get('/questions/results', { slugs: part.map((p) => p.q).join(',') });
      const bySlug = new Map((body.results ?? []).map((r) => [r.question?.slug, r]));
      for (const p of part) {
        const got = bySlug.get(p.q);
        if (got) await add(p, got);
      }
    }
    // 묶음 응답에 빠졌거나 아직 지난주 것인 질문은 하나씩 다시 묻는다.
    const older = [];
    for (const p of products) {
      if (!has(p, latest)) older.push([p, latest]);
      for (let n = 1; n < NEED; n += 1) {
        const week = sundayBefore(latest, n);
        if (!fresh(p, week) && !status.skip.includes(`${p.id} ${week}`)) older.push([p, week]);
      }
    }
    for (const [p, week] of older.slice(0, BACKFILL)) {
      try {
        const { body } = await client.get(`/questions/${p.q}/results`, { week });
        await add(p, body);
      } catch (e) {
        // 측정하지 않은 주는 적어 두고 다시 묻지 않는다.
        if (e.code === 'WEEK_NOT_MEASURED') { status.skip.push(`${p.id} ${week}`); continue; }
        // 이미 받아 둔 주를 다시 읽던 중이면 화면에는 문제가 없으니 여기서 멈추고 다음에 이어서 한다.
        if (has(p, week)) { log(`지난주 답을 다시 읽다가 멈췄습니다 (${e.code}).`); break; }
        throw e;
      }
    }
    if (want.length) {
      const n = repairCount(products.flatMap((p) => saved.get(p.id).weeks.filter((w) => w.week === latest)));
      log(`${latest}: 제품 ${products.filter((p) => has(p, latest)).length}/${products.length}가지, 답 ${n.total}개, A/S 말 ${n.said}개, 맡길 곳 ${n.where}개`);
      status.receivedAt = now.toISOString();
    }
    status.receivedAt ??= now.toISOString();
    status.week = latest;
  } catch (e) {
    status.ok = false;
    status.code = e.code ?? 'ERROR';
    log(`::warning::GenRank.com 자료를 받지 못했습니다 (${status.code}). 저장해 둔 자료로 만듭니다.`);
  }
  await writeFile(new URL('status.json', dir), `${JSON.stringify(status, null, 1)}\n`);
  return status;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const key = process.env.GENRANK_API_KEY?.trim();
  if (!key) {
    console.log('::warning::GENRANK_API_KEY가 없어 새 자료를 받지 않습니다.');
  } else {
    const { products } = await readJson(new URL('products.json', DATA));
    await update({ client: createClient({ key, log: console.log }), products });
  }
}
