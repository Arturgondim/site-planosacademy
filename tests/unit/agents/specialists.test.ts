import { describe, expect, test, vi } from 'vitest';
import { answer, collectionsFor, pickFor, retrieve, retrieveAll } from '../../../src/lib/agents/specialists';
import { specialistInstructions } from '../../../src/lib/agents/prompts';
import { chunk, fakeLlm, fakeStore, usage } from './fakes';

describe('collectionsFor', () => {
  test('atendimento searches its own collection; comercial searches both', () => {
    expect(collectionsFor('atendimento')).toEqual(['atendimento']);
    expect(collectionsFor('comercial')).toEqual(['comercial', 'atendimento']);
  });
});

describe('retrieve', () => {
  test('embeds the query and matches 6 chunks in the agent collections', async () => {
    const found = [chunk('a', 'x')];
    const llm = fakeLlm({ embed: vi.fn(async () => [9, 9]) });
    const store = fakeStore({ match: vi.fn(async () => found) });
    expect(await retrieve(llm, store, 'preço academia', 'comercial')).toBe(found);
    expect(llm.embed).toHaveBeenCalledWith('preço academia', undefined);
    expect(store.match).toHaveBeenCalledWith([9, 9], ['comercial', 'atendimento'], 6);
  });
});

describe('retrieveAll + pickFor (first question: search before the route is known)', () => {
  test('retrieveAll embeds the text and matches 12 chunks across both collections', async () => {
    const llm = fakeLlm({ embed: vi.fn(async () => [7]) });
    const store = fakeStore({ match: vi.fn(async () => []) });
    await retrieveAll(llm, store, 'pergunta do visitante');
    expect(llm.embed).toHaveBeenCalledWith('pergunta do visitante', undefined);
    expect(store.match).toHaveBeenCalledWith([7], ['atendimento', 'comercial'], 12);
  });

  test('pickFor keeps only the agent collections, in order, up to 6', () => {
    const all = [chunk('c1', 'x', 'comercial'), ...Array.from({ length: 8 }, (_, i) => chunk(`a${i}`, 'y'))];
    expect(pickFor(all, 'atendimento').map((c) => c.id)).toEqual(['a0', 'a1', 'a2', 'a3', 'a4', 'a5']);
    expect(pickFor(all, 'comercial').map((c) => c.id)).toEqual(['c1', 'a0', 'a1', 'a2', 'a3', 'a4']);
  });
});

describe('answer', () => {
  const history = Array.from({ length: 22 }, (_, i) => ({ role: i % 2 ? ('model' as const) : ('user' as const), text: `m${i}` }));

  test('calls the main model with the specialist instructions and the last 20 messages (600 output tokens)', async () => {
    const llm = fakeLlm({ text: vi.fn(async (o: any) => ({ text: '  Resposta.  ', usage: usage(o.model) })) });
    const chunks = [chunk('a', 'TRECHO')];
    const r = await answer(llm, 'comercial', history, chunks, 'corrija');
    const o = llm.text.mock.calls[0][0];
    expect(o.model).toBe('gpt-6.2-sol');
    expect(o.maxTokens).toBe(600);
    expect(o.instructions).toBe(specialistInstructions('comercial', chunks, 'corrija'));
    expect(o.input).toEqual(history.slice(-20));
    expect(r).toEqual({ text: 'Resposta.', usage: usage('gpt-6.2-sol') });
    expect(o.reasoning).toBeUndefined();
  });

  test('atendimento uses the fast model with low reasoning and room for it (1000 tokens)', async () => {
    const llm = fakeLlm();
    await answer(llm, 'atendimento', history, []);
    const o = llm.text.mock.calls[0][0];
    expect(o.model).toBe('gpt-6-luna');
    expect(o.reasoning).toBe('low');
    expect(o.maxTokens).toBe(1000);
  });

  test('rejects an empty answer', async () => {
    const llm = fakeLlm({ text: vi.fn(async () => ({ text: '   ', usage: usage() })) });
    await expect(answer(llm, 'atendimento', history, [])).rejects.toThrow();
  });
});
