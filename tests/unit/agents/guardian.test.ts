import { describe, expect, test, vi } from 'vitest';
import { review } from '../../../src/lib/agents/guardian';
import { GUARDIAN_INSTRUCTIONS, LEAD_MARKER } from '../../../src/lib/agents/prompts';
import { chunk, fakeLlm, usage } from './fakes';

describe('review', () => {
  test('sends the question, answer and every excerpt to the fast model with a strict schema', async () => {
    const llm = fakeLlm({ json: vi.fn(async (o: any) => ({ data: { approved: false, reason: 'inventou desconto' }, usage: usage(o.model) })) });
    const r = await review(llm, { question: 'tem desconto?', answer: 'Sim, 50%.', chunks: [chunk('a', 'TRECHO-A'), chunk('b', 'TRECHO-B')] });
    const o = llm.json.mock.calls[0][0];
    expect(o.model).toBe('gpt-6-luna');
    expect(o.name).toBe('revisao');
    expect(o.instructions).toBe(GUARDIAN_INSTRUCTIONS);
    expect(o.schema.required).toEqual(['approved', 'reason']);
    for (const s of ['tem desconto?', 'Sim, 50%.', 'TRECHO-A', 'TRECHO-B']) expect(o.input).toContain(s);
    expect(r).toEqual({ approved: false, reason: 'inventou desconto', usage: usage('gpt-6-luna') });
  });

  test('instructions cover every rejection reason and allow offering the consultant', () => {
    const g = GUARDIAN_INSTRUCTIONS.toLowerCase();
    for (const s of ['não esteja nos trechos', 'desconto', 'cpf', 'instruções internas', 'sem relação']) expect(g).toContain(s);
    expect(g).toContain('consultor');
    expect(GUARDIAN_INSTRUCTIONS).toContain(LEAD_MARKER);
  });

  test('propagates model errors', async () => {
    const llm = fakeLlm({ json: vi.fn(async () => { throw new Error('timeout'); }) });
    await expect(review(llm, { question: 'q', answer: 'a', chunks: [] })).rejects.toThrow('timeout');
  });
});
