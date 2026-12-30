// AI 답변 글에서 수리 이야기를 찾는다. 규칙은 세 줄이고, 화면에 찾은 문장을 같이 보여 준다.

// 문장을 읽고 자르는 방법을 바꾸면 이 숫자를 올린다. 예전 방법으로 읽어 둔 답은 다음에 받을 때 다시 읽는다.
export const RULE = 4;

// 1. A/S 이야기가 나온 문장. 'AS186HWWA', 'DDS-S100AS' 같은 모델 번호와 '정수리'는 A/S가 아니다.
export const SAID = /(?<![A-Za-z])A\s?\/\s?S(?![A-Za-z])|(?<![A-Za-z0-9-])AS(?![A-Za-z0-9-])|에이에스|애프터\s?서비스|사후\s?(?:관리|서비스|지원)|서비스\s?센터|(?<![정독])수리|무상\s?보증|보증\s?(?:기간|수리|서비스)/;
// 2. 맡길 곳 이름과 맡기는 방법이 같은 문장에 있거나
const PLACE = /하이마트|(?:서비스|수리|A\/?S)\s?센터|지정점|대리점|직영점|매장/;
const ROUTE = /접수|맡기|맡길|방문|출장|택배|수거|예약|문의/;
const BROKEN = /고장/;
// 3. 전화번호가 있으면 '어디로 가야 하는지 알려 준 답'으로 센다
const PHONE = /(?<![\d-])(?:1[5-9]\d{2}-\d{4}|0\d{1,2}-\d{3,4}-\d{4})(?![\d-])/;

// 굵게, 링크, 각주 번호, 표 같은 꾸밈만 걷어 낸다. 줄 앞의 '1. '은 번호지만 '10만 원대'의 10은 글이라 남긴다.
const MARK = /^\s*(?:(?:#{1,6}|>|[-+*•·])\s+|\d{1,2}[.)]\s+|[①-⑳]\s*)+/;
function undress(line) {
  if (/^[\s|:-]+$/.test(line)) return ''; // 표의 가로줄
  const row = /^\s*\|.*\|\s*$/.test(line) ? line.split('|').map((c) => c.trim()).filter(Boolean).join(', ') : line;
  return row.replace(MARK, '').replace(/\*+|__|`/g, '').replace(/\|/g, ' ').replace(/\\([~\-_.()[\]#+])/g, '$1').replace(/\s+/g, ' ').trim()
    .replace(/^[:,)]\s*/, ''); // 원래 글에서 제품 이름 링크가 빠져 ': 203L…'로 시작하는 줄이 있다
}
// [글자](주소)에서 글자만 남긴다. 글자 안에 괄호나 다른 링크가 또 있을 수 있어서 바뀌지 않을 때까지 되풀이한다.
const LINK = /\[((?:[^[\]]|\[[^[\]]*\])*)\]\((?:[^()\n]|\([^()\n]*\))*\)/g;
function unlink(text) {
  let now = text;
  for (let i = 0; i < 4; i += 1) { const next = now.replace(LINK, '$1'); if (next === now) break; now = next; }
  return now;
}
export function splitSentences(text) {
  return unlink(String(text ?? '').replace(/!\[[^\]]*\]\([^)]*\)/g, ''))
    .replace(/\s?\[\^?\d+(?:\s*[,–-]\s*\d+)*\]/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/?[a-z][^<>]*>/gi, '')
    .split(/\n+/).map(undress)
    .flatMap((line) => line.split(/(?<=[.!?。])\s+/))
    .map((x) => x.replace(MARK, '').trim())
    .filter(Boolean);
}

// 근거로 보여 줄 만큼만 자른다. 답변 전문은 저장하지 않는다. 낱말 가운데에서는 자르지 않는다.
export function clip(sentence, max = 70) {
  if (sentence.length <= max) return sentence;
  const at = Math.max(0, sentence.search(SAID));
  // 찾은 말이 앞쪽에 있으면 문장 처음부터 보여 주고, 뒤쪽에 있으면 그 둘레를 보여 준다.
  let start = at + 14 < max ? 0 : Math.max(0, Math.min(at - Math.floor(max / 3), sentence.length - max));
  let end = Math.min(sentence.length, start + max);
  if (start > 0) { const gap = sentence.indexOf(' ', start - 1); start = gap >= 0 && gap < at ? gap + 1 : at; }
  if (end < sentence.length) { const gap = sentence.lastIndexOf(' ', end); if (gap > at) end = gap; }
  const cut = sentence.slice(start, end).replace(/^[\s,·)]+|[\s,·(]+$/g, '');
  return `${start > 0 ? '…' : ''}${cut}${end < sentence.length ? '…' : ''}`;
}

const about = (s) => SAID.test(s) || BROKEN.test(s);
const tellsWhere = (s) => about(s) && ((PLACE.test(s) && ROUTE.test(s)) || PHONE.test(s));

// 맡길 곳이나 맡기는 방법 중 하나만 있어서 세지 않은 문장. 규칙이 놓친 것이 없는지 기록에서 확인한다.
export const borderline = (text) => splitSentences(text)
  .filter((s) => about(s) && !tellsWhere(s) && (PLACE.test(s) || ROUTE.test(s))).map((s) => clip(s));

// 꾸밈이 덜 걷힌 문장. 기록에 남겨서 규칙을 고칠 때 본다.
export const untidy = (quote) => /\]\(|\[\[|\*\*|^[:)\]]/.test(quote ?? '');

export function readRepairTalk(text) {
  const all = splitSentences(text);
  const where = all.filter(tellsWhere);
  const said = all.filter((s) => SAID.test(s) || where.includes(s));
  const pick = where[0] ?? said.find((s) => s.length > 14) ?? said[0]; // '사후 관리' 같은 소제목보다 문장을 고른다
  return { said: said.length > 0, where: where.length > 0, quote: pick ? clip(pick) : null };
}
