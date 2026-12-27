import { mkdir, writeFile } from 'node:fs/promises';
import { borderline } from '../scripts/lib/answers.mjs';
import { createClient } from '../scripts/lib/genrank.mjs';
import { repairCount, toWeek } from '../scripts/lib/week.mjs';
const P = {
  'refrigerator': 'home-appliances-major-best-refrigerator', 'kimchi-refrigerator': 'home-appliances-major-best-kimchi-refrigerator',
  'induction': 'home-appliances-major-best-induction', 'dishwasher': 'home-appliances-major-best-dishwasher', 'rice-cooker': 'home-appliances-small-best-rice-cooker',
  'coffee-machine': 'home-coffee-machines-best-fully-automatic', 'air-fryer': 'home-appliances-small-best-air-fryer', 'food-disposer': 'home-appliances-small-best-food-disposer',
  'water-purifier': 'home-water-purifiers-best-general', 'blender': 'home-appliances-small-best-blender',
  'robot-vacuum': 'home-vacuums-best-robot-vacuum', 'cordless-vacuum': 'home-vacuums-best-cordless-stick', 'washer-dryer': 'home-appliances-major-best-washing-machine', 'clothing-care': 'home-appliances-major-best-clothing-care',
  'air-purifier': 'air-purifiers-offer-value-money-ko', 'air-conditioner': 'home-appliances-major-transactional-air-conditioner', 'fan': 'home-air-best-fan', 'dehumidifier': 'home-air-best-humidity', 'heated-mat': 'home-air-best-heating',
  'laptop': 'electronics-computers-best-general', 'desktop': 'electronics-computers-best-general-3', 'phone': 'electronics-phones-best-general-2', 'tablet': 'electronics-phones-best-general', 'monitor': 'electronics-tvs-best-general-3',
  'keyboard': 'electronics-peripherals-best-general-2', 'mouse': 'electronics-peripherals-best-general-3', 'printer': 'printers-overall-ko', 'smartwatch': 'electronics-wearables-best-general',
  'tv': 'budget-tvs-great-performance-ko', 'earbuds': 'electronics-audio-best-general', 'headphones': 'noise-cancelling-headphones-available-ko', 'projector': 'electronics-projectors-best-general', 'speaker': 'electronics-speakers-best-general',
  'massage-chair': 'health-massage-best-massage-chair', 'shaver': 'beauty-grooming-best-electric-shaver', 'hair-dryer': 'beauty-devices-best-hair-dryer', 'door-lock': 'electronics-smarthome-best-general-3', 'bidet': 'home-bidets-best-general',
  'sedan': 'vehicles-cars-choose-general', 'suv': 'vehicles-suvs-best-general', 'electric-car': 'vehicles-ev-best-general', 'compact-car': 'vehicles-cars-best-general', 'motorcycle': 'vehicles-motorcycles-best-general', 'e-bike': 'e-bikes-e-scooters-commuting-ko', 'dash-cam': 'vehicles-accessories-best-general',
};
const api = createClient({ key: process.env.GENRANK_API_KEY });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
await mkdir('tmp/out', { recursive: true });
let calls = 0;
for (const [id, slug] of Object.entries(P)) {
  const weeks = [];
  for (const week of ['2026-12-27', '2026-12-20', '2026-12-13', '2026-12-06']) {
    try {
      const { body } = await api.get(`/questions/${slug}/results`, { week });
      const w = toWeek(body);
      w.border = (body.responses ?? []).flatMap((r) => borderline(r.response_text).map((s) => `${r.model_id}: ${s}`));
      weeks.push(w);
    } catch (e) { console.log(id, week, e.code, e.message); }
    calls += 1;
    await pause(2100);
  }
  await writeFile(`tmp/out/${id}.json`, JSON.stringify({ id, slug, weeks }));
  const s = weeks.map(repairCount);
  console.log(`${id}: ${s.map((n) => `${n.where}/${n.said}/${n.total}`).join(' ')} | ${(weeks[0]?.entities ?? []).slice(0, 5).map((e) => `${e.name} ${e.mentions}`).join(', ')}`);
}
console.log('호출', calls);
