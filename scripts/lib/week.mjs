// API 응답 하나를 화면에 필요한 만큼만 줄인 한 주치 자료로 바꾼다. 답변 전문은 저장하지 않는다.
import { readRepairTalk, RULE } from './answers.mjs';

// 응답에 어떤 칸이 몇 개 있는지만 적는다. 모양이 바뀌었을 때 기록만 보고 찾기 위한 것이다.
export function shape(value, depth = 0) {
  if (Array.isArray(value)) return value.length ? [value.length, depth < 3 ? shape(value[0], depth + 1) : '…'] : [0];
  if (value && typeof value === 'object') return depth < 3 ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v, depth + 1)])) : '…';
  return value === null ? 'null' : typeof value;
}

export function toWeek(body) {
  const modelName = new Map((body.models ?? []).map((m) => [m.model_id, m.name]));
  // 제품 이름은 답마다 붙은 entities에 있다. 이름이 빠져 있으면 응답 맨 위 entities에서 찾는다.
  const names = new Map([...(body.cells_4w?.entities ?? []), ...(body.entities ?? [])].map((e) => [e.id, e]));
  const answers = (body.responses ?? []).map((r) => ({
    model: r.model_id,
    name: modelName.get(r.model_id) ?? r.model_id,
    ok: r.status === 'ok' && Boolean(r.response_text),
    named: [...(r.entities ?? [])]
      .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
      .map((e) => ({ slug: e.slug ?? names.get(e.id ?? e.entity_id)?.slug, name: e.name ?? names.get(e.id ?? e.entity_id)?.name }))
      .filter((e) => e.slug && e.name),
    ...readRepairTalk(r.response_text),
  }));
  return {
    week: body.week_start,
    method: body.methodology_version ?? null,
    rule: RULE,
    question: { slug: body.question?.slug, text: body.question?.text },
    answers,
  };
}

export function repairCount(weeks) {
  const list = [weeks].flat().flatMap((w) => w.answers.filter((a) => a.ok));
  return {
    total: list.length,
    said: list.filter((a) => a.said).length,
    where: list.filter((a) => a.where).length,
  };
}
