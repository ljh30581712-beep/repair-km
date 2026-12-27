import { createClient } from '../scripts/lib/genrank.mjs';
const api = createClient({ key: process.env.GENRANK_API_KEY });
const { body } = await api.get('/categories', { limit: 1000 });
const all = body.categories;
const kids = (k) => all.filter((x) => x.parent_key === k);
console.log('전체', all.length);
for (const t of all.filter((x) => x.level === 1 || !x.parent_key)) console.log('TOP', t.key, t.name_ko, t.questions, t.brands);
const want = /가전|전자|디지털|청소기|노트북|태블릿|이어폰|헤드폰|커피머신|공기청정|제습|가습|드라이|면도|카메라|모니터|프린터|스피커|TV|냉장|세탁|에어컨|밥솥|정수기|안마/;
const show = (x, d) => { console.log(`${'  '.repeat(d)}${x.key} | ${x.name_ko} | 질문 ${x.questions} | 브랜드 ${x.brands} | ${(x.leaders ?? []).map((l) => l.name).join(', ')}`); for (const k of kids(x.key)) show(k, d + 1); };
const picked = new Set();
for (const x of all) if (want.test(x.name_ko ?? '') && !picked.has(x.parent_key)) { const mark = (y) => { picked.add(y.key); kids(y.key).forEach(mark); }; if (!picked.has(x.key)) { mark(x); show(x, 0); } }
