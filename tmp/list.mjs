import { createClient } from '../scripts/lib/genrank.mjs';
import { borderline, readRepairTalk } from '../scripts/lib/answers.mjs';
import { repairCount, toWeek } from '../scripts/lib/week.mjs';
const api = createClient({ key: process.env.GENRANK_API_KEY });
for (const slug of ['home-vacuums-best-cordless-stick', 'home-coffee-machines-best-fully-automatic', 'home-coffee-machines-best-semi-automatic', 'electronics-computers-best-general', 'air-purifiers-offer-value-money-ko', 'home-appliances-major-best-washing-machine', 'home-appliances-major-best-refrigerator', 'home-appliances-small-best-food-disposer', 'home-appliances-small-best-air-fryer', 'beauty-grooming-best-electric-shaver', 'home-air-best-humidity', 'home-appliances-small-best-rice-cooker']) {
  const { body } = await api.get(`/questions/${slug}/results`);
  const w = toWeek(body);
  const n = repairCount(w);
  console.log(`== ${slug} | ${body.question?.text} | ${w.week} | 답 ${n.total}, A/S 말 ${n.said}, 맡길 곳 ${n.where}`);
  console.log(`   ${w.entities.slice(0, 16).map((e) => `${e.name} ${e.mentions}/${w.trials}`).join(' · ')}`);
  for (const a of w.answers.filter((x) => x.where)) console.log(`   맡길 곳(${a.name}): ${a.quote}`);
  for (const r of body.responses ?? []) for (const s of borderline(r.response_text)) console.log(`   애매(${r.model_id}): ${s}`);
}
