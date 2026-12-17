import type { APIRoute } from 'astro';
import { createRateLimiter } from '../../lib/chat/rateLimit';
import { clientIp, json, readJsonBody } from '../../lib/chat/http';
import { validConversationId } from '../../lib/chat/validate';
import { LEAD_CONSENT_TEXT } from '../../lib/agents/prompts';
import { createSupabaseStore } from '../../lib/agents/store';

export const prerender = false;

const MAX_BODY = 4_000;
const LIMITS = { nome: 80, empresa: 80, lideres: 10 } as const;
const limiter = createRateLimiter({ limit: 5, windowMs: 600_000 });

// Registra o lead do cartão de contato do chat, só com consentimento explícito.
export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (!limiter.hit(clientIp(request, clientAddress))) return json(429, { error: 'limite' });

  const read = await readJsonBody(request, MAX_BODY);
  if (!read.ok) return read.res;
  const b = (read.body ?? {}) as Record<string, unknown>;
  if (b.consent !== true) return json(400, { error: 'consentimento obrigatório' });

  const field = (k: keyof typeof LIMITS) => (typeof b[k] === 'string' ? (b[k] as string).trim() : '');
  const lead = { nome: field('nome'), empresa: field('empresa'), lideres: field('lideres') };
  if (!lead.nome && !lead.empresa && !lead.lideres) return json(400, { error: 'lead vazio' });
  if ((Object.keys(LIMITS) as (keyof typeof LIMITS)[]).some((k) => lead[k].length > LIMITS[k])) return json(413, { error: 'campo longo demais' });

  try {
    await createSupabaseStore().saveLead({ conversationId: validConversationId(b.conversationId), ...lead, consentText: LEAD_CONSENT_TEXT });
  } catch (err) {
    console.error('[lead] falha ao gravar:', (err as Error)?.message?.slice(0, 300));
    return json(503, { error: 'indisponivel' });
  }
  return new Response(null, { status: 204 });
};
