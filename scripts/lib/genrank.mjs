// GenRank.com API v2 클라이언트. 키는 환경 변수로만 받고, 로그에 찍지 않는다.
export const BASE = 'https://www.genrank.com/api/v2';

export class GenRankError extends Error {
  constructor(status, code, message, retryAfter = 0) {
    super(message);
    this.name = 'GenRankError';
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export function createClient({ key, fetchImpl = fetch, sleep = pause, log = () => {} }) {
  if (!key) throw new GenRankError(0, 'NO_KEY', 'GENRANK_API_KEY가 비어 있습니다.');

  async function get(path, params = {}, etag) {
    const url = new URL(BASE + path);
    for (const [k, v] of Object.entries({ language: 'ko', ...params })) {
      if (v !== undefined) url.searchParams.set(k, v);
    }
    for (let attempt = 1; ; attempt += 1) {
      let res;
      try {
        res = await fetchImpl(url, {
          headers: {
            Authorization: `Bearer ${key}`,
            Accept: 'application/json',
            ...(etag ? { 'If-None-Match': etag } : {}),
          },
          signal: AbortSignal.timeout(25_000),
        });
      } catch {
        if (attempt < 3) { await sleep(3000 * attempt); continue; }
        throw new GenRankError(0, 'NETWORK', '서버에 연결하지 못했습니다.');
      }

      if (res.status === 304) return { notModified: true, etag };
      if (res.ok) {
        log(`${path} 200, 오늘 남은 횟수 ${res.headers.get('x-quota-remaining') ?? '모름'}`);
        return {
          body: await res.json(),
          etag: res.headers.get('etag') ?? undefined,
          staleAt: res.headers.get('x-genrank-stale') ?? undefined,
        };
      }

      const err = await res.json().catch(() => ({}));
      const wait = Number(err.retry_after_seconds ?? res.headers.get('retry-after') ?? 0) || 0;
      // 분당 한도는 기다렸다 다시 묻고, 하루·한 달 한도는 다음 실행으로 넘긴다.
      const canWait = (res.status === 429 && err.code === 'RATE_LIMITED' && wait <= 70)
        || res.status === 503 || res.status === 500;
      if (canWait && attempt < 3) {
        await sleep((wait > 0 ? wait + 1 : 5 * attempt) * 1000);
        continue;
      }
      throw new GenRankError(res.status, err.code ?? 'HTTP_ERROR', err.error ?? `HTTP ${res.status}`, wait);
    }
  }

  return { get };
}
