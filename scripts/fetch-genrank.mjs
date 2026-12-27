// 새 주가 끝났을 때만 GenRank.com API에서 받아 data/genrank에 저장한다.
// 실패해도 지난 자료를 지우지 않고, 무엇이 실패했는지 status.json에 적어 화면에 알린다.
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { borderline } from './lib/answers.mjs';
import { createClient, GenRankError } from './lib/genrank.mjs';
import { repairCount, shape, toWeek } from './lib/week.mjs';

const DIR = new URL('../data/genrank/', import.meta.url);
const WEEKS = new URL('weeks/', DIR);
const QUESTION = 'home-vacuums-best-robot-vacuum';
const KEEP = Number(process.env.GENRANK_WEEKS ?? 8);

const readJson = async (url, fallback) => {
  try { return JSON.parse(await readFile(url, 'utf8')); } catch { return fallback; }
};
const writeJson = (url, value) => writeFile(url, `${JSON.stringify(value, null, 1)}\n`);
const sundayBefore = (week, n) => {
  const d = new Date(`${week}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 7 * n);
  return d.toISOString().slice(0, 10);
};

export async function update({ client, dir = DIR, weeksDir = WEEKS, now = new Date(), keep = KEEP, log = console.log }) {
  await mkdir(weeksDir, { recursive: true });
  const before = await readJson(new URL('status.json', dir), {});
  const status = { checkedAt: now.toISOString(), ok: true, week: before.week ?? null, receivedAt: before.receivedAt ?? null, skip: before.skip ?? [] };

  try {
    const { body: runs } = await client.get('/runs', { weeks: 4 });
    const done = (runs.runs ?? [])
      .filter((r) => r.status === 'completed' && (r.scope ?? 'national') === 'national')
      .map((r) => r.week_start).sort();
    const latest = done.at(-1);
    if (!latest) throw new GenRankError(0, 'NO_WEEK', '끝난 주가 아직 없습니다.');

    const have = new Set([...(await readdir(weeksDir)).map((f) => f.replace('.json', '')), ...status.skip]);
    const want = Array.from({ length: keep }, (_, i) => sundayBefore(latest, i)).filter((w) => !have.has(w));
    if (want.length === 0) log(`${latest} 주 자료가 이미 있습니다.`);

    for (const week of want) {
      try {
        const { body } = await client.get(`/questions/${QUESTION}/results`, { week });
        const data = toWeek(body);
        if (week === latest && data.entities.length === 0) {
          log(`응답 모양: ${JSON.stringify(shape(body))}`);
          throw new GenRankError(0, 'NO_ENTITIES', '답에 나온 제품을 읽지 못했습니다.');
        }
        await writeJson(new URL(`${data.week}.json`, weeksDir), data);
        const n = repairCount(data);
        if (week === latest) log(`응답 칸: ${Object.keys(body).join(', ')} / cells_4w: ${Object.keys(body.cells_4w ?? {}).join(', ')}, ${body.cells_4w?.from_week}부터 ${body.cells_4w?.to_week}까지`);
const top = data.entities.slice(0, 3).map((e) => `${e.name} ${e.mentions}/${data.trials}`).join(', ');
        log(`${data.week}: 답 ${n.total}개, A/S 말 ${n.said}개, 맡길 곳 ${n.where}개, 답에 나온 이름 ${data.answers.reduce((a, x) => a + x.named.length, 0)}개${top ? `, 4주 합계 ${top}` : ''}`);
        for (const r of body.responses ?? []) for (const s of borderline(r.response_text)) log(`  세지 않은 문장(${r.model_id}): ${s}`);
      } catch (e) {
        // 예전 주는 측정하지 않았을 수 있다. 적어 두고 다시 묻지 않는다. 최신 주가 없을 때만 실패로 본다.
        if (e.code === 'WEEK_NOT_MEASURED' && week !== latest) { status.skip.push(week); continue; }
        throw e;
      }
    }
    status.week = latest;
    if (want.includes(latest) || !status.receivedAt) status.receivedAt = now.toISOString();
  } catch (e) {
    status.ok = false;
    status.code = e.code ?? 'ERROR';
    log(`::warning::GenRank.com 자료를 받지 못했습니다 (${status.code}). 저장해 둔 자료로 만듭니다.`);
  }
  await writeJson(new URL('status.json', dir), status);
  return status;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const key = process.env.GENRANK_API_KEY?.trim();
  if (!key) {
    console.log('::warning::GENRANK_API_KEY가 없어 새 자료를 받지 않습니다.');
  } else {
    await update({ client: createClient({ key, log: console.log }) });
  }
}
