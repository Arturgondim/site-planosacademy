import { beforeEach, describe, expect, test, vi } from 'vitest';

const calls = vi.hoisted(() => ({
  responses: [] as Array<{ body: any; opts: any }>,
  embeddings: [] as any[],
  ctor: [] as any[],
  outputText: 'ok',
  status: 'completed',
}));

vi.mock('openai', () => ({
  default: class FakeOpenAI {
    responses = {
      create: async (body: any, opts: any) => {
        calls.responses.push({ body, opts });
        return { status: calls.status, incomplete_details: calls.status === 'incomplete' ? { reason: 'max_output_tokens' } : null, output_text: calls.outputText, usage: { input_tokens: 11, output_tokens: 7 } };
      },
    };
    embeddings = {
      create: async (body: any) => {
        calls.embeddings.push(body);
        return { data: [{ embedding: [0.1, 0.2, 0.3] }] };
      },
    };
    constructor(opts: any) { calls.ctor.push(opts); }
  },
}));

import { createOpenAiLlm, models } from '../../../src/lib/agents/openai';

const env = { OPENAI_API_KEY: 'sk-test' } as NodeJS.ProcessEnv;

beforeEach(() => {
  calls.responses.length = 0;
  calls.embeddings.length = 0;
  calls.outputText = 'ok';
  calls.status = 'completed';
});

describe('models', () => {
  test('uses the spec defaults when nothing is configured', () => {
    expect(models({})).toEqual({ fast: 'gpt-6-luna', main: 'gpt-6.2-sol', embed: 'text-embedding-3-small' });
  });
  test('reads overrides from the environment', () => {
    expect(models({ OPENAI_MODEL_MAIN: 'x' }).main).toBe('x');
  });
});

describe('createOpenAiLlm', () => {
  test('refuses to start without an API key', () => {
    expect(() => createOpenAiLlm({})).toThrow();
  });

  test('text() maps model turns to assistant and returns text and usage', async () => {
    const llm = createOpenAiLlm(env);
    const signal = new AbortController().signal;
    const r = await llm.text({
      model: 'm1', instructions: 'INSTR', maxTokens: 300, signal,
      input: [{ role: 'user', text: 'oi' }, { role: 'model', text: 'olá' }, { role: 'user', text: 'e aí?' }],
    });
    const { body, opts } = calls.responses[0];
    expect(body.model).toBe('m1');
    expect(body.instructions).toBe('INSTR');
    expect(body.max_output_tokens).toBe(300);
    expect(body.input.map((m: any) => m.role)).toEqual(['user', 'assistant', 'user']);
    expect(body.input[1].content).toBe('olá');
    expect(opts.signal).toBe(signal);
    expect(r).toEqual({ text: 'ok', usage: { model: 'm1', input: 11, output: 7 } });
  });

  test('json() asks for a strict json_schema and parses the output', async () => {
    calls.outputText = '{"intent":"comercial"}';
    const llm = createOpenAiLlm(env);
    const schema = { type: 'object' };
    const r = await llm.json<{ intent: string }>({ model: 'm2', instructions: 'I', input: 'texto', name: 'roteamento', schema, maxTokens: 200 });
    expect(calls.responses[0].body.text.format).toEqual({ type: 'json_schema', name: 'roteamento', schema, strict: true });
    expect(r.data).toEqual({ intent: 'comercial' });
    expect(r.usage).toEqual({ model: 'm2', input: 11, output: 7 });
  });

  test('json() sends the reasoning effort when given and omits it otherwise', async () => {
    calls.outputText = '{}';
    const llm = createOpenAiLlm(env);
    await llm.json({ model: 'm', instructions: 'I', input: 'x', name: 'n', schema: {}, maxTokens: 10, reasoning: 'low' });
    await llm.json({ model: 'm', instructions: 'I', input: 'x', name: 'n', schema: {}, maxTokens: 10 });
    expect(calls.responses[0].body.reasoning).toEqual({ effort: 'low' });
    expect(calls.responses[1].body).not.toHaveProperty('reasoning');
  });

  test('text() sends the reasoning effort when given and omits it otherwise', async () => {
    const llm = createOpenAiLlm(env);
    await llm.text({ model: 'm', instructions: 'I', input: 'x', maxTokens: 10, reasoning: 'low' });
    await llm.text({ model: 'm', instructions: 'I', input: 'x', maxTokens: 10 });
    expect(calls.responses[0].body.reasoning).toEqual({ effort: 'low' });
    expect(calls.responses[1].body).not.toHaveProperty('reasoning');
  });

  test('json() rejects when the model returns invalid JSON', async () => {
    calls.outputText = 'não é json';
    const llm = createOpenAiLlm(env);
    await expect(llm.json({ model: 'm', instructions: 'I', input: 'x', name: 'n', schema: {}, maxTokens: 10 })).rejects.toThrow();
  });

  test('text() and json() reject an incomplete (truncated) response', async () => {
    calls.status = 'incomplete';
    calls.outputText = '{"approved": tru';
    const llm = createOpenAiLlm(env);
    await expect(llm.json({ model: 'm', instructions: 'I', input: 'x', name: 'n', schema: {}, maxTokens: 10 })).rejects.toThrow('incompleta');
    await expect(llm.text({ model: 'm', instructions: 'I', input: 'x', maxTokens: 10 })).rejects.toThrow('incompleta');
  });

  test('embed() uses the embedding model and returns the vector', async () => {
    const llm = createOpenAiLlm(env);
    expect(await llm.embed('pergunta')).toEqual([0.1, 0.2, 0.3]);
    expect(calls.embeddings[0]).toEqual({ model: 'text-embedding-3-small', input: 'pergunta' });
  });
});
