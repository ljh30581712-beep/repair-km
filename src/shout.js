// "고장 났어요!" 하고 외친 소리가 고치는 곳에 닿기까지 걸리는 시간.
// 소리는 곧게 가므로 직선거리를 그대로 쓴다. 화면을 미리 만들 때(Node)와 브라우저에서 같이 쓴다.
import { actsHtml, esc, josa, kmText, proofHtml } from './sign.js';
import { pickFar } from './way.js';

export const SPEED = 0.34; // 소리가 1초에 가는 거리(km). 기온 15도에서 340m
export const hearIn = (km) => km / SPEED; // 닿기까지 걸리는 초

export function timeParts(sec) {
  const n = Math.max(1, Math.round(sec));
  const m = Math.floor(n / 60);
  const s = n % 60;
  return [m && [String(m), '분'], (s || !m) && [String(s), '초']].filter(Boolean);
}
export const timeText = (sec) => timeParts(sec).map((p) => p.join('')).join(' ');
export const timeHtml = (sec) => timeParts(sec).map(([n, u]) => `<span class="num">${n}</span><span class="unit">${u}</span>`).join('');

// 소리가 먼저 닿는 순서로 줄을 세운다. 번호는 AI 답에 많이 나온 순서라서, 1번이 제일 늦게 들을 수도 있다.
export const inOrder = (rows, hits) => rows.map((row, i) => ({ row, rank: i + 1, hit: hits[i] })).filter((x) => x.hit)
  .map((x) => ({ ...x, sec: hearIn(x.hit.km) })).sort((a, b) => a.sec - b.sec);
// 이야기할 한 곳: 50km보다 먼 브랜드 가운데 AI가 제일 많이 추천한 것. 다 가까우면 제일 먼 것
export const goalOf = (list) => pickFar(list) ?? [...list].sort((a, b) => b.hit.km - a.hit.km)[0];

// 표지판 한 줄: 몇 초 뒤에 듣는지. --part는 소리가 그곳까지 간 만큼(0~1)
export const hearRowHtml = ({ row, rank, hit, sec }, { total, brandHref, entityHref, wayHref }) => `<li class="row hear" data-id="${esc(row.id)}">
<span class="shield"><span class="sr">AI 답에 많이 나온 순서 </span>${rank}</span>
<div class="who"><a href="${esc(brandHref(row))}"><b>${esc(row.name)}</b><small>${esc(row.model)}</small></a></div>
<div class="far"><span class="place">${esc(hit.place.label)}${row.via ? ' 접수' : ''} ${kmText(hit.km)}</span>${timeHtml(sec)}</div>
<div class="under"><span data-hear>${esc(hit.place.name)}</span>${proofHtml(row, total, entityHref(row))}</div>
${actsHtml(row, hit, wayHref)}<i class="went"></i></li>`;

// 화면 맨 위의 한 문장
export function leadHtml(list, from) {
  const [near] = list;
  const goal = goalOf(list);
  const say = (x) => `${esc(josa(x.row.name, '은/는'))} <b class="nb">${timeText(x.sec)}</b>`;
  return `${esc(from)}에서 외치면 ${near === goal ? say(goal) : `${say(near)}, ${goal.rank === 1 ? 'AI가 제일 많이 추천한 ' : ''}${say(goal)}`} 뒤에 듣습니다.`;
}

// 소리로 부르면 이만큼 걸리지만 전화는 바로 된다는 것을 알려 준다.
export function goalHtml({ row, hit, sec }, from) {
  const tel = hit.place.tel || row.phone;
  return `<h2>${esc(josa(row.name, '은/는'))} <span class="nb">${timeText(sec)} 뒤에</span> 듣습니다</h2>
<p>${esc(from)}에서 ${esc(hit.place.label)}까지 ${kmText(hit.km)}입니다. 대답이 돌아오려면 또 ${josa(timeText(sec), '이/가')} 걸립니다. 전화는 바로 들립니다.</p>
<div class="btns">${tel ? `<a class="btn main" href="tel:${esc(tel)}">${esc(tel)} 전화하기</a>` : ''}<button type="button" class="btn" id="tell">이 결과 보내기</button></div>`;
}

// 찾아갈 곳이 없어서 외쳐도 들을 곳이 없는 브랜드
export const deafText = (rows) => {
  const none = rows.filter((r) => r.state !== 'km');
  return none.length ? `찾아갈 곳이 없어 뺀 브랜드: ${none.map((r) => `${r.name}(${r.word})`).join(', ')}` : '';
};

// 첫 화면과 제품 화면에서 외쳐 보기로 들어가는 단추의 글
export const yellText = (x) => `${x.row.name}까지 ${timeText(hearIn(x.hit.km))}`;
export const MEGAPHONE = '<svg viewBox="0 0 48 40" width="42" height="35" aria-hidden="true"><path d="M5 15h9l16-10v30L14 25H5z" fill="#fff" stroke="#16201d" stroke-width="3" stroke-linejoin="round"/><path d="M12 25l3 10h6l-3-8" fill="#16201d" stroke="#16201d" stroke-width="3" stroke-linejoin="round"/><path d="M36 13q4 7 0 14M41 8q7 12 0 24" fill="none" stroke="#16201d" stroke-width="3" stroke-linecap="round"/></svg>';
