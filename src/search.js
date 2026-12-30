// 동네 이름 찾기. 브라우저와 시험이 같이 쓴다.
const squash = (s) => s.toLowerCase().replace(/[\s·.,()]/g, '');
const noNumber = (s) => s.replace(/제?\d+(?=가?동$|가$)/, ''); // 역삼1동 -> 역삼동
const noSuffix = (s) => s.replace(/[시군구]$/, ''); // 강남구 -> 강남
const loose = (s) => s.replace(/[시군구](?=.)/g, ''); // 수원시영통구 -> 수원영통구

// '서울특별시 강남구', '경기도 성남시'처럼 긴 이름으로 적어도 찾게 시·도 이름을 짧게 바꾼다.
const LONG = [
  [/^(서울|부산|대구|인천|광주|대전|울산)(?:특별시|광역시|시)/, '$1'],
  [/^세종(?:특별자치시|시)/, '세종'], [/^경기도/, '경기'], [/^강원(?:특별자치)?도/, '강원'],
  [/^전북특별자치도/, '전북'], [/^제주(?:특별자치)?도/, '제주'],
  [/^충청([남북])도/, '충$1'], [/^전라([남북])도/, '전$1'], [/^경상([남북])도/, '경$1'],
  [/^전남광주통합특별시/, '전남광주'],
];
const short = (w) => LONG.reduce((s, [re, to]) => s.replace(re, to), w);

// 2026년에 이름이 바뀐 곳은 예전 이름으로 적는 사람이 많다.
const OLD = { '인천 제물포구': ['중구', '동구'], '인천 영종구': ['중구'], '인천 서해구': ['서구'], '인천 검단구': ['서구'] };

// 저장된 표를 풀어서 찾기 좋게 만든다. r: [화면 주소, 시군구, 한가운데 동네], t: [번호, 이름, 시군구 순서, 위도, 경도]
export function openTowns({ r, t }) {
  const areas = r.map(([path, area, rep]) => {
    const [sido, ...rest] = area.split(' ');
    const names = [...rest, ...(OLD[area] ?? [])];
    // 전남광주통합특별시는 아직 '광주 북구', '전남 목포시'로 적는 사람이 많다.
    const sidos = sido === '전남광주' ? [/구$/.test(area) ? '광주' : '전남', sido] : [sido];
    // 띄어 쓰지 않은 '서울강남구역삼동', '수원영통'은 시·도나 시·군·구가 시작하는 자리부터만 맞춘다.
    const from = [...rest.map((_, i) => rest.slice(i).join('')), ...(OLD[area] ?? [])];
    return { path, area, rep, names, sidos, keys: [...from, ...sidos.flatMap((s) => [rest.join(''), ...(OLD[area] ?? [])].map((x) => s + x))] };
  });
  return t.map(([code, name, i, la, lo]) => {
    const a = areas[i];
    const n = squash(name);
    const both = [...new Set([n, noNumber(n)])];
    return { code, name, la, lo, path: a.path, area: a.area, rep: a.rep, key: { both, area: a, joined: a.keys.flatMap((k) => both.flatMap((b) => [k + b, loose(k + b)])) } };
  });
}

function hits({ both, area, joined }, word) {
  const w = short(word);
  // '광주'라고 적으면 전남에 있는 군까지 나오지 않게 '전남광주'는 길게 적었을 때만 맞춘다.
  const wide = w.startsWith('전남광주');
  return both.some((b) => b.includes(word)) || area.names.some((n) => n.startsWith(word))
    || area.sidos.some((s, i) => (!i || wide) && s.startsWith(w))
    || joined.some((k) => k.startsWith(w) && (wide || !k.startsWith('전남광주')));
}

function find(list, words) {
  const last = words.at(-1);
  const out = [];
  const areas = new Map();
  for (const t of list) {
    if (!words.every((w) => hits(t.key, w))) continue;
    const { both, area } = t.key;
    if (both.some((b) => b.includes(last))) {
      out.push({ ...t, score: both.includes(last) ? 0 : both.some((b) => b.startsWith(last)) ? 1 : 2 });
      if (!area.names.some((n) => n.startsWith(last))) continue;
    } else out.push({ ...t, score: 4 });
    if (areas.has(t.path)) continue;
    const same = area.names.some((n) => n === last || (last.length > 1 && noSuffix(n) === last));
    const near = area.names.some((n) => last.length > 1 && n.startsWith(last));
    areas.set(t.path, { ...t, whole: true, score: same ? 0 : near ? 0.5 : 3 });
  }
  // 시군구 이름만 적었으면 그 안의 동네까지, 여러 곳에 걸리면 시군구만 보여 준다.
  const found = areas.size === 1 ? out : out.filter((t) => t.score < 4);
  const size = (t) => (t.whole ? 0 : t.name.length);
  return [...areas.values(), ...found]
    .sort((a, b) => a.score - b.score || size(a) - size(b) || a.area.localeCompare(b.area, 'ko') || (a.score < 4 ? a.name.localeCompare(b.name, 'ko', { numeric: true }) : 0))
    .slice(0, 7);
}

export function search(list, text) {
  const words = text.trim().split(/\s+/).map(squash).filter(Boolean);
  // 주소를 통째로 넣으면('예산읍 관작리 12') 못 알아듣는 뒷부분을 하나씩 떼고 다시 찾는다.
  for (let n = words.length; n > 0; n -= 1) {
    const got = find(list, words.slice(0, n));
    if (got.length) return got;
  }
  // '울릉도', '강남역'은 '울릉', '강남'으로 다시 찾는다.
  const [w] = words;
  return w && /..[도역]$/.test(w) ? find(list, [w.slice(0, -1)]) : [];
}
