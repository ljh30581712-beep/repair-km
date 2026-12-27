// API 응답 하나를 화면에 필요한 만큼만 줄인 한 주치 자료로 바꾼다.
import { readRepairTalk } from './answers.mjs';

export function toWeek(body) {
  const modelName = new Map((body.models ?? []).map((m) => [m.model_id, m.name]));
  const names = new Map((body.cells_4w?.entities ?? []).map((e) => [e.id, e]));
  const count = new Map();
  for (const c of body.cells_4w?.cells ?? []) {
    const row = count.get(c.entity_id) ?? { mentions: 0, by: {} };
    row.mentions += c.mentions ?? 0;
    if (c.mentions) row.by[c.model_id] = c.mentions;
    count.set(c.entity_id, row);
  }
  // AI마다 4주 동안 물어본 횟수를 더해 분모로 쓴다. 칸이 빠진 브랜드가 있어도 분모는 같다.
  const asked = new Map();
  for (const c of body.cells_4w?.cells ?? []) {
    asked.set(c.model_id, Math.max(asked.get(c.model_id) ?? 0, c.trials ?? 0));
  }
  const trials = [...asked.values()].reduce((a, b) => a + b, 0);
  const entities = [...count.entries()]
    .filter(([id, r]) => r.mentions > 0 && names.has(id))
    .map(([id, r]) => ({ slug: names.get(id).slug, name: names.get(id).name, mentions: r.mentions, by: r.by }))
    .sort((a, b) => b.mentions - a.mentions || a.name.localeCompare(b.name, 'ko'));

  const answers = (body.responses ?? []).map((r) => ({
    model: r.model_id,
    name: modelName.get(r.model_id) ?? r.model_id,
    at: r.measured_at ?? null,
    ok: r.status === 'ok' && Boolean(r.response_text),
    named: [...(r.entities ?? [])]
      .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
      .map((e) => ({ slug: e.slug, name: e.name })),
    ...readRepairTalk(r.response_text),
  }));

  return {
    week: body.week_start,
    from: body.cells_4w?.from_week ?? null,
    method: body.methodology_version ?? null,
    question: { slug: body.question?.slug, text: body.question?.text },
    trials,
    entities,
    answers,
  };
}

export function repairCount(week) {
  const list = week.answers.filter((a) => a.ok);
  return {
    total: list.length,
    said: list.filter((a) => a.said).length,
    where: list.filter((a) => a.where).length,
  };
}

// 최근 4주 횟수가 지난주보다 2번 넘게 달라진 제품과 새로 들어온 제품
export function changes(week, before) {
  if (!week || !before) return [];
  const old = new Map(before.entities.map((e) => [e.slug, e.mentions]));
  return week.entities
    .map((e) => ({ ...e, was: old.get(e.slug) ?? 0 }))
    .map((e) => ({ ...e, diff: e.mentions - e.was }))
    .filter((e) => Math.abs(e.diff) >= 2)
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff) || b.mentions - a.mentions);
}
