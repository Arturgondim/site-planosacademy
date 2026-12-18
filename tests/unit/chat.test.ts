import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { validateChatRequest } from '../../src/lib/chat/validate';
import { createRateLimiter } from '../../src/lib/chat/rateLimit';

const mocks = vi.hoisted(() => ({
  runTurn: vi.fn(),
  saveTurn: vi.fn(async () => {}),
  saveFailure: vi.fn(async () => {}),
  waitUntil: vi.fn(),
}));
vi.mock('../../src/lib/agents/pipeline', () => ({ runTurn: mocks.runTurn }));
vi.mock('../../src/lib/agents/openai', () => ({ createOpenAiLlm: () => ({}) }));
vi.mock('../../src/lib/agents/store', () => ({ createSupabaseStore: () => ({ saveTurn: mocks.saveTurn, saveFailure: mocks.saveFailure }) }));
vi.mock('@vercel/functions', () => ({ waitUntil: mocks.waitUntil }));
import { POST } from '../../src/pages/api/chat';

const user = (text: string) => ({ role: 'user', text });
const UUID = '0b6f8a7e-3c1d-4e2f-9a8b-1c2d3e4f5a6b';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('validateChatRequest', () => {
  test('rejects a body without messages', () => {
    expect(validateChatRequest({})).toMatchObject({ ok: false, status: 400 });
  });
  test('rejects more than 20 messages', () => {
    const messages = Array.from({ length: 21 }, (_, i) => (i % 2 ? { role: 'model', text: 'ok' } : user('oi')));
    expect(validateChatRequest({ messages })).toMatchObject({ ok: false, status: 400 });
  });
  test('rejects a message over 1000 characters with 413', () => {
    expect(validateChatRequest({ messages: [user('a'.repeat(1001))] })).toMatchObject({ ok: false, status: 413 });
  });
  test('rejects when the last message is not from the user', () => {
    expect(validateChatRequest({ messages: [user('oi'), { role: 'model', text: 'olá' }] })).toMatchObject({ ok: false, status: 400 });
  });
  test('rejects unknown roles and empty text', () => {
    expect(validateChatRequest({ messages: [{ role: 'system', text: 'x' }] })).toMatchObject({ ok: false });
    expect(validateChatRequest({ messages: [user('   ')] })).toMatchObject({ ok: false });
  });
  test('accepts long model turns (truncated) while still limiting the visitor', () => {
    const long = 'a'.repeat(1500);
    const r = validateChatRequest({ messages: [user('oi'), { role: 'model', text: long }, user('e agora?')] });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.messages[1].text.length).toBe(1500);
    const huge = validateChatRequest({ messages: [user('oi'), { role: 'model', text: 'b'.repeat(5000) }, user('ok')] });
    expect(huge.ok && huge.messages[1].text.length).toBe(2000);
  });
  test('accepts a single user message and trims it', () => {
    expect(validateChatRequest({ messages: [user('  Quanto custa?  ')] })).toMatchObject({ ok: true, messages: [{ role: 'user', text: 'Quanto custa?' }] });
  });
  test('keeps a valid conversation id and generates one otherwise', () => {
    const ok = validateChatRequest({ messages: [user('oi')], conversationId: UUID });
    expect(ok.ok && ok.conversationId).toBe(UUID);
    for (const bad of ['abc', 42, undefined]) {
      const r = validateChatRequest({ messages: [user('oi')], conversationId: bad });
      expect(r.ok && r.conversationId).toMatch(UUID_RE);
      expect(r.ok && r.conversationId).not.toBe(UUID);
    }
  });
  test('keeps the page only when it is a short site path', () => {
    const page = (p: unknown) => { const r = validateChatRequest({ messages: [user('oi')], page: p }); return r.ok ? r.page : 'erro'; };
    expect(page('/jornada-do-lider')).toBe('/jornada-do-lider');
    expect(page('https://evil.com')).toBeNull();
    expect(page('/' + 'a'.repeat(200))).toBeNull();
    expect(page(undefined)).toBeNull();
  });
});

describe('createRateLimiter', () => {
  test('allows 20 hits per window, blocks the 21st, frees after the window', () => {
    let t = 0;
    const rl = createRateLimiter({ limit: 20, windowMs: 600_000, now: () => t });
    for (let i = 0; i < 20; i++) expect(rl.hit('1.2.3.4')).toBe(true);
    expect(rl.hit('1.2.3.4')).toBe(false);
    expect(rl.hit('5.6.7.8')).toBe(true);
    t = 600_001;
    expect(rl.hit('1.2.3.4')).toBe(true);
  });
});

