import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { GET } from '../../src/pages/api/warm';

const call = () => (GET as any)({ request: new Request('http://x/api/warm') }) as Promise<Response>;

describe('/api/warm', () => {
  const fetchMock = vi.fn(async () => new Response(null, { status: 401 }));
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-18T12:00:00Z'));
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockClear();
    process.env.SUPABASE_URL = 'https://abc.supabase.co';
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    delete process.env.SUPABASE_URL;
  });

  test('wakes the function and opens the connections to the AI and the database, without keys', async () => {
    const res = await call();
    expect(res.status).toBe(204);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const urls = fetchMock.mock.calls.map((c: any[]) => c[0]);
    expect(urls).toEqual(['https://api.openai.com/v1/models', 'https://abc.supabase.co/rest/v1/']);
    for (const c of fetchMock.mock.calls as any[]) {
      expect(c[1].method).toBe('HEAD');
      expect(c[1].headers).toBeUndefined();
    }
  });

  test('opens the connections at most once a minute per server', async () => {
    vi.setSystemTime(new Date('2026-12-18T13:00:00Z'));
    await call();
    await call();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    vi.setSystemTime(new Date('2026-12-18T13:01:01Z'));
    await call();
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  test('a failed connection still answers 204', async () => {
    vi.setSystemTime(new Date('2026-12-18T14:00:00Z'));
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    expect((await call()).status).toBe(204);
  });
});
