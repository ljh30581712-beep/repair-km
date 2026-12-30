// 붙여 넣은 AI 답에서 제품과 브랜드 이름을 찾는다. 브라우저와 시험이 같이 쓴다.
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// 낱말이 나온 자리들. 영문은 낱말이 끊기는 곳에서만 맞춘다. 'hp'가 'iphone'에 걸리지 않게 하려는 것이다.
// 앞을 돌아보는 정규식은 예전 아이폰(iOS 16.3까지)에서 오류가 나서, 앞 글자를 같이 잡은 뒤 뺀다.
function spots(t, word) {
  const w = word.toLowerCase();
  const re = /^[\x20-\x7e]+$/.test(w) ? `(^|[^a-z0-9])${escRe(w)}${/[a-z]$/.test(w) ? '(?![a-z])' : ''}` : `()${escRe(w)}`;
  return [...t.matchAll(new RegExp(re, 'g'))].map((m) => m.index + m[1].length);
}

// 어떤 제품 이야기인지. 이름이 많이 나온 제품, 같으면 먼저 나온 제품으로 본다. kinds: [[번호, [부르는 말]]]
export function guessProduct(text, kinds) {
  const t = text.toLowerCase();
  let best = null;
  for (const [id, words] of kinds) {
    const at = new Set(words.flatMap((w) => spots(t, w)));
    if (!at.size) continue;
    const first = Math.min(...at);
    if (!best || at.size > best.n || (at.size === best.n && first < best.first)) best = { id, n: at.size, first };
  }
  return best?.id ?? null;
}

// 브랜드마다 처음 나온 자리. 같은 자리에 겹치면 긴 이름으로 본다. brands: [{ id, match, only, not }]
export function findBrands(text, brands, product) {
  const t = text.toLowerCase();
  const all = [];
  for (const b of brands) {
    if (b.only && product && !b.only.includes(product)) continue;
    for (const w of b.match) {
      for (const at of spots(t, w)) {
        const line = t.slice(t.lastIndexOf('\n', at) + 1, (t.indexOf('\n', at) + 1 || t.length + 1) - 1);
        if (b.not?.some((x) => line.includes(x))) continue;
        all.push({ id: b.id, at, end: at + w.length });
      }
    }
  }
  all.sort((a, b) => a.at - b.at || b.end - a.end);
  const out = [];
  let end = -1;
  for (const h of all) {
    if (h.at < end) continue;
    end = h.end;
    if (!out.some((o) => o.id === h.id)) out.push(h);
  }
  return out;
}

// 브랜드 이름 앞에 표지판을 달아 HTML과 복사할 글을 만든다. sign(id)는 { text, call }을 돌려준다.
export function annotate(text, found, sign, esc) {
  let html = '';
  let plain = '';
  let at = 0;
  for (const f of found) {
    const s = sign(f.id);
    html += `${esc(text.slice(at, f.at))}<span class="chip${s.call ? ' call' : ''}">${esc(s.text)}</span>`;
    plain += `${text.slice(at, f.at)}[${s.text}] `;
    at = f.at;
  }
  return { html: html + esc(text.slice(at)), plain: plain + text.slice(at) };
}
