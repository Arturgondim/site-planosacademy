import { describe, expect, test, vi } from 'vitest';
import { runTurn } from '../../../src/lib/agents/pipeline';
import { ALUNO_ANSWER, OUT_OF_SCOPE_ANSWER, SAFE_ANSWER } from '../../../src/lib/agents/prompts';
import { chunk, fakeLlm, fakeStore, usage } from './fakes';

const history = [{ role: 'user' as const, text: 'Quanto custa a Academia?' }];

// Llm falso: json responde ao roteamento e à revisão conforme a fila; text devolve as respostas da fila.
function scripted(o: { intent?: string; verdicts?: Array<boolean | Error>; answers?: string[] } = {}) {
  const verdicts = [...(o.verdicts ?? [true])];
  const answers = [...(o.answers ?? ['Resposta 1', 'Resposta 2'])];
  return fakeLlm({
    json: vi.fn(async (req: any) => {
      if (req.name === 'roteamento') return { data: { intent: o.intent ?? 'atendimento', query: 'consulta' }, usage: usage('fast') };
      const v = verdicts.shift();
      if (v instanceof Error) throw v;
      return { data: { approved: v, reason: v ? 'ok' : 'inventou preço' }, usage: usage('fast') };
    }),
    text: vi.fn(async () => ({ text: answers.shift()!, usage: usage('main') })),
  });
}

const clock = () => { let t = 1000; return () => (t += 500); };

describe('runTurn', () => {
  test('aluno gets the fixed answer without search or the main model', async () => {
    const llm = scripted({ intent: 'aluno' });
    const store = fakeStore();
    const r = await runTurn({ llm, store }, history);
    expect(r).toMatchObject({ text: ALUNO_ANSWER, intent: 'aluno', agent: 'fixo', verdict: 'sem_revisao', attempts: 0, chunkIds: [] });
    expect(llm.embed).not.toHaveBeenCalled();
    expect(store.match).not.toHaveBeenCalled();
    expect(llm.text).not.toHaveBeenCalled();
  });

  test('fora_do_escopo gets the fixed answer without search', async () => {
    const llm = scripted({ intent: 'fora_do_escopo' });
    const store = fakeStore();
    const r = await runTurn({ llm, store }, history);
    expect(r).toMatchObject({ text: OUT_OF_SCOPE_ANSWER, agent: 'fixo', verdict: 'sem_revisao' });
    expect(store.match).not.toHaveBeenCalled();
  });

  test.each(['comercial', 'falar_com_pessoa'])('%s goes to the commercial agent and searches both collections', async (intent) => {
    const store = fakeStore();
    const r = await runTurn({ llm: scripted({ intent }), store }, history);
    expect(store.match).toHaveBeenCalledWith(expect.anything(), ['comercial', 'atendimento'], 6);
    expect(r.agent).toBe('comercial');
  });

  test('approved on the first try returns the specialist answer with usage, chunk ids and latency', async () => {
    const store = fakeStore({ match: vi.fn(async () => [chunk('c1', 'x'), chunk('c2', 'y')]) });
    const r = await runTurn({ llm: scripted(), store, now: clock() }, history);
    expect(r).toMatchObject({ text: 'Resposta 1', intent: 'atendimento', agent: 'atendimento', verdict: 'aprovado', attempts: 1, chunkIds: ['c1', 'c2'] });
    expect(r.usage.map((u) => u.model)).toEqual(['fast', 'main', 'fast']);
    expect(r.latencyMs).toBe(500);
  });

  test('rejected then approved: the second answer gets the reviewer feedback', async () => {
    const llm = scripted({ verdicts: [false, true] });
    const r = await runTurn({ llm, store: fakeStore() }, history);
    expect(r).toMatchObject({ text: 'Resposta 2', verdict: 'aprovado', attempts: 2 });
    expect(llm.text.mock.calls[1][0].instructions).toContain('Correção pedida pelo revisor: inventou preço');
  });

  test('rejected twice returns the safe answer', async () => {
    const r = await runTurn({ llm: scripted({ verdicts: [false, false] }), store: fakeStore() }, history);
    expect(r).toMatchObject({ text: SAFE_ANSWER, verdict: 'reprovado', attempts: 2 });
  });

  test('guardian error returns the safe answer and never the unchecked one', async () => {
    const r = await runTurn({ llm: scripted({ verdicts: [new Error('down')], answers: ['NAO-CONFERIDA'] }), store: fakeStore() }, history);
    expect(r).toMatchObject({ text: SAFE_ANSWER, verdict: 'erro', attempts: 1 });
    expect(r.text).not.toContain('NAO-CONFERIDA');
  });

  test('search failure rejects the turn', async () => {
    const store = fakeStore({ match: vi.fn(async () => { throw new Error('paused'); }) });
    await expect(runTurn({ llm: scripted(), store }, history)).rejects.toThrow('paused');
  });

  test('no excerpts found still asks the specialist (who must say it does not know)', async () => {
    const llm = scripted();
    const r = await runTurn({ llm, store: fakeStore() }, history);
    expect(llm.text.mock.calls[0][0].instructions).toContain('NENHUM TRECHO ENCONTRADO');
    expect(r.verdict).toBe('aprovado');
  });

  test('an already aborted signal rejects without calling the model', async () => {
    const llm = scripted();
    const ac = new AbortController();
    ac.abort();
    await expect(runTurn({ llm, store: fakeStore() }, history, ac.signal)).rejects.toThrow();
    expect(llm.json).not.toHaveBeenCalled();
  });
});