describe('POST /api/chat', () => {
  const call = (body: unknown, ip = '9.9.9.9', raw?: string) =>
    POST({
      request: new Request('http://x/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
        body: raw ?? JSON.stringify(body),
      }),
      clientAddress: ip,
    } as never) as Promise<Response>;

  const turn = { text: 'Olá! [[WHATSAPP]]', intent: 'comercial', agent: 'comercial', chunkIds: [], verdict: 'aprovado', attempts: 1, usage: [], latencyMs: 10 };

  beforeEach(() => {
    process.env.OPENAI_API_KEY = 'k';
    process.env.SUPABASE_URL = 'u';
    process.env.SUPABASE_SECRET_KEY = 's';
    mocks.runTurn.mockReset();
    mocks.runTurn.mockResolvedValue(turn);
    mocks.saveTurn.mockReset();
    mocks.saveTurn.mockResolvedValue(undefined);
    mocks.waitUntil.mockReset();
  });
  afterEach(() => {
    delete process.env.OPENAI_API_KEY;
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SECRET_KEY;
  });

  test('returns the pipeline answer as plain text', async () => {
    const res = await call({ messages: [user('oi')] }, '10.0.0.1');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/plain');
    expect(await res.text()).toBe('Olá! [[WHATSAPP]]');
  });

  test('gives the pipeline a 25 s abort signal', async () => {
    const spy = vi.spyOn(AbortSignal, 'timeout');
    await call({ messages: [user('oi')] }, '10.0.0.11');
    expect(spy).toHaveBeenCalledWith(25_000);
    expect(mocks.runTurn.mock.calls[0][2]).toBeInstanceOf(AbortSignal);
    spy.mockRestore();
  });

  test('returns 503 indisponivel when the pipeline fails (including timeout)', async () => {
    mocks.runTurn.mockRejectedValue(new Error('boom'));
    const res = await call({ messages: [user('oi')] }, '10.0.0.2');
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'indisponivel' });
  });

  test('records the failed turn (question, reason and time) through waitUntil', async () => {
    mocks.saveFailure.mockReset();
    mocks.runTurn.mockRejectedValue(new Error('This operation was aborted'));
    await call({ messages: [user('Pergunta')], conversationId: UUID, page: '/' }, '10.0.0.14');
    expect(mocks.waitUntil).toHaveBeenCalledTimes(1);
    await mocks.waitUntil.mock.calls[0][0];
    expect(mocks.saveFailure).toHaveBeenCalledWith(expect.objectContaining({
      conversationId: UUID, channel: 'site', page: '/', userText: 'Pergunta', error: 'This operation was aborted',
    }));
    expect(mocks.saveFailure.mock.calls[0][0].latencyMs).toBeGreaterThanOrEqual(0);
  });

  test.each(['OPENAI_API_KEY', 'SUPABASE_URL', 'SUPABASE_SECRET_KEY'])('returns 503 when %s is missing', async (k) => {
    delete process.env[k];
    const res = await call({ messages: [user('oi')] }, '10.0.0.3');
    expect(res.status).toBe(503);
    expect(mocks.runTurn).not.toHaveBeenCalled();
  });

  test('logs the turn through waitUntil with the conversation id and page', async () => {
    await call({ messages: [user('Pergunta')], conversationId: UUID, page: '/' }, '10.0.0.12');
    expect(mocks.waitUntil).toHaveBeenCalledTimes(1);
    await mocks.waitUntil.mock.calls[0][0];
    expect(mocks.saveTurn).toHaveBeenCalledWith({ conversationId: UUID, channel: 'site', page: '/', userText: 'Pergunta', result: turn });
  });

  test('a failed log does not affect the answer', async () => {
    mocks.saveTurn.mockRejectedValue(new Error('db down'));
    const res = await call({ messages: [user('oi')] }, '10.0.0.13');
    expect(res.status).toBe(200);
    await expect(mocks.waitUntil.mock.calls[0][0]).resolves.toBeUndefined();
  });

  test('returns validation status for bad bodies and 413 for non-JSON/oversized', async () => {
    expect((await call({}, '10.0.0.4')).status).toBe(400);
    expect((await call(null, '10.0.0.4', 'not json')).status).toBe(400);
    expect((await call(null, '10.0.0.4', 'x'.repeat(33_000))).status).toBe(413);
  });

  test('rejects a declared oversized body with 413 before reading it', async () => {
    const req = new Request('http://x/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '10.0.0.5', 'content-length': '5000000' },
      body: JSON.stringify({ messages: [user('oi')] }),
    });
    const textSpy = vi.spyOn(req, 'text');
    const res = (await POST({ request: req, clientAddress: '10.0.0.5' } as never)) as Response;
    expect(res.status).toBe(413);
    expect(textSpy).not.toHaveBeenCalled();
  });

  test('rejects non-JSON content types with 415 (no simple cross-site POSTs)', async () => {
    const res = (await POST({
      request: new Request('http://x/api/chat', { method: 'POST', headers: { 'content-type': 'text/plain', 'x-forwarded-for': '10.0.0.20' }, body: JSON.stringify({ messages: [user('oi')] }) }),
      clientAddress: '10.0.0.20',
    } as never)) as Response;
    expect(res.status).toBe(415);
    expect(mocks.runTurn).not.toHaveBeenCalled();
  });

  test('rejects cross-site requests with 403', async () => {
    const res = (await POST({
      request: new Request('http://x/api/chat', { method: 'POST', headers: { 'content-type': 'application/json', 'sec-fetch-site': 'cross-site', 'x-forwarded-for': '10.0.0.21' }, body: JSON.stringify({ messages: [user('oi')] }) }),
      clientAddress: '10.0.0.21',
    } as never)) as Response;
    expect(res.status).toBe(403);
    expect(mocks.runTurn).not.toHaveBeenCalled();
  });

  test('returns 429 after 20 requests from the same IP', async () => {
    for (let i = 0; i < 20; i++) await call({ messages: [user('oi')] }, '10.0.0.9');
    const res = await call({ messages: [user('oi')] }, '10.0.0.9');
    expect(res.status).toBe(429);
  });
});
