import { beforeEach, describe, expect, test, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ saveLead: vi.fn(async () => {}) }));
vi.mock('../../src/lib/agents/store', () => ({ createSupabaseStore: () => ({ saveLead: mocks.saveLead }) }));
import { POST } from '../../src/pages/api/lead';
import { LEAD_CONSENT_TEXT } from '../../src/lib/agents/prompts';

const UUID = '0b6f8a7e-3c1d-4e2f-9a8b-1c2d3e4f5a6b';
let n = 0;
const call = (body: unknown, ip = `20.0.0.${++n}`, raw?: string) =>
  POST({
    request: new Request('http://x/api/lead', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
      body: raw ?? JSON.stringify(body),
    }),
    clientAddress: ip,
  } as never) as Promise<Response>;

const lead = { conversationId: UUID, nome: ' José ', empresa: 'ACME', lideres: '12', consent: true };

beforeEach(() => {
  process.env.SUPABASE_URL = 'u';
  process.env.SUPABASE_SECRET_KEY = 's';
  mocks.saveLead.mockReset();
  mocks.saveLead.mockResolvedValue(undefined);
});

describe('POST /api/lead', () => {
  test('saves a consented lead with the consent text and returns 204', async () => {
    const res = await call(lead);
    expect(res.status).toBe(204);
    expect(mocks.saveLead).toHaveBeenCalledWith({ conversationId: UUID, nome: 'José', empresa: 'ACME', lideres: '12', consentText: LEAD_CONSENT_TEXT });
  });

  test('an invalid conversation id is stored as null', async () => {
    await call({ ...lead, conversationId: 'x' });
    expect(mocks.saveLead.mock.calls[0][0].conversationId).toBeNull();
  });

  test('rejects without explicit consent and saves nothing', async () => {
    for (const consent of [undefined, false, 'true']) expect((await call({ ...lead, consent })).status).toBe(400);
    expect(mocks.saveLead).not.toHaveBeenCalled();
  });

  test('rejects when every field is empty', async () => {
    expect((await call({ consent: true, nome: ' ', empresa: '', lideres: '' })).status).toBe(400);
    expect(mocks.saveLead).not.toHaveBeenCalled();
  });

  test('rejects oversized fields and bodies with 413', async () => {
    expect((await call({ ...lead, nome: 'a'.repeat(81) })).status).toBe(413);
    expect((await call({ ...lead, empresa: 'a'.repeat(81) })).status).toBe(413);
    expect((await call({ ...lead, lideres: '1'.repeat(11) })).status).toBe(413);
    expect((await call(null, undefined, 'x'.repeat(4001))).status).toBe(413);
    expect(mocks.saveLead).not.toHaveBeenCalled();
  });

  test('rejects non-JSON content types with 415 and cross-site requests with 403', async () => {
    const req = (headers: Record<string, string>) => POST({
      request: new Request('http://x/api/lead', { method: 'POST', headers: { 'x-forwarded-for': `40.0.0.${++n}`, ...headers }, body: JSON.stringify(lead) }),
      clientAddress: '40.0.0.1',
    } as never) as Promise<Response>;
    expect((await req({ 'content-type': 'text/plain' })).status).toBe(415);
    expect((await req({ 'content-type': 'application/json', 'sec-fetch-site': 'cross-site' })).status).toBe(403);
    expect(mocks.saveLead).not.toHaveBeenCalled();
  });

  test('rejects non-JSON with 400', async () => {
    expect((await call(null, undefined, 'not json')).status).toBe(400);
  });

  test('allows 5 leads per IP in 10 minutes', async () => {
    for (let i = 0; i < 5; i++) expect((await call(lead, '30.0.0.1')).status).toBe(204);
    expect((await call(lead, '30.0.0.1')).status).toBe(429);
  });

  test('returns 503 when saving fails or the database is not configured', async () => {
    mocks.saveLead.mockRejectedValue(new Error('down'));
    expect((await call(lead)).status).toBe(503);
    delete process.env.SUPABASE_SECRET_KEY;
    expect((await call(lead)).status).toBe(503);
  });
});
