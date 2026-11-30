import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { validateChatRequest } from '../../src/lib/chat/validate';
import { createRateLimiter } from '../../src/lib/chat/rateLimit';
import { buildSystemPrompt, LEAD_MARKER } from '../../src/lib/chat/prompt';

vi.mock('../../src/lib/chat/gemini', () => ({ streamAnswer: vi.fn() }));
import { streamAnswer } from '../../src/lib/chat/gemini';
import { POST } from '../../src/pages/api/chat';

const user = (text: string) => ({ role: 'user', text });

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
  test("accepts long model turns (truncated) while still limiting the visitor", () => {
    const long = "a".repeat(1500);
    const r = validateChatRequest({ messages: [user("oi"), { role: "model", text: long }, user("e agora?")] });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.messages[1].text.length).toBe(1500);
    const huge = validateChatRequest({ messages: [user("oi"), { role: "model", text: "b".repeat(5000) }, user("ok")] });
    expect(huge.ok && huge.messages[1].text.length).toBe(2000);
  });
  test('accepts a single user message and trims it', () => {
    expect(validateChatRequest({ messages: [user('  Quanto custa?  ')] })).toEqual({ ok: true, messages: [{ role: 'user', text: 'Quanto custa?' }] });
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

describe('buildSystemPrompt', () => {
  test('embeds the knowledge and the guardrails', () => {
    const p = buildSystemPrompt('X-KNOWLEDGE');
    expect(p).toContain('X-KNOWLEDGE');
    expect(p).toContain(LEAD_MARKER);
    expect(LEAD_MARKER).toBe('[[WHATSAPP]]');
    expect(p.toLowerCase()).toContain('nunca invente');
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

  beforeEach(() => { process.env.GEMINI_API_KEY = 'test-key'; vi.mocked(streamAnswer).mockReset(); });
  afterEach(() => { delete process.env.GEMINI_API_KEY; });

  test('streams the model answer as text', async () => {
    vi.mocked(streamAnswer).mockImplementation(async function* () { yield 'Olá, '; yield 'tudo bem?'; });
    const res = await call({ messages: [user('oi')] }, '10.0.0.1');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/plain');
    expect(await res.text()).toBe('Olá, tudo bem?');
  });

  test('returns 503 indisponivel when Gemini fails', async () => {
    vi.mocked(streamAnswer).mockImplementation(async function* () { throw new Error('boom'); });
    const res = await call({ messages: [user('oi')] }, '10.0.0.2');
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'indisponivel' });
  });

  test('returns 503 when Gemini returns no text at all', async () => {
    vi.mocked(streamAnswer).mockImplementation(async function* () { /* nada */ });
    const res = await call({ messages: [user('oi')] }, '10.0.0.6');
    expect(res.status).toBe(503);
  });

  test('returns 503 when the API key is missing', async () => {
    delete process.env.GEMINI_API_KEY;
    const res = await call({ messages: [user('oi')] }, '10.0.0.3');
    expect(res.status).toBe(503);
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

  test('returns 429 after 20 requests from the same IP', async () => {
    vi.mocked(streamAnswer).mockImplementation(async function* () { yield 'ok'; });
    for (let i = 0; i < 20; i++) await call({ messages: [user('oi')] }, '10.0.0.9');
    const res = await call({ messages: [user('oi')] }, '10.0.0.9');
    expect(res.status).toBe(429);
  });
});
