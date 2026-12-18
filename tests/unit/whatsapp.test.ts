import { describe, expect, test } from 'vitest';
import { whatsappUrl } from '../../src/lib/whatsapp';

describe('whatsappUrl', () => {
  test('encodes accents, &, # and emoji so the text arrives intact', () => {
    const url = new URL(whatsappUrl('Olá & #1 😀'));
    expect(url.host).toBe('wa.me');
    expect(url.pathname).toBe('/5571999633980');
    expect(url.searchParams.get('text')).toBe('Olá & #1 😀');
  });
});
