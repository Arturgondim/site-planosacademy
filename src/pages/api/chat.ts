import type { APIRoute } from 'astro';
import { validateChatRequest } from '../../lib/chat/validate';
import { createRateLimiter } from '../../lib/chat/rateLimit';
import { buildSystemPrompt } from '../../lib/chat/prompt';
import { streamAnswer } from '../../lib/chat/gemini';
import knowledge from '../../content/assistente.md?raw';

export const prerender = false;

const MAX_BODY = 32_000;
const limiter = createRateLimiter({ limit: 20, windowMs: 600_000 });
const SYSTEM = buildSystemPrompt(knowledge.replace(/<!--[\s\S]*?-->/g, '').trim());

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || clientAddress || 'anon';
  if (!limiter.hit(ip)) return json(429, { error: 'limite' });

  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > MAX_BODY) return json(413, { error: 'grande demais' });
  const raw = await request.text();
  if (raw.length > MAX_BODY) return json(413, { error: 'grande demais' });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json(400, { error: 'json inválido' }); }

  const v = validateChatRequest(body);
  if (!v.ok) return json(v.status, { error: v.error });
  if (!process.env.GEMINI_API_KEY) {
    console.error('[chat] GEMINI_API_KEY ausente no ambiente');
    return json(503, { error: 'indisponivel' });
  }

  const iterator = streamAnswer(v.messages, SYSTEM)[Symbol.asyncIterator]();
  let first: IteratorResult<string>;
  try {
    first = await iterator.next();
  } catch (err) {
    // Só no log do servidor; a mensagem de erro do Gemini não contém a chave.
    console.error('[chat] gemini falhou:', (err as Error)?.message?.slice(0, 300));
    return json(503, { error: 'indisponivel' });
  }
  // Sem nenhum texto (bloqueio de segurança, tokens esgotados): trata como indisponível.
  if (first.done) {
    console.error('[chat] gemini sem texto na resposta');
    return json(503, { error: 'indisponivel' });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        if (!first.done) controller.enqueue(encoder.encode(first.value));
        while (true) {
          const { value, done } = await iterator.next();
          if (done) break;
          controller.enqueue(encoder.encode(value));
        }
      } catch {
        controller.enqueue(encoder.encode('\n\n(Não consegui terminar a resposta. Fale com um consultor pelo WhatsApp.)'));
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
};
