# 고장 나면 몇 km

**휴대폰에 대고 “고장 났어요!” 하고 외치면, 그 소리가 AI가 추천한 브랜드의 고치는 곳까지 날아갑니다.** 진짜 소리 빠르기인 1초에 340m로 퍼지고, 지나간 읍·면·동마다 불이 켜지고, 들은 곳은 “네!” 하고 대답합니다. 강릉에서 로봇청소기를 외치면 드리미는 5초, AI가 제일 많이 추천한 로보락은 **7분 41초** 뒤에 듣습니다.

AI에게 추천받은 제품을 사기 전에, 고장 나면 우리 동네에서 몇 km를 가야 하는지 재는 사이트입니다. 추천 순위를 다시 늘어놓지 않고 거리를 소리와 길로 바꿨습니다. 제품 45가지, 고치는 곳 3,845곳, 읍·면·동 3,559곳을 잽니다.

[바로 외쳐 보기](https://ljh30581712-beep.github.io/repair-km/) · [벽 너머 보기](https://ljh30581712-beep.github.io/repair-km/look/) · [엄지로 가 보기](https://ljh30581712-beep.github.io/repair-km/way/) · [시연 영상](https://www.youtube.com/watch?v=nZ5DS9n3dq4) · 출처: [GenRank.com](https://www.genrank.com/ko-kr)

## 휴대폰 화면

| 첫 화면을 열자마자 | 벽 너머 보기 |
| --- | --- |
| <img src="docs/shout.gif" width="260" alt="첫 화면. 소리가 저절로 한 번 강릉에서 서울 강동까지 퍼진 뒤, 노란 외치기 단추를 누르고 외치자 진짜 빠르기로 퍼진다"> | <img src="docs/look.gif" width="260" alt="휴대폰을 돌리면 그쪽에 있는 고치는 곳의 표지판이 길 위에 뜬다"> |
| **고르지 않고 바로 씁니다.** 소리가 저절로 한 번 날아가고, 노란 `#F2B705` [외치기]는 폭의 60%, 높이 58px. 지도는 화면 끝에서 끝까지, 시계 숫자 34px | **방향을 봅니다.** 가까운 표지판일수록 크고, 먼 곳은 길 끝에 작게 |
| **바로 아래 표지판** | **다음에 다시 열면** |
| <img src="docs/phone-sign.png" width="260" alt="초록 표지판. 로보락 서울 강동 157km, 전화, 길찾기, 가 보기, 샀어요 단추. 샀어요를 눌러 보증 365일 남음과 달력에 알림 넣기가 펴졌다"> | <img src="docs/phone-mine.png" width="260" alt="다시 연 첫 화면. 맨 위에 내 제품 로보락 로봇청소기의 남은 보증과 전화, 길찾기, 달력에 넣기가 있고 그 아래에 이번 주 바뀐 추천이 있다"> |
| **거리가 제일 큽니다.** 초록 `#0B6A4A` 판에 거리 37px, 브랜드 21px. 할 일 단추 넷은 판 폭을 똑같이 나누고 높이 44px | **산 제품이 맨 위에 옵니다.** 남은 보증 15px 굵게, 그 아래 이번 주 바뀐 추천 한 줄 44px |

| 휴대폰에서 정한 것 | 값 | 재 본 결과 |
| --- | --- | --- |
| 첫 화면에 보이는 것 | 소식, 제목, 지도, 외치기, 제품과 동네 칸이 밀지 않고 다 보임 | 390×844에서 소식 68–112, 제목 126–196, 지도 245–532, 외치기 542–600, 제품·동네 616–699px |
| 글자 | 숫자는 도로 표지판 글자를 본뜬 Overpass, 한글은 Gothic A1. 제목 26, 본문 16, 출처 13px | 제일 작은 글자 13px |
| 색 | 초록은 고치는 곳과 거리, 파랑 `#1C4F9C`은 AI 추천 순서, 노랑은 소리와 전화, 검정 `#2B302F`은 길. 그라데이션 배경, 이모지, 번지는 그림자는 [시험](test/design.test.mjs)이 막음 | 글자 대비 제일 낮은 곳 6.6 : 1 |
| 여백과 누르는 곳 | 글과 칸은 왼쪽 16px 한 선. 단추 사이 6px 이상 | 제일 낮은 단추 44px |
| 넘침 | 폭 320, 360, 375, 390, 412, 430px에서 372쪽을 전부 열어 봄 | 옆으로 넘친 쪽 0개([폭마다 잰 표](docs/phone-check.md)) |

작은 화면과 넓은 화면의 배치는 파일이 따로입니다. [phone.css](src/phone.css)는 모든 쪽의 첫 HTML `<style media="(max-width: 899.98px)">`에 그대로 들어 있고, 900px부터는 [wide.css](src/wide.css)가 두 칸으로 놓습니다([넓은 화면](docs/wide-home.png)).

```css
/* src/phone.css: 폭 899px까지 한 칸 */
.stage { grid-template-columns: minmax(0, 1fr); padding-bottom: 44px; }
.horn .air { height: max(232px, min(34vh, 330px)); height: max(232px, min(34svh, 330px)); }
.row { grid-template-columns: 44px minmax(0, 1fr) auto; column-gap: 11px; padding: 12px 0 11px; }
.far .num { font-size: 37px; }
.acts { grid-column: 1 / -1; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.acts a, .acts button { min-height: 44px; }
/* src/wide.css: 폭 900px부터 두 칸 */
.stage { grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); column-gap: 56px; padding-top: 18px; padding-bottom: 64px; align-items: start; }
.far .num { font-size: 44px; }
```

## 숫자 옆 GenRank.com 링크

| 화면의 글이 곧 링크 | 누르면 열리는 쪽 |
| --- | --- |
| 표지판 줄마다 `GenRank.com 로보락: 답 24개 중 20개` | 그 제품: [genrank.com/ko-kr/e/로보락-s10-maxv-ultra](https://www.genrank.com/ko-kr/e/%EB%A1%9C%EB%B3%B4%EB%9D%BD-s10-maxv-ultra) |
| 표지판 아래 `"물걸레까지 되는 올인원 로봇청소기 추천해 줘"라고 물은 AI 답 24개` | 그 질문: [genrank.com/ko-kr/q/home-vacuums-best-robot-vacuum](https://www.genrank.com/ko-kr/q/home-vacuums-best-robot-vacuum) |
| 이번 주 바뀜 `GenRank.com 비데 질문: 지난주 답 6개 중 0개, 이번 주 6개 중 4개` | 그 질문: [genrank.com/ko-kr/q/home-bidets-best-general](https://www.genrank.com/ko-kr/q/home-bidets-best-general) |

링크는 [sign.js](src/sign.js)의 `proofHtml`이 만들고, 숫자에 링크가 하나라도 빠지면 [시험](test/site.test.mjs)이 실패해 배포되지 않습니다. 화면 맨 위에는 `12월 27일 주 자료`처럼 측정한 주가 있습니다.

## 쪽마다 따로 열리는 주소

제품 45쪽, 브랜드 62쪽, 시·군·구 256쪽, 기능 9쪽이 저마다 HTML 파일 하나입니다. 제목, 설명, 공유 그림도 쪽마다 다르고([build.mjs](scripts/build.mjs)의 `page()`), 372개 주소가 모두 [sitemap.xml](https://ljh30581712-beep.github.io/repair-km/sitemap.xml)에 있습니다.

| 주소 | 제목 | 설명 | 공유 그림 |
| --- | --- | --- | --- |
| 제품 [/repair-km/laptop/](https://ljh30581712-beep.github.io/repair-km/laptop/) | 노트북 고장 나면 몇 km? LG, 삼성, 애플 고치는 곳 거리 | AI가 많이 추천한 노트북 브랜드를 고치러 가는 거리입니다. 강원 강릉시 옥천동이라면 LG 강릉 2km, … ASUS 충주 122km. | [og/laptop.png](https://ljh30581712-beep.github.io/repair-km/og/laptop.png) |
| 브랜드 [/repair-km/brand/roborock/](https://ljh30581712-beep.github.io/repair-km/brand/roborock/) | 로보락 고치는 곳 16곳, 우리 동네에서 몇 km? | 전국 16곳, 50km 넘게 가야 하는 시·군·구는 80곳입니다. | [og/brand-roborock.png](https://ljh30581712-beep.github.io/repair-km/og/brand-roborock.png) |
| 동네 [/repair-km/chungnam/hongseong-gun/](https://ljh30581712-beep.github.io/repair-km/chungnam/hongseong-gun/) | 충남 홍성군에서 고장 나면 몇 km? 브라더 1km 안, 쿠첸 27km, 보스 111km | 충남 홍성군 홍성읍에서 잰 직선거리입니다. 가까운 곳은 브라더 홍성 1km 안, … | [og/chungnam-hongseong-gun.png](https://ljh30581712-beep.github.io/repair-km/og/chungnam-hongseong-gun.png) |
| 기능 [/repair-km/shout/](https://ljh30581712-beep.github.io/repair-km/shout/) | “고장 났어요!” 외치면 몇 초 뒤에 들릴까? 강릉에서 로보락은 7분 41초 | 휴대폰에 대고 외치면 소리가 1초에 340m씩 퍼지고, 지나간 동네마다 불이 켜집니다. … | [og/shout.png](https://ljh30581712-beep.github.io/repair-km/og/shout.png) |

372쪽의 제목과 설명은 [pages.md](docs/pages.md)에 다 있습니다.

## GenRank.com API 응답으로 정하는 것

| 경로 | 언제 부르나 | 이 응답에서 나오는 것 |
| --- | --- | --- |
| `GET /api/v2/runs` | 하루 두 번 | 새 주가 나왔는지, 맨 위의 `12월 27일 주 자료` |
| `GET /api/v2/questions/results?slugs=…` | 새 주마다 | 질문 45개의 AI 답 1,080개. 표지판에 오르는 브랜드, 순서, 제품 이름, `답 24개 중 20개`, 맡길 곳을 말한 답 `3/1,080` |
| `GET /api/v2/questions/{slug}/results?week=…` | 지난주가 빠졌을 때 | 이번 주 바뀜 `비데 쿠쿠, AI 답 0개 → 4개` |

어느 브랜드를, 어떤 순서로, 무슨 제품으로 보여 줄지는 전부 이 응답을 센 값입니다([week.mjs](scripts/lib/week.mjs), [model.mjs](scripts/lib/model.mjs)). GenRank.com에 없는 고치는 곳 주소만 각 회사 안내에서 옮겨 더했습니다. 키는 GitHub 비밀 값에만 있습니다.

## 실행

```bash
npm ci
GENRANK_API_KEY=발급받은키 npm run fetch   # 키가 없으면 건너뛰어도 저장된 자료로 됩니다
npm run build                              # dist/에 372쪽
npx serve dist
npm test                                   # 시험 78가지
```

## 누가, 언제 다시 여나

AI에게 제품을 추천받고 사기 직전인 사람, 그중에서도 큰 도시 밖에 사는 사람이 씁니다. 다시 열 까닭은 모두 첫 화면 안에 있습니다.

- **이번 주 바뀜**: 매주 새 답이 나오면 맨 위 한 줄이 바뀝니다. 지난번에 본 뒤로 나온 주면 노랗게 `새로 나옴`이 됩니다.
- **샀어요**: 표지판 줄에서 누르면 그 자리에서 적히고, 보증이 끝나기 30일 전에 달력이 알려 줍니다. 다음에 열면 남은 날과 전화, 길찾기가 맨 위에 있습니다([mine-page.js](src/mine-page.js)).
- **지난번 제품과 동네**: 다시 열면 고르지 않아도 그 제품과 동네로 소리가 날아갑니다.
- [AI 답에 km 달기](https://ljh30581712-beep.github.io/repair-km/paste/)에 받은 답을 붙여 넣으면 제품 이름마다 `서울 강동 157km`가 붙습니다.

## 새로 알게 된 것

2026년 12월 27일 주까지 4주 답을 센 값이고, 새 자료가 오면 사이트에서 다시 셉니다.

- 제품 45가지를 물은 AI 답 1,080개 가운데 A/S라는 말이 나온 답은 251개, 맡길 곳을 말한 답은 **3개**입니다.
- AI는 로보락(24개 중 20개)과 삼성(17개)을 비슷하게 꼽지만, 로봇청소기를 들고 50km 넘게 가야 하는 시·군·구는 로보락 **80곳**, 삼성 **4곳**입니다.

## 빈 결과, 느림, 오류

주소 뒤에 붙여 미리 볼 수 있습니다: [?state=empty](https://ljh30581712-beep.github.io/repair-km/?state=empty)는 원래 답으로 이어 주고, [?state=slow](https://ljh30581712-beep.github.io/repair-km/?state=slow)는 4초 뒤에 늦어진다고 알리고, [?state=error](https://ljh30581712-beep.github.io/repair-km/?state=error)는 `다시 재기` 단추를, [?state=old](https://ljh30581712-beep.github.io/repair-km/?state=old)는 지난 자료의 날짜를 보여 줍니다([app.js](src/app.js)의 `drawSign`). 지도 자료를 못 받으면 강릉에서 잰 그림과 `다시 불러오기`가 나오고, 마이크를 쓸 수 없으면 휴대폰이 대신 외칩니다([shout-page.js](src/shout-page.js)).

## 쓴 도구와 자료

- 만든 사람([ljh30581712-beep](https://github.com/ljh30581712-beep)): 주제와 방향을 정하고 결과를 확인합니다. Claude(Anthropic): 코드와 화면, 고치는 곳 조사, 시연 영상과 음악.
- AI 추천 자료: 출처: GenRank.com. [이용약관 3조](https://www.genrank.com/terms#data-license)를 따릅니다.
- 고치는 곳: 각 회사 홈페이지에 공개된 상호, 주소, 전화번호를 2026년 12월 27~28일에 옮겼습니다. 위치 일부는 [OpenStreetMap](https://www.openstreetmap.org/copyright)에서 찾았습니다(© OpenStreetMap 기여자, ODbL).
- 동네 위치와 지도: [vuski/admdongkor](https://github.com/vuski/admdongkor) 2026년 10월 판(CC BY 4.0), 원자료는 통계청 SGIS(공공누리 제1유형). 길찾기는 카카오맵 주소, 나침반 보정은 WMM2025를 씁니다.
- 글꼴 Gothic A1, Overpass(SIL OFL). 라이브러리 resvg-js, subset-font, puppeteer-core. 코드 MIT.
- 더 자세히: [재는 방법](docs/how.md), [화면 규칙](docs/design.md). 배포는 [site.yml](.github/workflows/site.yml)이 합니다.

이 사이트는 제조사, 판매처, GenRank.com과 관계없이 만들었습니다. 틀린 곳은 Issues에 알려 주세요.
