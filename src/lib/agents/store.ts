import { createClient } from '@supabase/supabase-js';
import type { Chunk, Collection, TurnResult } from './types';

// Único arquivo que fala com o Supabase. Usa a chave secreta: só no servidor e nos scripts.
export type TurnLog = { conversationId: string; channel: 'site'; page: string | null; userText: string; result: TurnResult };
export type FailureLog = { conversationId: string; channel: 'site'; page: string | null; userText: string; error: string; latencyMs: number };
export type LeadInput = { conversationId: string | null; nome: string; empresa: string; lideres: string; consentText: string };
export type KbRow = { hash: string; collection: Collection; source: string; content: string; embedding: number[] };

export interface Store {
  match(embedding: number[], collections: Collection[], k: number): Promise<Chunk[]>;
  saveTurn(log: TurnLog): Promise<void>;
  saveFailure(log: FailureLog): Promise<void>;
  saveLead(lead: LeadInput): Promise<void>;
  kbHashes(): Promise<string[]>;
  kbInsert(rows: KbRow[]): Promise<void>;
  kbDelete(hashes: string[]): Promise<void>;
}

const check = (r: { error: { message: string } | null }) => {
  if (r.error) throw new Error(r.error.message);
};

export function createSupabaseStore(env: NodeJS.ProcessEnv = process.env): Store {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) throw new Error('SUPABASE_URL ou SUPABASE_SECRET_KEY ausente');
  const db = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

  return {
    async match(embedding, collections, k) {
      const r = await db.rpc('match_kb_chunks', { query_embedding: embedding, collections, match_count: k });
      check(r);
      return (r.data as Chunk[]).map(({ id, collection, source, content, similarity }) => ({ id, collection, source, content, similarity }));
    },

    async saveTurn({ conversationId, channel, page, userText, result }) {
      check(await db.from('conversations').upsert({ id: conversationId, channel, page }, { onConflict: 'id', ignoreDuplicates: true }));
      const sum = (k: 'input' | 'output') => result.usage.reduce((n, u) => n + u[k], 0);
      check(await db.from('messages').insert([
        { conversation_id: conversationId, role: 'user', text: userText },
        {
          conversation_id: conversationId, role: 'model', text: result.text, intent: result.intent, agent: result.agent,
          chunk_ids: result.chunkIds, verdict: result.verdict, attempts: result.attempts,
          models: [...new Set(result.usage.map((u) => u.model))],
          tokens_in: sum('input'), tokens_out: sum('output'), latency_ms: result.latencyMs,
          timings: result.timings,
        },
      ]));
    },

    // Turno que falhou (erro ou tempo esgotado): guarda a pergunta e o motivo, sem dados das chaves.
    async saveFailure({ conversationId, channel, page, userText, error, latencyMs }) {
      check(await db.from('conversations').upsert({ id: conversationId, channel, page }, { onConflict: 'id', ignoreDuplicates: true }));
      check(await db.from('messages').insert([
        { conversation_id: conversationId, role: 'user', text: userText },
        { conversation_id: conversationId, role: 'model', text: `(falha: ${error.slice(0, 300)})`, verdict: 'falha', latency_ms: latencyMs },
      ]));
    },

    async saveLead({ conversationId, nome, empresa, lideres, consentText }) {
      check(await db.from('leads').insert({ conversation_id: conversationId, nome, empresa, lideres, consent_text: consentText }));
    },

    async kbHashes() {
      const r = await db.from('kb_chunks').select('hash');
      check(r);
      return (r.data as { hash: string }[]).map((x) => x.hash);
    },

    async kbInsert(rows) {
      if (rows.length) check(await db.from('kb_chunks').insert(rows));
    },

    async kbDelete(hashes) {
      if (hashes.length) check(await db.from('kb_chunks').delete().in('hash', hashes));
    },
  };
}
