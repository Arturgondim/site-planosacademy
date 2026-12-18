import type { APIRoute } from 'astro';
import { waitUntil } from '@vercel/functions';
import { validateChatRequest } from '../../lib/chat/validate';
import { createRateLimiter } from '../../lib/chat/rateLimit';
import { clientIp, json, readJsonBody } from '../../lib/chat/http';
import { runTurn } from '../../lib/agents/pipeline';
import { createOpenAiLlm } from '../../lib/agents/openai';
import { createSupabaseStore } from '../../lib/agents/store';

export const prerender = false;

const MAX_BODY = 32_000;
// Acima disso o visitante recebe a alternativa do WhatsApp. 25 s: uma resposta lenta e certa vale mais que um erro.
const TURN_TIMEOUT_MS = 25_000;
const limiter = createRateLimiter({ limit: 20, windowMs: 600_000 });

// Adaptador do site para o núcleo de agentes (src/lib/agents).
export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (!limiter.hit(clientIp(request, clientAddress))) return json(429, { error: 'limite' });

  const read = await readJsonBody(request, MAX_BODY);
  if (!read.ok) return read.res;
  const v = validateChatRequest(read.body);
  if (!v.ok) return json(v.status, { error: v.error });

  if (!process.env.OPENAI_API_KEY || !process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) {
    console.error('[chat] variáveis de ambiente ausentes (OPENAI_API_KEY / SUPABASE_URL / SUPABASE_SECRET_KEY)');
    return json(503, { error: 'indisponivel' });
  }

  const store = createSupabaseStore();
  const userText = v.messages[v.messages.length - 1].text;
  const started = Date.now();
  let result;
  try {
    result = await runTurn({ llm: createOpenAiLlm(), store }, v.messages, AbortSignal.timeout(TURN_TIMEOUT_MS));
  } catch (err) {
    // Mensagens de erro da OpenAI e do Supabase não contêm as chaves. A falha fica gravada para análise.
    const error = (err as Error)?.message?.slice(0, 300) ?? 'erro';
    console.error('[chat] turno falhou:', error);
    waitUntil(
      store.saveFailure({ conversationId: v.conversationId, channel: 'site', page: v.page, userText, error, latencyMs: Date.now() - started })
        .catch((e) => console.error('[chat] falha ao gravar a falha:', (e as Error)?.message?.slice(0, 300))),
    );
    return json(503, { error: 'indisponivel' });
  }

  waitUntil(
    store.saveTurn({ conversationId: v.conversationId, channel: 'site', page: v.page, userText, result })
      .catch((err) => console.error('[chat] falha ao gravar a conversa:', (err as Error)?.message?.slice(0, 300))),
  );

  return new Response(result.text, { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
};
