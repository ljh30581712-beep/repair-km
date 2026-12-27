import { createClient } from '../scripts/lib/genrank.mjs';
const api = createClient({ key: process.env.GENRANK_API_KEY, log: (m) => console.log(m) });
for (const key of ['products-home-vacuums', 'products-home-coffee-machines', 'products-beauty-hair-tools', 'products-electronics-computers', 'products-home-air', 'products-home-appliances-small', 'products-home-appliances-major', 'products-beauty-grooming']) {
  const { body } = await api.get(`/categories/${key}/questions`, { limit: 100 });
  console.log(`== ${key} ${body.category?.name_ko}`);
  for (const q of body.questions) if (q.status === 'active' && !q.region_id) console.log(`${q.slug} | ${q.intent} | ${q.text} | 이름 ${q.gate?.entities ?? '-'} | ${q.weeks_measured}주`);
}
