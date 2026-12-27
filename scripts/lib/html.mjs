export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const jsonFor = (v) => JSON.stringify(v).replace(/</g, '\\u003c');

export const GENRANK = 'https://www.genrank.com';
export const entityUrl = (slug) => `${GENRANK}/ko-kr/e/${encodeURIComponent(slug)}`;
export const questionUrl = (slug) => `${GENRANK}/ko-kr/q/${encodeURIComponent(slug)}`;
export const mapUrl = (addr) => `https://map.naver.com/p/search/${encodeURIComponent(addr)}`;

export const shortDate = (d) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
export const longDate = (d) => `${d.slice(0, 4)}년 ${shortDate(d)}`;
export const kst = (iso) => {
  const p = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso));
  const v = Object.fromEntries(p.map((x) => [x.type, x.value]));
  return `${v.month}월 ${v.day}일 ${v.hour}:${v.minute}`;
};

// 받침에 따라 조사를 고른다. 한글이 아니면 앞의 것을 쓴다.
export function josa(word, pair) {
  const [withEnd, without] = pair.split('/');
  const c = word.trim().charCodeAt(word.trim().length - 1);
  if (c < 0xac00 || c > 0xd7a3) return word + (/[aeiouAEIOU]$/.test(word) || /[Gg]$/.test(word) ? without : withEnd);
  const end = (c - 0xac00) % 28;
  if (pair === '으로/로' && end === 8) return `${word}로`;
  return word + (end ? withEnd : without);
}
