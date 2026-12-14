import { models } from './openai';
import { GUARDIAN_INSTRUCTIONS } from './prompts';
import type { Chunk, Llm, Usage } from './types';

const SCHEMA = {
  type: 'object',
  properties: { approved: { type: 'boolean' }, reason: { type: 'string' } },
  required: ['approved', 'reason'],
  additionalProperties: false,
};

// Confere a resposta antes de ela chegar ao visitante. Erros sobem: quem chama decide o que fazer.
export async function review(
  llm: Llm, o: { question: string; answer: string; chunks: Chunk[] }, signal?: AbortSignal,
): Promise<{ approved: boolean; reason: string; usage: Usage }> {
  const trechos = o.chunks.length ? o.chunks.map((c, i) => `[${i + 1}] ${c.content}`).join('\n\n') : '(nenhum trecho)';
  const input = `PERGUNTA:\n"""\n${o.question}\n"""\n\nTRECHOS:\n"""\n${trechos}\n"""\n\nRESPOSTA:\n"""\n${o.answer}\n"""`;
  const r = await llm.json<{ approved: boolean; reason: string }>({
    model: models().fast, instructions: GUARDIAN_INSTRUCTIONS, input, name: 'revisao', schema: SCHEMA, maxTokens: 300, signal,
  });
  return { approved: r.data.approved === true, reason: String(r.data.reason ?? ''), usage: r.usage };
}
