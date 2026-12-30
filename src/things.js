// 산 제품의 보증 날짜와 달력 파일. 브라우저와 시험이 같이 쓴다. 날짜는 '2026-12-31' 꼴로 다룬다.
const day = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

// 보증이 끝나는 날. 1월 31일에 산 뒤 한 달이면 2월 말일이 된다.
export function endOf(on, months) {
  const [y, m, d] = on.split('-').map(Number);
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return iso(Date.UTC(y, m - 1 + months, Math.min(d, last)));
}
export const daysLeft = (end, today) => Math.round((day(end) - day(today)) / 864e5);
export const before = (date, days) => iso(day(date) - days * 864e5);
export const dateText = (date) => { const [y, m, d] = date.split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };
export const leftText = (left) => (left > 0 ? `${left.toLocaleString('ko-KR')}일 남음` : left === 0 ? '오늘까지' : '보증이 끝남');

// 달력 앱이 여는 파일. 한 줄이 75바이트를 넘으면 접어 쓰는 것이 규칙이다(RFC 5545).
function fold(line) {
  const out = [];
  let now = '';
  let size = 0;
  for (const c of line) {
    const n = new TextEncoder().encode(c).length;
    if (size + n > (out.length ? 74 : 75)) { out.push(now); now = ''; size = 0; }
    now += c;
    size += n;
  }
  out.push(now);
  return out.join('\r\n ');
}
const safe = (s) => s.replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n');
export function calendar({ title, note, date, uid, now }) {
  const compact = (s) => s.replaceAll('-', '');
  return `${['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//repair-km//KO', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', `UID:${uid}@repair-km`,
    `DTSTAMP:${now.replace(/[-:]|\.\d+/g, '')}`, `DTSTART;VALUE=DATE:${compact(date)}`, `SUMMARY:${safe(title)}`, `DESCRIPTION:${safe(note)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${safe(title)}`, 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n')}\r\n`;
}

// 내 제품 한 칸. acts는 전화, 길찾기 같은 단추 HTML이다.
export function thingHtml({ id = '', title, end, left, where, acts = '' }, esc) {
  return `<li data-id="${esc(id)}"><div class="way-top"><h3>${esc(title)}</h3>${end ? `<span class="remain">${leftText(left)}</span>` : ''}</div>
<p>${end ? `무상 보증 ${dateText(end)}까지. ` : ''}${esc(where)}</p>
${acts ? `<div class="btns">${acts}</div>` : ''}</li>`;
}
