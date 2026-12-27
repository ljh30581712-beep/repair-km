// 거리 재는 식은 브라우저와 같은 것을 쓴다.
export { distance, kmParts, kmText, nearest } from '../../src/sign.js';

export function median(list) {
  const s = [...list].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
