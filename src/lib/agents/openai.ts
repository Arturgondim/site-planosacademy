import OpenAI from 'openai';
import type { ChatMessage, Llm, Usage } from './types';

// Único arquivo que fala com a OpenAI. Chave e modelos vêm do ambiente (somente servidor).
export function models(env: NodeJS.ProcessEnv = process.env) {
  return {
    fast: env.OPENAI_MODEL_FAST || 'gpt-6-luna',
    main: env.OPENAI_MODEL_MAIN || 'gpt-6.2-sol',
    embed: env.OPENAI_EMBED_MODEL || 'text-embedding-3-small',
  };
}

type RawUsage = { input_tokens?: number; output_tokens?: number } | null | undefined;
const usageOf = (model: string, u: RawUsage): Usage => ({ model, input: u?.input_tokens ?? 0, output: u?.output_tokens ?? 0 });

// Modelos com raciocínio gastam parte do limite antes de responder; se o limite estoura,
// a resposta vem cortada (status "incomplete"). Melhor falhar do que usar texto ou JSON pela metade.
type RawResponse = { status?: string | null; incomplete_details?: { reason?: string } | null };
const ensureComplete = (r: RawResponse) => {
  if (r.status === 'incomplete') throw new Error(`resposta incompleta da OpenAI (${r.incomplete_details?.reason ?? 'sem motivo'})`);
};

const toInput = (input: ChatMessage[] | string) =>
  typeof input === 'string'
    ? input
    : input.map((m) => ({ role: m.role === 'model' ? ('assistant' as const) : ('user' as const), content: m.text }));

export function createOpenAiLlm(env: NodeJS.ProcessEnv = process.env): Llm {
  if (!env.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY ausente');
  const client = new OpenAI({ apiKey: env.OPENAI_API_KEY, maxRetries: 1 });
  const embedModel = models(env).embed;

  return {
    async text({ model, instructions, input, maxTokens, reasoning, signal }) {
      const r = await client.responses.create(
        { model, instructions, input: toInput(input), max_output_tokens: maxTokens, ...(reasoning ? { reasoning: { effort: reasoning } } : {}) },
        { signal },
      );
      ensureComplete(r);
      return { text: r.output_text ?? '', usage: usageOf(model, r.usage) };
    },

    async json<T>({ model, instructions, input, name, schema, maxTokens, reasoning, signal }: Parameters<Llm['json']>[0]) {
      const r = await client.responses.create(
        {
          model, instructions, input, max_output_tokens: maxTokens,
          ...(reasoning ? { reasoning: { effort: reasoning } } : {}),
          text: { format: { type: 'json_schema', name, schema, strict: true } },
        },
        { signal },
      );
      ensureComplete(r);
      return { data: JSON.parse(r.output_text) as T, usage: usageOf(model, r.usage) };
    },

    async embed(text, signal) {
      const r = await client.embeddings.create({ model: embedModel, input: text }, { signal });
      return r.data[0].embedding;
    },
  };
}
