import { createHash } from 'node:crypto';
import type { Collection } from './types';

export type KbChunk = { hash: string; collection: Collection; source: string; content: string };

const COLLECTIONS: Collection[] = ['atendimento', 'comercial'];
const MAX = 2000;

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

// Divide um arquivo da base de conhecimento em trechos, um por seção "## ".
// Comentários HTML (notas de revisão, marcas CONFIRMAR) nunca chegam ao agente.
export function chunkMarkdown(file: string, raw: string): KbChunk[] {
  const fm = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(raw);
  const meta = Object.fromEntries(
    (fm?.[1] ?? '').split(/\r?\n/).map((l) => /^(\w+):\s*(.*)$/.exec(l)).filter(Boolean).map((m) => [m![1], m![2].trim()]),
  );
  const collection = meta.colecao as Collection;
  if (!COLLECTIONS.includes(collection)) throw new Error(`${file}: frontmatter "colecao" ausente ou inválida`);

  const body = raw.slice(fm?.[0].length ?? 0).replace(/<!--[\s\S]*?-->/g, '').replace(/\r\n/g, '\n');
  const title = /^# (.+)$/m.exec(body)?.[1].trim() ?? meta.titulo ?? file;

  const chunks: KbChunk[] = [];
  for (const section of body.split(/^## /m).slice(1)) {
    const nl = section.indexOf('\n');
    const heading = (nl === -1 ? section : section.slice(0, nl)).trim();
    const text = (nl === -1 ? '' : section.slice(nl + 1)).trim();
    if (!text) continue;

    const head = `# ${title}\n## ${heading}\n`;
    const parts: string[] = [];
    let cur = '';
    for (const para of text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)) {
      const next = cur ? `${cur}\n\n${para}` : para;
      if (head.length + next.length <= MAX) { cur = next; continue; }
      if (cur) parts.push(cur);
      cur = para;
      while (head.length + cur.length > MAX) {
        parts.push(cur.slice(0, MAX - head.length));
        cur = cur.slice(MAX - head.length);
      }
    }
    if (cur) parts.push(cur);

    parts.forEach((p, i) => {
      const content = head + p;
      chunks.push({ collection, source: `${file}#${heading}${i ? ` (${i + 1})` : ''}`, content, hash: sha(`${collection}\n${content}`) });
    });
  }
  return chunks;
}
