import { describe, expect, test, vi } from 'vitest';
import { classify } from '../../../src/lib/agents/orchestrator';
import { LEAD_MARKER, specialistInstructions, SAFE_ANSWER, ORCHESTRATOR_INSTRUCTIONS } from '../../../src/lib/agents/prompts';
import { SITE } from '../../../src/data/site';
import { chunk, fakeLlm, usage } from './fakes';

const history = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ role: i % 2 ? ('model' as const) : ('user' as const), text: `msg${i}` }));

describe('classify', () => {
  test('asks the fast model for intent and query with the last 6 messages', async () => {
    const llm = fakeLlm({ json: vi.fn(async (o: any) => ({ data: { intent: 'comercial', query: 'proposta academia' }, usage: usage(o.model) })) });
    const r = await classify(llm, history(9));
    const o = llm.json.mock.calls[0][0];
    expect(o.model).toBe('gpt-6-luna');
    expect(o.name).toBe('roteamento');
    expect(o.maxTokens).toBe(1000);
    expect(o.reasoning).toBe('low');
    expect(o.schema.properties.intent.enum).toEqual(['atendimento', 'comercial', 'aluno', 'fora_do_escopo', 'falar_com_pessoa']);
    expect(o.schema.properties.query.type).toBe('string');
    expect(o.input).toContain('msg8');
    expect(o.input).toContain('msg3');
    expect(o.input).not.toContain('msg2');
    expect(r).toEqual({ intent: 'comercial', query: 'proposta academia', usage: [usage('gpt-6-luna')] });
  });

  test('falls back to atendimento with the last visitor message when the model fails', async () => {
    const llm = fakeLlm({ json: vi.fn(async () => { throw new Error('bad json'); }) });
    expect(await classify(llm, history(3))).toEqual({ intent: 'atendimento', query: 'msg2', usage: [] });
  });

  test('falls back when the intent is unknown or the query is empty', async () => {
    const bad = fakeLlm({ json: vi.fn(async () => ({ data: { intent: 'vendas', query: 'x' }, usage: usage() })) });
    expect((await classify(bad, history(1))).intent).toBe('atendimento');
    const empty = fakeLlm({ json: vi.fn(async () => ({ data: { intent: 'comercial', query: '  ' }, usage: usage() })) });
    expect(await classify(empty, history(1))).toEqual({ intent: 'atendimento', query: 'msg0', usage: [] });
  });
});

describe('prompts', () => {
  test('the router sends the Instituto Planos, its team and bare names ("Quem é Tiago?") to atendimento', () => {
    for (const s of ['Instituto Planos', 'fundadores', 'consultores', 'Quem é Tiago?', 'PluriPlan']) expect(ORCHESTRATOR_INSTRUCTIONS).toContain(s);
  });

  test('the router knows the Planos methodology terms belong to atendimento', () => {
    for (const s of ['THOR', '70/20/10', 'andragogia']) expect(ORCHESTRATOR_INSTRUCTIONS).toContain(s);
  });

  test('commercial instructions include the excerpts, the marker and the no-price rule', () => {
    const p = specialistInstructions('comercial', [chunk('a', 'TRECHO-A'), chunk('b', 'TRECHO-B')]);
    expect(p).toContain('TRECHO-A');
    expect(p).toContain('TRECHO-B');
    expect(p).toContain(LEAD_MARKER);
    expect(p.toLowerCase()).toContain('nunca informe valores de proposta');
  });

  test('includes the reviewer feedback when given', () => {
    expect(specialistInstructions('atendimento', [chunk('a', 'x')], 'citou preço')).toContain('Correção pedida pelo revisor: citou preço');
  });

  test('with no excerpts, tells the agent to say it does not know and offer a consultant', () => {
    const p = specialistInstructions('atendimento', []);
    expect(p).toContain('NENHUM TRECHO ENCONTRADO');
    expect(p.toLowerCase()).toContain('consultor');
  });

  test('fixed answers', () => {
    expect(LEAD_MARKER).toBe('[[WHATSAPP]]');
    expect(SAFE_ANSWER.endsWith(LEAD_MARKER)).toBe(true);
  });

  test('routes support (payment, refund, certificate), partnership and privacy questions', () => {
    expect(ORCHESTRATOR_INSTRUCTIONS).toContain('compra, pagamento, nota fiscal, certificado, cancelamento, reembolso');
    expect(ORCHESTRATOR_INSTRUCTIONS).toContain('especialistas ou organizações que querem criar ou distribuir cursos');
    expect(ORCHESTRATOR_INSTRUCTIONS).toContain('privacidade e dados pessoais');
  });
});
