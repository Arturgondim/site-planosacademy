// Sincroniza a base de conhecimento (src/content/conhecimento/**/*.md) com o Supabase.
// Uso: npm run kb:sync   (lê OPENAI_API_KEY, SUPABASE_URL e SUPABASE_SECRET_KEY do .env.local)
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { chunkMarkdown, type KbChunk } from '../src/lib/agents/chunk';
import { createOpenAiLlm } from '../src/lib/agents/openai';
import { createSupabaseStore } from '../src/lib/agents/store';

const ROOT = join(import.meta.dirname, '..');
const DIR = join(ROOT, 'src', 'content', 'conhecimento');

const files = readdirSync(DIR, { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.md'))
  .map((f) => join(DIR, f));

const chunks: KbChunk[] = files.flatMap((f) => chunkMarkdown(relative(DIR, f).replaceAll('\\', '/'), readFileSync(f, 'utf8')));
const byHash = new Map(chunks.map((c) => [c.hash, c]));

const llm = createOpenAiLlm();
const store = createSupabaseStore();

const existing = new Set(await store.kbHashes());
const fresh = [...byHash.values()].filter((c) => !existing.has(c.hash));
const gone = [...existing].filter((h) => !byHash.has(h));

const rows = [];
for (const c of fresh) rows.push({ ...c, embedding: await llm.embed(c.content) });
await store.kbInsert(rows);
await store.kbDelete(gone);

console.log(`arquivos: ${files.length}, novos: ${fresh.length}, removidos: ${gone.length}, total: ${byHash.size}`);
