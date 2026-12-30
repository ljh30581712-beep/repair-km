// AI가 적은 제품 이름에서 브랜드를 찾는다. '삼성 RT20FARL3S9'도 '비스포크 AI 콤보'도 삼성이다.

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// 영문은 낱말이 끊기는 곳에서만 맞춘다. 'hp'가 'iphone'에 걸리지 않게 하려는 것이다.
const at = (name, word) => {
  if (!/^[\x20-\x7e]+$/.test(word)) return name.indexOf(word);
  const right = /[a-z]$/.test(word) ? '(?![a-z])' : '';
  return name.search(new RegExp(`(?<![a-z0-9])${escRe(word)}${right}`));
};

// 브랜드가 둘 나오면 먼저 적힌 쪽, 같은 자리에서 시작하면 긴 이름 쪽으로 본다.
export function brandOf(name, brands, product) {
  const n = name.toLowerCase();
  let best = null;
  for (const brand of brands) {
    if (brand.only && product && !brand.only.includes(product)) continue;
    if (brand.not?.some((w) => n.includes(w))) continue; // '링크 갤럭시아'는 갤럭시가 아니다
    for (const w of brand.match) {
      const word = w.toLowerCase();
      const i = at(n, word);
      if (i < 0) continue;
      if (!best || i < best.i || (i === best.i && word.length > best.len)) best = { brand, i, len: word.length };
    }
  }
  return best?.brand ?? null;
}

// '삼성 RT20FARL3S9' -> 'RT20FARL3S9'. 브랜드 이름은 바로 옆에 크게 적혀 있어서 뺀다.
export function modelName(name, brand) {
  let n = name.replace(/^\[[^\]]*\]\s*/, '');
  for (const w of [`${brand.name}전자`, `${brand.name}홈시스`, `${brand.name}컴퓨터`, brand.name, ...brand.match].sort((a, b) => b.length - a.length)) {
    const word = w.trim();
    if (word.length < 2) continue;
    const re = new RegExp(`^${escRe(word)}(?:\\s*\\([^)]*\\))?(?=\\s)\\s*`, 'i');
    if (re.test(n) && !KEEP.test(word)) { n = n.replace(re, ''); break; }
  }
  n = n.trim().replace(/^\(([^()]*)\)$/, '$1');
  const same = [brand.name, `${brand.name}전자`, `${brand.name}홈시스`, ...brand.match].some((w) => w.trim().toLowerCase() === n.toLowerCase() && !KEEP.test(w.trim()));
  return same || /브랜드$|^electronics$/i.test(n) ? '' : n;
}
// 이런 말은 브랜드가 아니라 제품 이름이라 남긴다.
const KEEP = /^(?:비스포크|bespoke|갤럭시|galaxy|무풍|프리스타일|freestyle|디오스|휘센|트롬|코드제로|퓨리케어|스타일러|시네빔|올레드|오브제컬렉션|김치톡톡|아이패드|ipad|맥북|macbook|아이폰|iphone|에어팟|airpods|아이맥|imac|캐스퍼|그랜저|쏘나타|아반떼|아이오닉|ioniq|제네시스|genesis|g[v]?\d+|model [y3]|람대쉬|lift|mx vertical|포코|poco|레드미|redmi|팬텀|라떼고|lattego|바리스티나|뽀송|딤채|사운드코어|soundcore|nebula|qrevo|q revo|saros|s10 maxv|더플렌더|룰루|비렉스|berex|파우제|제트봇|크리스탈|crystal uhd|ecotank|et-|dcp-|mfc-|hl-|shp-|un-a|due\d|dee6|bei3|bef3|fc25|w20w|sc5m|nz63|dw\d0|df90|qn90|wd80|k5|k8|pcx|wh-1000xm|wf-1000xm|쏘렌토|스포티지|셀토스|싼타페|투싼|팰리세이드|palisade|코나|트레일블레이저|moto g|토레스|그랑 콜레오스|프로아트|proart|rog|legion|샤오신패드|ecam|포러너|forerunner|venu|워시타워|나노셀|vs90f|버즈 프로|v12 디텍트|mx master|시리즈 9|오토 아이큐|bl871|tb401|비전 ?110|t90 프로 옴니|x60 마스터|eq900|bhd|ep1220|hr3752|es-lv)$/i;
