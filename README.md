# 고장 나면 몇 km

AI가 추천한 로봇청소기를 사기 전에, **고장 나면 어디로 가야 하고 우리 동네에서 몇 km인지** 재 보는 사이트입니다.

AI 데이터 출처: [GenRank.com](https://www.genrank.com/ko-kr)

| 첫 화면 | 지역 | 브랜드 | AI 답 근거 |
| --- | --- | --- | --- |
| ![첫 화면](docs/phone-home.png) | ![강원 동해시](docs/phone-region.png) | ![로보락](docs/phone-brand.png) | ![AI 답 근거](docs/phone-answers.png) |

휴대폰(390×844) 화면입니다. 새 주 자료를 받을 때마다 자동으로 다시 찍습니다.

## 누가 언제 쓰나요

AI에게 로봇청소기를 추천받고 사기 직전인 사람, 그중에서도 큰 도시 밖에 사는 사람이 씁니다. AI는 제품 이름은 알려 주지만 고장 난 뒤에 어디로 가야 하는지는 잘 말해 주지 않습니다. 동네 이름을 넣으면 추천받은 브랜드마다 제일 가까운 수리센터까지 거리가 나옵니다.

## 새로 알게 된 것

- AI가 제일 많이 꼽은 로보락은 시·군·구 256곳 가운데 **80곳에서 수리센터까지 50km가 넘습니다.** 같은 방법으로 재면 LG는 3곳입니다. (`far` 화면)
- AI 답을 하나씩 확인해 고장 나면 어디에 맡기는지 알려 준 답이 몇 개인지 매주 셉니다. (`ai-answers` 화면)

위 숫자는 2026년 12월 27일 기준입니다. 사이트에 나오는 숫자는 빌드할 때마다 `data/`의 자료로 다시 계산합니다.

## 화면

| 주소 | 내용 |
| --- | --- |
| `/` | 동네 찾기, 브랜드별 거리, 지난주와 달라진 추천 |
| `/chungnam/hongseong-gun/` | 시·군·구 256곳. 읍·면·동을 바꾸면 거리와 하이마트 접수점이 바뀝니다 |
| `/brand/roborock/` | 고치는 방법, 근거와 확인한 날짜, 사기 전에 물어볼 말, 고치는 곳 목록 |
| `/ai-answers/` | AI 답마다 수리 이야기가 있었는지 확인한 결과 |
| `/far/` | 수리센터가 먼 시·군·구 |
| `/about/` | 거리 재는 방법과 부족한 점 |

## 자료는 어디서 오나요

| 화면에 나오는 것 | 어디서 오나 | 언제 바뀌나 |
| --- | --- | --- |
| 추천 브랜드와 모델, 나온 횟수, AI 답의 수리 이야기 | GenRank.com API | 새 주 자료가 나왔는지 하루 두 번 확인 |
| 제일 가까운 수리센터와 거리 | 읍·면·동 3,559곳과 수리센터 위치로 계산 | 동네를 고를 때마다 |
| 수리센터 주소 | 각 회사 안내를 보고 정리한 `data/places/` | 사람이 확인하고 고침 |

GenRank.com API에는 수리센터 위치가 없어서 두 자료를 합쳤습니다. GenRank.com 자료는 한 주에 한 번 바뀌므로 검색할 때마다 부르지 않고 받아서 저장해 둡니다.

수리센터를 지도 검색으로 그때그때 찾는 방법도 시험했습니다(카카오맵, 2026년 12월 27일). '로보락 서비스센터'를 찾으면 10곳이 나오는데, 공식 수리센터 16곳 중 8곳이 빠집니다. 접수만 받는 하이마트 세종점은 'A/S센터'로 나옵니다. 드리미는 1곳, 나르왈과 에브리봇은 0곳이었습니다. 접수만 하는 곳을 고치는 곳으로 알려 주면 헛걸음을 하게 되므로 회사 안내를 기준으로 삼았습니다.

## 쓰는 GenRank.com API

| 경로 | 언제 | 쓰는 값 |
| --- | --- | --- |
| `GET /runs?language=ko` | 하루 두 번 | 끝난 주가 새로 생겼는지 |
| `GET /questions/home-vacuums-best-robot-vacuum/results?language=ko&week=…` | 저장하지 않은 주만 | AI별 답변 글, 답에 나온 제품, 최근 4주 횟수 |

- 새 주가 없으면 한 번만 부르고 끝납니다. 받은 자료는 `data/genrank/weeks/`에 주마다 저장합니다.
- 분당 한도에 걸리면 알려 준 시간만큼 기다렸다 다시 묻고, 하루 한도나 오류면 지난 자료를 그대로 두고 화면에 알립니다.
- 답변 전문은 저장하지 않습니다. 횟수, 제품 이름, 수리 이야기가 나온 문장 한 토막만 남깁니다.
- API 키는 GitHub 저장소의 비밀 값 `GENRANK_API_KEY`에만 있습니다. 코드와 화면에 키가 있으면 시험이 실패해서 배포되지 않습니다.

## 거리를 재는 방법

읍·면·동 한가운데에서 수리센터까지의 직선거리입니다. 로보락, 샤오미, 에코백스는 주소에 있는 동의 한가운데를 센터 위치로 잡아서 1km쯤 다를 수 있습니다. 하이마트 접수점은 위치가 더 거칠어서 거리를 적지 않고 이름과 주소만 보여 줍니다.

수리센터와 접수점은 각 회사 안내를 보고 정리했습니다. 근거 주소와 확인한 날짜는 `data/brands.json`에 있고 화면에도 나옵니다. 공식 안내를 찾지 못한 것은 "전화로 확인", "못 찾음"으로 적었습니다.

## 직접 돌려 보기

Node.js 22 이상이 필요합니다.

```bash
npm ci
GENRANK_API_KEY=발급받은키 npm run fetch   # GenRank.com 자료 받기
npm run build                              # dist/에 사이트 만들기
npm test                                   # 계산, API 처리, 완성된 사이트 검사
npx serve dist                             # 브라우저로 보기
```

키가 없으면 `npm run preview`로 예시 자료를 넣은 화면을 `preview/`에 만들 수 있습니다.

배포는 `.github/workflows/site.yml`이 합니다. 저장소 Settings에서 Pages의 Source를 GitHub Actions로 바꾸고, Secrets에 `GENRANK_API_KEY`를 넣으면 됩니다.

## 폴더

```
data/       수리센터, 접수점, 읍·면·동 위치, 받은 GenRank.com 자료
scripts/    자료 받기, 사이트 만들기, 공유 그림 그리기, 화면 찍기
src/        스타일과 브라우저에서 도는 코드
test/       시험
```

## 쓴 도구와 AI가 한 일

- 만든 사람([ljh30581712-beep](https://github.com/ljh30581712-beep)): 주제를 고르고, 방향을 정하고, 결과를 확인합니다.
- Claude(Anthropic): 코드 작성, 화면 디자인, 수리센터 자료 조사와 정리.
- 라이브러리: [resvg-js](https://github.com/thx/resvg-js)(공유 그림), [subset-font](https://github.com/papandreou/subset-font)(글꼴 줄이기), [puppeteer-core](https://github.com/puppeteer/puppeteer)(화면 찍기).

## 자료와 이용 조건

- 코드: MIT
- AI 추천 자료: 출처: GenRank.com. [이용약관 3조](https://www.genrank.com/terms#data-license)를 따릅니다.
- 읍·면·동 위치와 지도 모양: [vuski/admdongkor](https://github.com/vuski/admdongkor) 2026년 10월 1일 판(CC BY 4.0)에서 계산했습니다. 원자료는 통계청 SGIS 행정구역 경계(공공누리 제1유형)입니다.
- 글꼴: Gothic A1, Overpass (SIL Open Font License, `assets/fonts/`)

이 사이트는 제조사, 판매처, GenRank.com과 관계없이 만들었습니다. 틀린 곳은 Issues에 알려 주세요.
