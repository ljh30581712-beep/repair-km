import { createClient } from '../scripts/lib/genrank.mjs';
const api = createClient({ key: process.env.GENRANK_API_KEY });
const out = [];
for (let offset = 0; offset < 1600; offset += 200) {
  const { body } = await api.get('/categories/products/questions', { limit: 200, offset });
  out.push(...body.questions.filter((q) => q.status === 'active' && !q.region_id));
  if (body.questions.length < 200) break;
}
console.log('제품 질문', out.length);
const words = ['냉장고', '전자레인지', '오븐', '청소기', '인덕션', '전기레인지', '주전자', '포트', '커피머신', '커피 머신', '에스프레소', '공기청정기', '밥솥', '세탁', '건조기', '컴퓨터', 'PC', '데스크', '마우스', '키보드', '헤드셋', '헤드폰', '노트북', '스마트폰', '휴대폰', '핸드폰', '아이패드', '태블릿', '이어폰', '이어버드', 'TV', '티비', '텔레비전', '모니터', '에어컨', '온풍기', '히터', '난로', '난방', '선풍기', '서큘레이터', '가습기', '제습기', '정수기', '안마', '마사지', '도어락', '도어록', '다리미', '스타일러', '의류관리', '식기세척', '오토바이', '스쿠터', '바이크', '자동차', 'SUV', '세단', '전기차', '하이브리드', '경차', '차 ', '차량', '킥보드', '전기자전거', '프린터', '카메라', '스마트워치', '프로젝터', '드라이', '고데기', '면도기', '에어프라이', '믹서', '음식물처리', '비데', '게임기', '콘솔', '스피커', '공유기', '블랙박스', '전기장판', '온수매트', '전기매트', '토스터', '식품건조', '빔'];
for (const q of out) if (words.some((w) => q.text.includes(w))) console.log(`${q.slug} | ${q.intent ?? '-'} | ${q.weeks_measured}주 | ${q.text}`);
