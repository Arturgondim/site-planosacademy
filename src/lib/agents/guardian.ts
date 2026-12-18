import { models } from './openai';
import { GUARDIAN_INSTRUCTIONS } from './prompts';
import type { ChatMessage, Chunk, Llm, Usage } from './types';

const SCHEMA = {
  type: 'object',
  properties: { approved: { type: 'boolean' }, reason: { type: 'string' } },
  required: ['approved', 'reason'],
  additionalProperties: false,
};

// Confere a resposta antes de ela chegar ao visitante. Erros sobem: quem chama decide o que fazer.
export async function review(
  llm: Llm, o: { question: string; answer: string; chunks: Chunk[]; conversation?: ChatMessage[] }, signal?: AbortSignal,
): Promise<{ approved: boolean; reason: string; usage: Usage }> {
  const trechos = o.chunks.length ? o.chunks.map((c, i) => `[${i + 1}] ${c.content}`).join('\n\n') : '(nenhum trecho)';
  // Os trechos ficam nas instruções (fonte de verdade); pergunta e resposta vão como JSON (dados do visitante),
  // para que um "TRECHOS" forjado na pergunta não se passe por fonte.
  const instructions = `${GUARDIAN_INSTRUCTIONS}\n\nTRECHOS:\n"""\n${trechos}\n"""`;
  // As mensagens anteriores vão como contexto: o que o visitante já contou (empresa, desafio) pode aparecer na resposta.
  const conversa = o.conversation?.length
    ? { conversa: o.conversation.slice(-6).map((m) => ({ autor: m.role === 'user' ? 'visitante' : 'assistente', texto: m.text })) }
    : {};
  const input = JSON.stringify({ ...conversa, pergunta: o.question, resposta: o.answer });
  const r = await llm.json<{ approved: boolean; reason: string }>({
    model: models().fast, instructions, input, name: 'revisao', schema: SCHEMA, maxTokens: 1000, reasoning: 'low', signal,
  });
  return { approved: r.data.approved === true, reason: String(r.data.reason ?? ''), usage: r.usage };
}
