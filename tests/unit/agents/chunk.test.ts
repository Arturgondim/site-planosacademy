import { createHash } from 'node:crypto';
import { describe, expect, test } from 'vitest';
import { chunkMarkdown } from '../../../src/lib/agents/chunk';

const doc = (colecao: string, body: string) => `---\ntitulo: Material X\ncolecao: ${colecao}\n---\n\n# Material X\n\n${body}`;

describe('chunkMarkdown', () => {
  test('takes the collection from the frontmatter', () => {
    const r = chunkMarkdown('a.md', doc('comercial', '## Um\nTexto um.\n\n## Dois\nTexto dois.'));
    expect(r.map((c) => c.collection)).toEqual(['comercial', 'comercial']);
  });

  test('fails with the file name when the collection is missing or unknown', () => {
    expect(() => chunkMarkdown('sem.md', '# T\n\n## A\nx')).toThrow('sem.md');
    expect(() => chunkMarkdown('rui.md', doc('vendas', '## A\nx'))).toThrow('rui.md');
  });

  test('makes one chunk per section with the title and section heading', () => {
    const [a, b] = chunkMarkdown('dir/a.md', doc('atendimento', '## Quem somos\nSomos a Planos.\n\n## Contato\nWhatsApp.'));
    expect(a.source).toBe('dir/a.md#Quem somos');
    expect(a.content).toBe('# Material X\n## Quem somos\nSomos a Planos.');
    expect(b.source).toBe('dir/a.md#Contato');
  });

  test('removes HTML comments, including multi-line and inline ones', () => {
    const [c] = chunkMarkdown('a.md', doc('comercial', '<!--\nnota\nlonga\n-->\n## S\nFato. <!-- CONFIRMAR: x -->\nOutro.'));
    expect(c.content).not.toContain('<!--');
    expect(c.content).not.toContain('CONFIRMAR');
    expect(c.content).toContain('Fato.');
    expect(c.content).toContain('Outro.');
  });

  test('skips sections that are empty after removing comments', () => {
    const r = chunkMarkdown('a.md', doc('comercial', '## Vazia\n<!-- só comentário -->\n\n## Cheia\nTexto.'));
    expect(r.map((c) => c.source)).toEqual(['a.md#Cheia']);
  });

  test('splits sections over 2000 characters by paragraph, repeating the heading', () => {
    const p = 'x'.repeat(900);
    const r = chunkMarkdown('a.md', doc('atendimento', `## Longa\n${p}\n\n${p}\n\n${p}`));
    expect(r.length).toBe(2);
    expect(r.every((c) => c.content.length <= 2000)).toBe(true);
    expect(r.every((c) => c.content.startsWith('# Material X\n## Longa\n'))).toBe(true);
    expect(r.map((c) => c.source)).toEqual(['a.md#Longa', 'a.md#Longa (2)']);
  });

  test('hash is sha256 of collection plus content and is stable', () => {
    const [c] = chunkMarkdown('a.md', doc('atendimento', '## S\nTexto.'));
    expect(c.hash).toBe(createHash('sha256').update(`atendimento\n${c.content}`).digest('hex'));
    expect(chunkMarkdown('a.md', doc('atendimento', '## S\nTexto.'))[0].hash).toBe(c.hash);
  });
});
