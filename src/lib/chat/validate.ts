export type ChatMessage = { role: 'user' | 'model'; text: string };

export const MAX_MESSAGES = 20;
export const MAX_CHARS = 1000;
// Respostas do modelo voltam no histórico; são cortadas (não rejeitadas) para não travar a conversa.
export const MAX_MODEL_CHARS = 2000;

type Result =
  | { ok: true; messages: ChatMessage[]; conversationId: string; page: string | null }
  | { ok: false; status: 400 | 413; error: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validConversationId(v: unknown): string | null {
  return typeof v === 'string' && UUID_RE.test(v) ? v.toLowerCase() : null;
}

export function validateChatRequest(body: unknown): Result {
  const raw = (body as { messages?: unknown } | null)?.messages;
  if (!Array.isArray(raw) || raw.length === 0) return { ok: false, status: 400, error: 'messages obrigatório' };
  if (raw.length > MAX_MESSAGES) return { ok: false, status: 400, error: 'conversa longa demais' };

  const messages: ChatMessage[] = [];
  for (const m of raw) {
    const role = (m as { role?: unknown })?.role;
    const text = (m as { text?: unknown })?.text;
    if (role !== 'user' && role !== 'model') return { ok: false, status: 400, error: 'role inválido' };
    if (typeof text !== 'string') return { ok: false, status: 400, error: 'texto inválido' };
    const t = text.trim();
    if (!t) return { ok: false, status: 400, error: 'mensagem vazia' };
    if (role === 'user' && t.length > MAX_CHARS) return { ok: false, status: 413, error: 'mensagem longa demais' };
    messages.push({ role, text: role === 'model' ? t.slice(0, MAX_MODEL_CHARS) : t });
  }
  if (messages[messages.length - 1].role !== 'user') return { ok: false, status: 400, error: 'última mensagem deve ser do visitante' };
  const b = body as { conversationId?: unknown; page?: unknown };
  const conversationId = validConversationId(b.conversationId) ?? crypto.randomUUID();
  const page = typeof b.page === 'string' && b.page.startsWith('/') && !b.page.startsWith('//') && b.page.length <= 200 ? b.page : null;
  return { ok: true, messages, conversationId, page };
}
