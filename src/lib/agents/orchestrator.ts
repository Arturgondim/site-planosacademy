import { models } from './openai';
import { ORCHESTRATOR_INSTRUCTIONS } from './prompts';
import type { ChatMessage, Intent, Llm, Usage } from './types';

export const INTENTS: Intent[] = ['atendimento', 'comercial', 'aluno', 'fora_do_escopo', 'falar_com_pessoa'];

const SCHEMA = {
  type: 'object',
  properties: { intent: { type: 'string', enum: INTENTS }, query: { type: 'string' } },
  required: ['intent', 'query'],
  additionalProperties: false,
};

const transcript = (history: ChatMessage[]) =>
  history.slice(-6).map((m) => `${m.role === 'user' ? 'Visitante' : 'Assistente'}: ${m.text}`).join('\n');

export async function classify(llm: Llm, history: ChatMessage[], signal?: AbortSignal): Promise<{ intent: Intent; query: string; usage: Usage[] }> {
  const lastUser = [...history].reverse().find((m) => m.role === 'user')?.text ?? '';
  const fallback = { intent: 'atendimento' as const, query: lastUser, usage: [] };
  try {
    const r = await llm.json<{ intent: Intent; query: string }>({
      model: models().fast, instructions: ORCHESTRATOR_INSTRUCTIONS, input: transcript(history),
      name: 'roteamento', schema: SCHEMA, maxTokens: 1000, reasoning: 'low', signal,
    });
    const { intent, query } = r.data ?? ({} as never);
    if (!INTENTS.includes(intent) || typeof query !== 'string' || !query.trim()) return fallback;
    return { intent, query: query.trim(), usage: [r.usage] };
  } catch (err) {
    if (signal?.aborted) throw err;
    return fallback;
  }
}
