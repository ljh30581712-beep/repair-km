export { esc } from '../../src/sign.js';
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

// 받침에 따라 조사를 고른다. 영문은 소리 내어 읽은 끝소리로 본다(JBL은 '엘', LG는 '지').
export function josa(word, pair) {
  const [withEnd, without] = pair.split('/');
  const w = word.trim().replace(/\([^)]*\)$/, '');
  const last = w.at(-1);
  const code = last.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    const end = (code - 0xac00) % 28;
    if (pair === '으로/로' && end === 8) return `${word}로`;
    return word + (end ? withEnd : without);
  }
  if (/[A-Z]/.test(last)) return word + (/[LMNR]/.test(last) ? withEnd : without);
  if (/[0-9]/.test(last)) return word + (/[013678]/.test(last) ? withEnd : without);
  return word + (/[aeiouyw]/.test(last) ? without : withEnd);
}
