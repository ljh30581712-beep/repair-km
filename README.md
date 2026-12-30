# 고장 나면 몇 km

AI가 추천한 제품을 사기 전에, 고장 나면 어디로 가야 하고 우리 동네에서 몇 km인지 재 보는 사이트입니다. **휴대폰을 들고 돌면 벽 너머 고치는 곳 쪽에 초록 표지판이 뜹니다.**

[바로 써 보기](https://ljh30581712-beep.github.io/repair-km/) · [벽 너머 보기](https://ljh30581712-beep.github.io/repair-km/look/) · [시연 영상](https://www.youtube.com/watch?v=13buxGZ1gsc) · 출처: [GenRank.com](https://www.genrank.com/ko-kr)

![휴대폰을 북동쪽 삼성에서 서쪽 로보락으로 돌리는 화면](docs/look.gif)

## 실행 방법

Node.js 22 이상이 필요합니다. 키가 없으면 둘째 줄을 건너뛰어도 저장해 둔 자료로 됩니다.

```bash
npm ci
GENRANK_API_KEY=발급받은키 npm run fetch   # GenRank.com 자료 받기
npm run build                              # dist/에 사이트 371쪽 만들기
npx serve dist                             # 브라우저로 보기
npm test                                   # 시험 68가지
```

## 쓰는 GenRank.com API 경로

| 경로 | 언제 부르나 | 화면에 쓰는 곳 |
| --- | --- | --- |
| `GET /api/v2/runs` | 하루 두 번 | 새 주가 나왔는지 확인 |
| `GET /api/v2/questions/results?slugs=…` | 새 주가 나왔을 때 | 질문 45개의 AI 답: 추천 순서, 모델, 횟수 |
| `GET /api/v2/questions/{slug}/results?week=…` | 빠진 질문과 지난주 | 이번 주에 달라진 추천 |

받은 답은 `data/genrank/`에 저장해 쓰고 새 주가 나오면 다시 받습니다. 키는 GitHub 비밀 값 `GENRANK_API_KEY`에만 있습니다.

## 누가 무엇에 쓰나

AI에게 제품을 추천받고 사기 직전인 사람, 그중에서도 큰 도시 밖에 사는 사람이 씁니다. 첫 화면에서 제품과 동네를 고르면 추천받은 브랜드마다 제일 가까운 고치는 곳까지 거리가 나오고, 줄마다 전화, 길찾기, 가 보기 단추가 있습니다.

- **벽 너머 보기** [`/look/`](https://ljh30581712-beep.github.io/repair-km/look/): 나침반으로 휴대폰이 보는 쪽을 알아내서 고치는 곳 쪽에 표지판을 세웁니다. 가까운 곳은 크고 낮게, 먼 곳은 작고 멀리 보입니다. 카메라를 켜면 내 방 위에 뜨고, 그대로 사진으로 보낼 수 있습니다.
- **엄지로 가 보기** [`/way/`](https://ljh30581712-beep.github.io/repair-km/way/): 고치는 곳까지 1km를 1cm로 그린 길을 밀고 갑니다. 강릉에서 로보락은 157cm입니다.
- **AI 답에 km 달기** [`/paste/`](https://ljh30581712-beep.github.io/repair-km/paste/): 받은 추천 답을 붙여 넣으면 제품 이름마다 `서울 강동 157km` 표지판이 붙습니다.
- **내 제품** [`/mine/`](https://ljh30581712-beep.github.io/repair-km/mine/): 산 날을 적어 두면 보증이 며칠 남았는지 첫 화면 맨 위에 나오고, 끝나기 30일 전에 달력이 알려 줍니다. 새 주 답이 나왔을 때도 맨 위에 알립니다.

## 숫자 옆 GenRank.com 링크

| 화면에 적힌 링크 | 열리는 곳 |
| --- | --- |
| 표지판 줄마다 `GenRank.com: AI 답 24개 중 20개` | 그 제품 쪽. [로보락 S10 MaxV Ultra](https://www.genrank.com/ko-kr/e/%EB%A1%9C%EB%B3%B4%EB%9D%BD-s10-maxv-ultra) |
| 표지판 아래와 화면 오른쪽 위 `출처: GenRank.com` | AI에게 물은 질문. [로봇청소기](https://www.genrank.com/ko-kr/q/home-vacuums-best-robot-vacuum) |
| 달라진 추천 줄마다 `GenRank.com: 지난주 답 6개 중 0개, 이번 주 6개 중 4개` | 그 숫자가 나온 질문. [비데](https://www.genrank.com/ko-kr/q/home-bidets-best-general) |

## 휴대폰 화면

휴대폰 배치는 [src/phone.css](src/phone.css), 900px부터는 [src/wide.css](src/wide.css)에 따로 정했습니다.

- **맞춤선**: 제목, 고르는 칸, 표지판, 목록이 전부 왼쪽 16px 같은 선에서 시작합니다. 그림만 화면 끝에서 끝까지 씁니다.
- **표지판 한 줄**: 번호 44px, 이름은 남는 폭, 거리는 오른쪽 끝 맞춤. 그 아래 단추 셋이 폭을 똑같이 나눕니다.
- **크기**: 거리 37px, 브랜드 21px, 본문 16px, 출처 13px. 제일 궁금한 숫자가 제일 큽니다.
- **색과 글꼴**: 도로에서 가져왔습니다. 초록 `#0B6A4A` 거리, 파랑 `#1C4F9C` 추천 순서, 노랑 `#F2B705` 전화할 곳, 검정 `#2B302F` 길, 바탕 `#DFE5E3`. 숫자는 도로 표지판 글자를 본뜬 Overpass, 한글은 Gothic A1입니다.
- **넓은 화면**: 왼쪽 5, 오른쪽 6으로 나누고 표지판을 오른쪽에 세웁니다.

첫 화면을 열었을 때 각 부분의 아래 끝(px)입니다. 스크롤하지 않고 첫 거리까지 보입니다.

| 화면 | 제목 | 제품 | 동네 | 벽 너머 보기 | 첫 브랜드 거리 | 전화·길찾기 |
| --- | --- | --- | --- | --- | --- | --- |
| 360×640 | 138 | 293 | 388 | 470 | 636 | 752 |
| 390×844 | 138 | 293 | 388 | 470 | 636 | 733 |
| 430×932 | 138 | 293 | 388 | 470 | 636 | 733 |

폭 320, 360, 375, 390, 412, 430px에서 371쪽을 모두 열어 재니 옆으로 넘친 쪽 0개, 제일 낮은 단추 44px, 제일 작은 글자 13px, 제일 낮은 글자 대비 6.6 : 1이었습니다([표](docs/phone-check.md), `npm run check-phone`). 그라데이션 배경, 이모지, 카드 격자, 유리 상자는 쓰지 않았고 [시험](test/design.test.mjs)이 막습니다.

## 쪽마다 다른 제목, 설명, 공유 그림

371쪽이 저마다 다른 주소, 제목, 설명, 공유 그림을 가집니다. 하나라도 겹치면 시험이 실패해서 배포되지 않습니다. 전체는 [docs/pages.md](docs/pages.md)에 있습니다.

| 주소 | 제목 | 공유 그림 |
| --- | --- | --- |
| [/laptop/](https://ljh30581712-beep.github.io/repair-km/laptop/) | 노트북 고장 나면 몇 km? LG, 삼성, 애플 고치는 곳 거리 | og/laptop.png |
| [/brand/cuckoo/](https://ljh30581712-beep.github.io/repair-km/brand/cuckoo/) | 쿠쿠 고치는 곳 127곳, 우리 동네에서 몇 km? | og/brand-cuckoo.png |
| [/gangwon/gangneung-si/](https://ljh30581712-beep.github.io/repair-km/gangwon/gangneung-si/) | 강원 강릉시에서 고장 나면 몇 km? 혼다 1km 안, LG 2km, 보스 170km | og/gangwon-gangneung-si.png |

## 빈 결과, 느림, 오류

| 언제 | 화면에 나오는 말 | 미리 보기 |
| --- | --- | --- |
| 추천이 비었을 때 | 최근 4주 AI 답에서 ○○ 브랜드를 찾지 못했습니다. [원래 답 보기] | [?state=empty](https://ljh30581712-beep.github.io/repair-km/?state=empty) |
| 느릴 때 | 거리를 재는 중입니다. 4초가 넘으면 조금 늦어지고 있습니다. | [?state=slow](https://ljh30581712-beep.github.io/repair-km/?state=slow) |
| 목록을 못 받았을 때 | 고치는 곳 목록을 불러오지 못했습니다. [다시 재기] | [?state=error](https://ljh30581712-beep.github.io/repair-km/?state=error) |
| GenRank.com API 오류나 한도 | 오늘 06:20에 새 자료를 받지 못해 12월 27일 주 자료를 보여 줍니다. 몇 시간 뒤에 다시 받습니다. | [?state=old](https://ljh30581712-beep.github.io/repair-km/?state=old) |
| 없는 동네를 적었을 때 | '○○' 동네를 찾지 못했습니다. 읍·면·동 이름으로 적어 주세요. | |

## 새로 알게 된 것

2026년 12월 27일 주까지 4주 답을 세었습니다. 사이트의 숫자는 새 자료가 올 때마다 다시 계산합니다.

- 45가지 제품을 물은 AI 답 1,080개 가운데 A/S라는 말이 나온 답은 251개, 맡길 곳을 말한 답은 **3개**였습니다.
- 로봇청소기에서 AI는 로보락(24개 중 20개)과 삼성(17개)을 비슷하게 꼽았지만, 들고 가서 고치려고 50km 넘게 가야 하는 시·군·구는 로보락 **80곳**, 삼성 **4곳**입니다.
- 헤드폰은 보스 180곳과 애플 14곳, 노트북은 ASUS 75곳과 LG 3곳, 전기차는 테슬라 61곳과 기아 1곳입니다.

## 화면 그림

| 첫 화면 | 벽 너머 보기 | 엄지로 가 보기 | AI 답에 km 달기 |
| --- | --- | --- | --- |
| ![첫 화면](docs/phone-home.png) | ![벽 너머 보기](docs/phone-look.png) | ![엄지로 가 보기](docs/ride.gif) | ![AI 답에 km 달기](docs/phone-paste.png) |

| 내 제품 | 제품 | 지역 | 브랜드 |
| --- | --- | --- | --- |
| ![내 제품](docs/phone-mine.png) | ![노트북](docs/phone-product.png) | ![강원 동해시](docs/phone-region.png) | ![쿠쿠](docs/phone-brand.png) |

## 더 자세한 문서

- [docs/how.md](docs/how.md): 거리와 방향을 재는 방법, 고치는 곳을 모은 방법, 폴더 설명
- [docs/design.md](docs/design.md): 색, 글꼴, 배치를 정한 규칙
- [docs/phone-check.md](docs/phone-check.md): 휴대폰 크기 검사 결과

배포는 `.github/workflows/site.yml`이 합니다. 저장소 Settings에서 Pages의 Source를 GitHub Actions로 바꾸고 Secrets에 `GENRANK_API_KEY`를 넣으면 됩니다.

## 쓴 도구와 자료

- 만든 사람([ljh30581712-beep](https://github.com/ljh30581712-beep)): 주제와 방향을 정하고 결과를 확인합니다.
- Claude(Anthropic): 코드와 화면 만들기, 고치는 곳 조사와 정리, 시연 영상과 음악 제작.
- AI 추천 자료: 출처: GenRank.com. [이용약관 3조](https://www.genrank.com/terms#data-license)를 따릅니다.
- 고치는 곳: 각 회사 홈페이지에 공개된 상호, 주소, 전화번호를 2026년 12월 27~28일에 옮겼습니다. 위치 일부는 [OpenStreetMap](https://www.openstreetmap.org/copyright)에서 찾았습니다(© OpenStreetMap 기여자, ODbL).
- 동네 위치와 지도: [vuski/admdongkor](https://github.com/vuski/admdongkor) 2026년 10월 판(CC BY 4.0). 원자료는 통계청 SGIS(공공누리 제1유형)입니다.
- 길찾기는 카카오맵 주소, 나침반 보정은 세계 자기장 모델(WMM2025)의 값을 씁니다.
- 글꼴: Gothic A1, Overpass(SIL OFL). 라이브러리: resvg-js, subset-font, puppeteer-core. 코드: MIT.

이 사이트는 제조사, 판매처, GenRank.com과 관계없이 만들었습니다. 틀린 곳은 Issues에 알려 주세요.
