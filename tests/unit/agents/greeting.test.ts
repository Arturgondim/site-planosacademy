import { describe, expect, test } from 'vitest';
import { isGreeting } from '../../../src/lib/agents/greeting';

describe('isGreeting', () => {
  test.each(['olá', 'Olá!', 'oi', 'Oi, tudo bem?', 'ola tudo bem', 'bom dia', 'Boa tarde!', 'boa noite.', 'e aí', 'hello', 'oii', 'olá, bom dia'])(
    '"%s" é só um cumprimento', (t) => expect(isGreeting(t)).toBe(true));
  test.each(['olá, quanto custa?', 'oi, quero uma proposta', 'bom dia, quem é Tiago?', 'Quanto custa?', 'oi?? me ajuda com o certificado'])(
    '"%s" traz uma pergunta', (t) => expect(isGreeting(t)).toBe(false));
});
