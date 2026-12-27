// 직선거리(km). 지구를 반지름 6,371km 공으로 본다.
const RAD = Math.PI / 180;

export function distance(a, b) {
  const dLat = (b.la - a.la) * RAD;
  const dLon = (b.lo - a.lo) * RAD;
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(a.la * RAD) * Math.cos(b.la * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export function nearest(from, places, count = 1) {
  return places
    .map((place) => ({ place, km: distance(from, place) }))
    .sort((x, y) => x.km - y.km)
    .slice(0, count);
}

export const showKm = (km) => (km < 1 ? { n: '1', unit: 'km 안' } : { n: String(Math.round(km)), unit: 'km' });
export const textKm = (km) => { const k = showKm(km); return `${k.n}${k.unit}`; };

export function median(list) {
  const s = [...list].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
