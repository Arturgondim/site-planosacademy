import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const calls: string[] = [];
let failModels = new Set<string>();

vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = {
      generateContentStream: async ({ model }: { model: string }) => {
        calls.push(model);
        if (failModels.has(model)) throw new Error('503 high demand');
        return (async function* () { yield { text: `ok:${model}` }; })();
      },
    };
  },
}));

import { streamAnswer } from '../../src/lib/chat/gemini';

const collect = async (it: AsyncIterable<string>) => { let s = ''; for await (const t of it) s += t; return s; };
const msgs = [{ role: 'user' as const, text: 'Oi' }];

describe('streamAnswer', () => {
  beforeEach(() => { calls.length = 0; failModels = new Set(); process.env.GEMINI_API_KEY = 'k'; delete process.env.GEMINI_MODEL; });
  afterEach(() => { delete process.env.GEMINI_API_KEY; });

  it('usa o modelo principal quando ele responde', async () => {
    expect(await collect(streamAnswer(msgs, 's'))).toBe('ok:gemini-3.6-flash');
    expect(calls).toEqual(['gemini-3.6-flash']);
  });

  it('cai para o modelo reserva quando o principal falha antes de responder', async () => {
    failModels.add('gemini-3.6-flash');
    expect(await collect(streamAnswer(msgs, 's'))).toBe('ok:gemini-3.1-flash-lite');
    expect(calls).toEqual(['gemini-3.6-flash', 'gemini-3.1-flash-lite']);
  });

  it('propaga o erro quando todos os modelos falham', async () => {
    failModels.add('gemini-3.6-flash').add('gemini-3.1-flash-lite');
    await expect(collect(streamAnswer(msgs, 's'))).rejects.toThrow('503');
  });
});
