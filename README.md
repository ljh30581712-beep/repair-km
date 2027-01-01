# 고장 나면 몇 km

**휴대폰에 대고 “고장 났어요!” 하고 외치면, 그 소리가 AI가 추천한 브랜드의 고치는 곳까지 날아갑니다.** 진짜 소리 빠르기인 1초에 340m로 퍼지고, 지나간 읍·면·동마다 불이 켜집니다. 강릉에서 로봇청소기를 외치면 드리미는 5초, 삼성은 7초, AI가 제일 많이 추천한 로보락은 **7분 41초** 뒤에 듣습니다. 들은 곳은 “네!” 하고 대답합니다.

AI에게 추천받은 제품을 사기 전에, 고장 나면 우리 동네에서 몇 km를 가야 하는지 보는 사이트입니다. 제품 45가지, 고치는 곳 3,845곳, 읍·면·동 3,559곳을 잽니다.

[바로 써 보기](https://ljh30581712-beep.github.io/repair-km/) · [외쳐 보기](https://ljh30581712-beep.github.io/repair-km/shout/) · [벽 너머 보기](https://ljh30581712-beep.github.io/repair-km/look/) · [시연 영상](https://www.youtube.com/watch?v=I3JYFtrKufY) · 출처: [GenRank.com](https://www.genrank.com/ko-kr)

| 외쳐 보기 | 벽 너머 보기 | 첫 화면 |
| --- | --- | --- |
| <img src="docs/shout.gif" width="260" alt="외친 소리가 강릉에서 서울 강동까지 퍼지는 화면"> | <img src="docs/look.gif" width="260" alt="휴대폰을 삼성 쪽에서 로보락 쪽으로 돌리는 화면"> | <img src="docs/phone-home.png" width="260" alt="첫 화면"> |

| 무엇 | 어느 화면 | 어느 코드 |
| --- | --- | --- |
| 외친 소리의 빠르기와 먼저 듣는 순서 | [/shout/](https://ljh30581712-beep.github.io/repair-km/shout/), 첫 화면의 소리 지도 | [shout.js](src/shout.js), [shout-map.js](src/shout-map.js), [shout-page.js](src/shout-page.js) |
| API 응답을 세어 브랜드와 순서를 정함 | 표지판의 파란 번호 | [week.mjs](scripts/lib/week.mjs), [model.mjs](scripts/lib/model.mjs) |
| 숫자 옆 GenRank.com 링크 | 표지판 줄마다 | [sign.js](src/sign.js)의 `proofHtml` |
| 휴대폰 배치와 색 | 모든 쪽의 첫 HTML `<style>` | [phone.css](src/phone.css), [tokens.css](src/tokens.css) |
| 쪽마다 다른 주소, 제목, 설명, 공유 그림 | 372쪽 | [build.mjs](scripts/build.mjs)의 `page()` |
| 빈 결과, 느림, 오류 | 첫 화면 뒤에 `?state=` | [app.js](src/app.js)의 `drawSign` |

## 실행

```bash
npm ci
GENRANK_API_KEY=발급받은키 npm run fetch   # 키가 없으면 건너뛰어도 저장된 자료로 됩니다
npm run build                              # dist/에 372쪽
npx serve dist
npm test                                   # 시험 77가지
```

## GenRank.com API 응답으로 정하는 것

| 경로 | 언제 부르나 | 이 응답에서 나오는 것 |
| --- | --- | --- |
| `GET /api/v2/runs` | 하루 두 번 | 새 주가 나왔는지, 화면 맨 위의 `12월 27일 주 자료` |
| `GET /api/v2/questions/results?slugs=…` | 새 주마다 | 질문 45개의 AI 답 1,080개. 표지판에 오르는 브랜드, 순서, 제품 이름, `답 24개 중 20개`, 맡길 곳을 말한 답 `3/1,080` |
| `GET /api/v2/questions/{slug}/results?week=…` | 지난주가 빠졌을 때 | 이번 주에 달라진 추천 `비데, 쿠쿠 0개 → 4개` |

어느 브랜드를, 어떤 순서로, 무슨 제품으로 보여 줄지는 전부 이 응답을 센 값입니다. GenRank.com에 없는 고치는 곳 주소만 각 회사 안내에서 옮겨 더했습니다. 키는 GitHub 비밀 값에만 있습니다.

## 휴대폰 화면

아래는 [tokens.css](src/tokens.css)와 [phone.css](src/phone.css)의 일부이고, 모든 쪽의 첫 HTML `<style>` 안에 그대로 들어 있습니다.

```css
:root { --ground: #dfe5e3; --ink: #16201d; --sign: #0b6a4a; --shield: #1c4f9c; --warn: #f2b705; --road: #2b302f; … }
h1 { font-size: 26px; line-height: 1.34; }
.lead { font-size: 16px; }
.far .num { font-size: 37px; }
.who b { font-size: 21px; }
.row { grid-template-columns: 44px minmax(0, 1fr) auto; column-gap: 11px; padding: 12px 0 11px; }
.shield { width: 44px; height: 32px; font-size: 18px; }
.acts { grid-column: 1 / -1; grid-template-columns: repeat(3, minmax(0, 1fr)); }
.acts a { min-height: 44px; }
.air { height: max(300px, min(50vh, 470px)); height: max(300px, min(50svh, 470px)); margin-inline: -16px; }
```

제일 궁금한 거리가 37px로 제일 크고, 글과 칸은 왼쪽 16px 한 선에 맞추고, 소리 지도(`.air`)만 화면 끝까지 넓힙니다. 색은 도로에서 가져와 하나에 뜻 하나씩 맡겼습니다. 초록은 고치는 곳과 거리, 파랑은 AI 추천 순서, 노랑은 소리와 전화, 검정은 길입니다. 숫자 글꼴은 도로 표지판 글자를 본뜬 Overpass입니다. 똑같은 카드를 늘어놓지 않았고, 그라데이션 배경, 이모지, 유리 상자, 번지는 그림자는 쓰면 [시험](test/design.test.mjs)이 막습니다.

390×844에서 각 부분이 놓인 자리(위에서 잰 px)입니다.

- 첫 화면: 제목 68–138, 제품 241–293, 동네 336–388, 외쳐 보기와 벽 너머 보기 404–472, 첫 브랜드 거리 579–637, 전화·길찾기·가 보기 690–734
- 외쳐 보기: 제목 68–138, 지도 213–635, 외치기 단추 647–705

폭 320부터 430px까지 여섯 크기로 372쪽을 모두 열어 재니 옆으로 넘친 쪽 0개, 제일 낮은 단추 44px, 제일 작은 글자 13px이었습니다([결과](docs/phone-check.md)).

## 숫자 옆 GenRank.com 링크

표지판 한 줄이 배포된 HTML에 이렇게 들어 있습니다. 숫자가 곧 링크이고, 그 숫자를 센 제품 페이지가 열립니다.

```html
<div class="who"><b>로보락</b><small>S10 MaxV Ultra</small></div> … <span class="num">157</span><span class="unit">km</span>
<a href="https://www.genrank.com/ko-kr/e/%EB%A1%9C%EB%B3%B4%EB%9D%BD-s10-maxv-ultra">GenRank.com 제품 페이지: 답 24개 중 20개</a>
```

표지판 아래에는 그 답을 낳은 질문 주소가 [genrank.com/ko-kr/q/home-vacuums-best-robot-vacuum](https://www.genrank.com/ko-kr/q/home-vacuums-best-robot-vacuum)처럼 그대로 적혀 있고, 달라진 추천도 줄마다 그 숫자가 나온 질문으로 이어집니다.

## 쪽마다 다른 주소, 제목, 설명, 공유 그림

제품 45쪽, 브랜드 62쪽, 시·군·구 256쪽, 기능 9쪽이 저마다 `index.html` 파일로 만들어집니다. [build.mjs](scripts/build.mjs)의 브랜드 화면입니다.

```js
page({ path: `brand/${b.id}`, title, desc, card: `brand-${b.id}`, … })
// → <title>, description, canonical, og:title, og:description, og:image, sitemap.xml
```

| 주소 | 제목 | 공유 그림 |
| --- | --- | --- |
| [/shout/](https://ljh30581712-beep.github.io/repair-km/shout/) | “고장 났어요!” 외치면 몇 초 뒤에 들릴까? 강릉에서 로보락은 7분 41초 | og/shout.png |
| [/laptop/](https://ljh30581712-beep.github.io/repair-km/laptop/) | 노트북 고장 나면 몇 km? LG, 삼성, 애플 고치는 곳 거리 | og/laptop.png |
| [/brand/cuckoo/](https://ljh30581712-beep.github.io/repair-km/brand/cuckoo/) | 쿠쿠 고치는 곳 127곳, 우리 동네에서 몇 km? | og/brand-cuckoo.png |
| [/gangwon/gangneung-si/](https://ljh30581712-beep.github.io/repair-km/gangwon/gangneung-si/) | 강원 강릉시에서 고장 나면 몇 km? 혼다 1km 안, LG 2km, 보스 170km | og/gangwon-gangneung-si.png |

제목이나 설명이 한 쪽이라도 겹치면 [시험](test/site.test.mjs)이 실패해 배포되지 않습니다. 전체는 [pages.md](docs/pages.md)에 있습니다.

## 누가, 언제 다시 쓰나

AI에게 제품을 추천받고 사기 직전인 사람, 그중에서도 큰 도시 밖에 사는 사람이 씁니다.

- 매주 새 답이 나오면 첫 화면 맨 위와 `이번 주에 달라진 추천`에 바로 나옵니다.
- [내 제품](https://ljh30581712-beep.github.io/repair-km/mine/)에 산 날을 적어 두면 보증이 며칠 남았는지 맨 위에 나오고, 끝나기 30일 전에 달력이 알려 줍니다.
- [AI 답에 km 달기](https://ljh30581712-beep.github.io/repair-km/paste/)에 받은 답을 붙여 넣으면 제품 이름마다 `서울 강동 157km`가 붙습니다.
- [엄지로 가 보기](https://ljh30581712-beep.github.io/repair-km/way/)는 1km를 1cm로 그린 길입니다. 강릉에서 로보락은 157cm를 밀어야 합니다.

## 새로 알게 된 것

2026년 12월 27일 주까지 4주 답을 센 값이고, 새 자료가 오면 사이트에서 다시 셉니다.

- 제품 45가지를 물은 AI 답 1,080개 가운데 A/S라는 말이 나온 답은 251개, 맡길 곳을 말한 답은 **3개**입니다.
- AI는 로보락(24개 중 20개)과 삼성(17개)을 비슷하게 꼽지만, 로봇청소기를 들고 50km 넘게 가야 하는 시·군·구는 로보락 **80곳**, 삼성 **4곳**입니다.

## 빈 결과, 느림, 오류

주소 뒤에 붙여 미리 볼 수 있습니다: [?state=empty](https://ljh30581712-beep.github.io/repair-km/?state=empty)는 원래 답으로 이어 주고, [?state=slow](https://ljh30581712-beep.github.io/repair-km/?state=slow)는 4초 뒤에 늦어진다고 알리고, [?state=error](https://ljh30581712-beep.github.io/repair-km/?state=error)는 `다시 재기` 단추를, [?state=old](https://ljh30581712-beep.github.io/repair-km/?state=old)는 지난 자료의 날짜를 보여 줍니다. 마이크를 쓸 수 없으면 휴대폰이 대신 외칩니다.

## 쓴 도구와 자료

- 만든 사람([ljh30581712-beep](https://github.com/ljh30581712-beep)): 주제와 방향을 정하고 결과를 확인합니다. Claude(Anthropic): 코드와 화면, 고치는 곳 조사, 시연 영상과 음악.
- AI 추천 자료: 출처: GenRank.com. [이용약관 3조](https://www.genrank.com/terms#data-license)를 따릅니다.
- 고치는 곳: 각 회사 홈페이지에 공개된 상호, 주소, 전화번호를 2026년 12월 27~28일에 옮겼습니다. 위치 일부는 [OpenStreetMap](https://www.openstreetmap.org/copyright)에서 찾았습니다(© OpenStreetMap 기여자, ODbL).
- 동네 위치와 지도: [vuski/admdongkor](https://github.com/vuski/admdongkor) 2026년 10월 판(CC BY 4.0), 원자료는 통계청 SGIS(공공누리 제1유형). 길찾기는 카카오맵 주소, 나침반 보정은 WMM2025를 씁니다.
- 글꼴 Gothic A1, Overpass(SIL OFL). 라이브러리 resvg-js, subset-font, puppeteer-core. 코드 MIT.
- 더 자세히: [재는 방법](docs/how.md), [화면 규칙](docs/design.md). 배포는 [site.yml](.github/workflows/site.yml)이 합니다.

이 사이트는 제조사, 판매처, GenRank.com과 관계없이 만들었습니다. 틀린 곳은 Issues에 알려 주세요.
