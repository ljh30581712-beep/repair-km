export { esc } from '../../src/sign.js';
export const jsonFor = (v) => JSON.stringify(v).replace(/</g, '\\u003c');

export const GENRANK = 'https://www.genrank.com';
export const entityUrl = (slug) => `${GENRANK}/ko-kr/e/${encodeURIComponent(slug)}`;
export const questionUrl = (slug) => `${GENRANK}/ko-kr/q/${encodeURIComponent(slug)}`;

export const shortDate = (d) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;
export const longDate = (d) => `${d.slice(0, 4)}년 ${shortDate(d)}`;
export const kst = (iso) => {
  const p = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso));
  const v = Object.fromEntries(p.map((x) => [x.type, x.value]));
  return `${v.month}월 ${v.day}일 ${v.hour}:${v.minute}`;
};

// 받침에 따라 조사를 고른다. 영문은 소리 내어 읽은 끝소리로 본다(JBL은 '엘', LG는 '지').
export { josa } from '../../src/sign.js';
