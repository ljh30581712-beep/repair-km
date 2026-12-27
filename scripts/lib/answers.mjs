// AI 답변 글에서 수리 이야기를 찾는다. 규칙은 세 줄이고, 화면에 찾은 문장을 같이 보여 준다.

// 1. A/S 이야기가 나온 문장
export const SAID = /(?<![A-Za-z])A\s?\/?\s?S(?![A-Za-z])|에이에스|애프터\s?서비스|사후\s?(?:관리|서비스|지원)|서비스\s?센터|수리|무상\s?보증|보증\s?(?:기간|수리|서비스)/;
// 2. 맡길 곳 이름과 맡기는 방법이 같은 문장에 있거나
const PLACE = /하이마트|(?:서비스|수리|A\s?\/?\s?S)\s?센터|지정점|대리점|직영점|매장/;
const ROUTE = /접수|맡기|맡길|방문|출장|택배|수거|예약|문의/;
const BROKEN = /고장/;
// 3. 전화번호가 있으면 '어디로 가야 하는지 알려 준 답'으로 센다
const PHONE = /(?<![\d-])(?:1[5-9]\d{2}-\d{4}|0\d{1,2}-\d{3,4}-\d{4})(?![\d-])/;

export function splitSentences(text) {
  return String(text ?? '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[*_`#>|]+/g, ' ')
    .split(/(?<=[.!?。])\s+|\n+/)
    .map((s) => s.replace(/^[\s\-•·\d.)]+(?=[가-힣A-Za-z])/, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

// 근거로 보여 줄 만큼만 자른다. 답변 전문은 저장하지 않는다.
export function clip(sentence, max = 64) {
  if (sentence.length <= max) return sentence;
  const at = sentence.search(SAID);
  const start = Math.max(0, Math.min(at - Math.floor(max / 3), sentence.length - max));
  const cut = sentence.slice(start, start + max).trim();
  return `${start > 0 ? '…' : ''}${cut}${start + max < sentence.length ? '…' : ''}`;
}

const about = (s) => SAID.test(s) || BROKEN.test(s);
const tellsWhere = (s) => about(s) && ((PLACE.test(s) && ROUTE.test(s)) || PHONE.test(s));

// 맡길 곳이나 맡기는 방법 중 하나만 있어서 세지 않은 문장. 규칙이 놓친 것이 없는지 기록에서 확인한다.
export const borderline = (text) => splitSentences(text)
  .filter((s) => about(s) && !tellsWhere(s) && (PLACE.test(s) || ROUTE.test(s))).map((s) => clip(s));

export function readRepairTalk(text) {
  const all = splitSentences(text);
  const where = all.filter(tellsWhere);
  const said = all.filter((s) => SAID.test(s) || where.includes(s));
  const pick = where[0] ?? said[0];
  return { said: said.length > 0, where: where.length > 0, quote: pick ? clip(pick) : null };
}
