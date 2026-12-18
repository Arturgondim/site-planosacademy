import { describe, expect, test } from 'vitest';
import { buildLeadMessage, whatsappUrl } from '../../src/lib/whatsapp';
import { SITE } from '../../src/data/site';

describe('whatsappUrl', () => {
  test('encodes accents, &, # and emoji so the text arrives intact', () => {
    const url = new URL(whatsappUrl('Olá & #1 😀'));
    expect(url.host).toBe('wa.me');
    expect(url.pathname).toBe('/5571999633980');
    expect(url.searchParams.get('text')).toBe('Olá & #1 😀');
  });
});

describe('buildLeadMessage', () => {
  test('builds the full message with trimmed fields', () => {
    expect(buildLeadMessage({ nome: ' Ana ', empresa: 'Café & Cia', lideres: '40' })).toBe(
      'Olá! Sou Ana, da Café & Cia. Temos cerca de 40 líderes e gostaria de saber sobre a Planos Academy.',
    );
  });

  test('omits missing parts without leaving placeholders', () => {
    const msg = buildLeadMessage({ nome: 'Ana' });
    expect(msg).toContain('Sou Ana');
    expect(msg).not.toContain('undefined');
    expect(msg).not.toContain('da .');
    expect(msg).not.toContain('cerca de  líderes');
  });

  test('falls back to the default Academia message when empty', () => {
    expect(buildLeadMessage({})).toBe(SITE.waMessages.academia);
    expect(buildLeadMessage({ nome: '  ', empresa: '', lideres: ' ' })).toBe(SITE.waMessages.academia);
  });
});
