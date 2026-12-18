import { describe, expect, test } from 'vitest';
import { BASE_RULES, GREETING_ANSWER, GUARDIAN_INSTRUCTIONS, LEAD_MARKER, SAFE_ANSWER, specialistInstructions } from '../../../src/lib/agents/prompts';

describe('idioma', () => {
  test('especialistas respondem em português mesmo se o visitante pedir outra língua', () => {
    expect(BASE_RULES).toContain('mesmo que o visitante escreva em outra língua ou peça outra língua');
  });
  test('pede texto sem markdown, com links por extenso', () => {
    expect(BASE_RULES).toContain('Não use markdown');
    expect(BASE_RULES).toContain('escreva links por extenso');
  });
  test('o Guardião reprova resposta fora do português', () => {
    expect(GUARDIAN_INSTRUCTIONS).toContain('não está escrita em português do Brasil');
  });
});

describe('escopo', () => {
  test('especialistas e Guardião aceitam assuntos do Instituto Planos, não só da Planos Academy', () => {
    expect(BASE_RULES).toContain('Fale apenas sobre a Planos Academy, o Instituto Planos');
    expect(GUARDIAN_INSTRUCTIONS).toContain('sem relação com a Planos Academy ou o Instituto Planos');
  });
});

describe('tom', () => {
  test('não repete pergunta já respondida; com o desafio contado, avança para o consultor', () => {
    expect(BASE_RULES).toContain('Nunca repita uma pergunta que o visitante já respondeu');
    expect(specialistInstructions('comercial', [])).toContain('Se o visitante já contou o desafio, não pergunte de novo');
  });
  test('pergunta geral sem saber se é para a pessoa ou para a empresa: pergunta isso primeiro', () => {
    expect(BASE_RULES).toContain('Nós temos projetos para pessoas e para empresas. Qual faz mais sentido para você atualmente?');
    expect(BASE_RULES).not.toContain('Você quer saber para você ou para a sua empresa?');
    expect(BASE_RULES).toContain('Não suponha que o visitante tem empresa');
  });
  test('pergunta sobre a própria Planos (a empresa de vocês, quem são) é respondida direto', () => {
    expect(BASE_RULES).toContain('Perguntas sobre a própria Planos (como funciona a empresa de vocês, quem são, história) são respondidas direto');
  });
  test('ao saber para quem é, indica o programa ("O projeto mais indicado para você é…")', () => {
    expect(BASE_RULES).toContain('O projeto mais indicado para você é a Jornada do Líder');
    expect(BASE_RULES).toContain('O projeto mais indicado para a sua empresa é a Academia na sua Empresa');
  });
  test('não cita prazo de resposta dos treinadores sem ser perguntado', () => {
    expect(BASE_RULES).toContain('Não cite o prazo de resposta dos treinadores');
  });
  test('resposta informativa termina com um convite curto e variado para continuar, sem empurrar o consultor', () => {
    expect(BASE_RULES).toContain('termine com uma pergunta curta e natural ligada ao assunto');
    expect(BASE_RULES).toContain('não repita um convite já usado na conversa');
    expect(BASE_RULES).toContain('Só ofereça o consultor ou o WhatsApp quando o assunto pedir');
  });
  test('chama a empresa de "Planos Academy", nunca só de "Academia"', () => {
    expect(BASE_RULES).toContain('Chame a empresa de "Planos Academy", nunca só de "Academia"');
  });
  test('o cumprimento é só "Olá! Como posso ajudar?"', () => {
    expect(GREETING_ANSWER).toBe('Olá! Como posso ajudar?');
  });
  test('não cita a Planos Academy nem o Instituto Planos sem necessidade', () => {
    expect(BASE_RULES).toContain('Não cite a Planos Academy nem o Instituto Planos sem necessidade');
  });
  test('respostas curtas que param na pergunta ao visitante', () => {
    expect(BASE_RULES).toContain('no máximo 3 frases curtas');
    expect(BASE_RULES).toContain('termine a mensagem nela');
  });
  test('o Comercial abre com uma única pergunta sobre o desafio, sem explicar a solução antes', () => {
    expect(specialistInstructions('comercial', [])).toContain('uma única pergunta curta sobre o desafio');
  });
  test('para empresa: indica a Academia em uma frase e termina na pergunta sobre o desafio', () => {
    expect(specialistInstructions('comercial', [])).toContain('indique a Academia na sua Empresa em uma frase e termine com uma única pergunta curta sobre o desafio');
  });
  test('pedido explícito de proposta vai direto ao consultor, sem a pergunta antes', () => {
    expect(specialistInstructions('comercial', [])).toContain('leve direto ao consultor (regra 6), sem perguntas antes');
  });
  test('a passagem para o WhatsApp é uma frase natural e não pede os dados no texto (o cartão já pede)', () => {
    expect(BASE_RULES).toContain('o cartão que aparece abaixo da mensagem já pede');
    expect(BASE_RULES).not.toContain('peça (de forma opcional) nome');
  });
  test('o Guardião não reprova perguntas ao visitante sobre o desafio dele (pergunta não é afirmação)', () => {
    expect(GUARDIAN_INSTRUCTIONS).toContain('fazer perguntas ao visitante sobre o desafio, o time ou a necessidade dele');
  });
  test('a resposta segura convida para o consultor sem soar como erro', () => {
    expect(SAFE_ANSWER).not.toContain('prefiro não arriscar');
    expect(SAFE_ANSWER).toContain('consultor');
    expect(SAFE_ANSWER.endsWith(LEAD_MARKER)).toBe(true);
  });
});
