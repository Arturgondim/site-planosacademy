import { describe, expect, test } from 'vitest';
import { BASE_RULES, GUARDIAN_INSTRUCTIONS } from '../../../src/lib/agents/prompts';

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
