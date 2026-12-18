import { beforeEach, describe, expect, test, vi } from 'vitest';

type Call = { table?: string; op: string; args: any[] };
const fake = vi.hoisted(() => ({
  calls: [] as Call[],
  rpcResult: { data: [] as any[], error: null as any },
  insertError: null as any,
  selectData: [] as any[],
  created: [] as any[],
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: (...args: any[]) => {
    fake.created.push(args);
    return {
      rpc: async (...args: any[]) => { fake.calls.push({ op: 'rpc', args }); return fake.rpcResult; },
      from: (table: string) => ({
        upsert: async (...args: any[]) => { fake.calls.push({ table, op: 'upsert', args }); return { error: null }; },
        insert: async (...args: any[]) => { fake.calls.push({ table, op: 'insert', args }); return { error: fake.insertError }; },
        select: async (...args: any[]) => { fake.calls.push({ table, op: 'select', args }); return { data: fake.selectData, error: null }; },
        delete: () => ({
          in: async (...args: any[]) => { fake.calls.push({ table, op: 'delete.in', args }); return { error: null }; },
        }),
      }),
    };
  },
}));

import { createSupabaseStore } from '../../../src/lib/agents/store';
import type { TurnResult } from '../../../src/lib/agents/types';

const env = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SECRET_KEY: 'sb_secret_test' } as NodeJS.ProcessEnv;

beforeEach(() => {
  fake.calls.length = 0;
  fake.created.length = 0;
  fake.rpcResult = { data: [], error: null };
  fake.insertError = null;
  fake.selectData = [];
});

const result: TurnResult = {
  text: 'Resposta', intent: 'comercial', agent: 'comercial', chunkIds: ['c1', 'c2'], verdict: 'aprovado', attempts: 1,
  usage: [{ model: 'fast', input: 10, output: 5 }, { model: 'main', input: 100, output: 50 }, { model: 'fast', input: 20, output: 3 }],
  latencyMs: 1234,
  timings: { orquestrador: 900, busca: 300, especialista: 1500, guardiao: 800 },
};

describe('createSupabaseStore', () => {
  test('refuses to start without URL or secret key', () => {
    expect(() => createSupabaseStore({ SUPABASE_URL: 'x' })).toThrow();
    expect(() => createSupabaseStore({ SUPABASE_SECRET_KEY: 'x' })).toThrow();
  });

  test('creates the client without persisting sessions', () => {
    createSupabaseStore(env);
    expect(fake.created[0][0]).toBe('https://x.supabase.co');
    expect(fake.created[0][1]).toBe('sb_secret_test');
    expect(fake.created[0][2].auth.persistSession).toBe(false);
  });

  test('match() calls match_kb_chunks and maps rows to chunks', async () => {
    fake.rpcResult = { data: [{ id: 'a', collection: 'atendimento', source: 'f.md#S', content: 'txt', similarity: 0.8 }], error: null };
    const store = createSupabaseStore(env);
    const r = await store.match([0.1], ['comercial', 'atendimento'], 6);
    expect(fake.calls[0].args).toEqual(['match_kb_chunks', { query_embedding: [0.1], collections: ['comercial', 'atendimento'], match_count: 6 }]);
    expect(r).toEqual([{ id: 'a', collection: 'atendimento', source: 'f.md#S', content: 'txt', similarity: 0.8 }]);
  });

  test('match() rejects when the rpc fails', async () => {
    fake.rpcResult = { data: null as any, error: { message: 'paused' } };
    await expect(createSupabaseStore(env).match([0], ['atendimento'], 6)).rejects.toThrow('paused');
  });

  test('saveTurn() upserts the conversation and inserts the user and model messages', async () => {
    await createSupabaseStore(env).saveTurn({ conversationId: 'conv-1', channel: 'site', page: '/', userText: 'Pergunta', result });
    const up = fake.calls.find((c) => c.table === 'conversations')!;
    expect(up.op).toBe('upsert');
    expect(up.args[0]).toEqual({ id: 'conv-1', channel: 'site', page: '/' });
    expect(up.args[1]).toEqual({ onConflict: 'id', ignoreDuplicates: true });
    const ins = fake.calls.find((c) => c.table === 'messages')!;
    const [user, model] = ins.args[0];
    expect(user).toEqual({ conversation_id: 'conv-1', role: 'user', text: 'Pergunta' });
    expect(model).toEqual({
      conversation_id: 'conv-1', role: 'model', text: 'Resposta', intent: 'comercial', agent: 'comercial',
      chunk_ids: ['c1', 'c2'], verdict: 'aprovado', attempts: 1, models: ['fast', 'main'],
      tokens_in: 130, tokens_out: 58, latency_ms: 1234,
      timings: { orquestrador: 900, busca: 300, especialista: 1500, guardiao: 800 },
    });
  });

  test('saveFailure() records the visitor message and a failed turn with the error and the time spent', async () => {
    await createSupabaseStore(env).saveFailure({ conversationId: 'conv-2', channel: 'site', page: null, userText: 'Pergunta', error: 'This operation was aborted', latencyMs: 25000 });
    expect(fake.calls.find((c) => c.table === 'conversations')!.args[0]).toEqual({ id: 'conv-2', channel: 'site', page: null });
    const [user, model] = fake.calls.find((c) => c.table === 'messages')!.args[0];
    expect(user).toEqual({ conversation_id: 'conv-2', role: 'user', text: 'Pergunta' });
    expect(model).toEqual({ conversation_id: 'conv-2', role: 'model', text: '(falha: This operation was aborted)', verdict: 'falha', latency_ms: 25000 });
  });

  test('saveLead() inserts the lead with the consent text', async () => {
    await createSupabaseStore(env).saveLead({ conversationId: 'conv-1', nome: 'José', empresa: 'ACME', lideres: '12', consentText: 'Autorizo' });
    const ins = fake.calls.find((c) => c.table === 'leads')!;
    expect(ins.args[0]).toEqual({ conversation_id: 'conv-1', nome: 'José', empresa: 'ACME', lideres: '12', consent_text: 'Autorizo' });
  });

  test('saveLead() rejects when the insert fails', async () => {
    fake.insertError = { message: 'down' };
    await expect(createSupabaseStore(env).saveLead({ conversationId: null, nome: 'a', empresa: '', lideres: '', consentText: 'x' })).rejects.toThrow('down');
  });

  test('kb helpers list hashes, insert rows and delete by hash', async () => {
    fake.selectData = [{ hash: 'h1' }, { hash: 'h2' }];
    const store = createSupabaseStore(env);
    expect(await store.kbHashes()).toEqual(['h1', 'h2']);
    await store.kbInsert([{ hash: 'h3', collection: 'comercial', source: 's', content: 'c', embedding: [1] }]);
    expect(fake.calls.find((c) => c.table === 'kb_chunks' && c.op === 'insert')!.args[0]).toEqual([
      { hash: 'h3', collection: 'comercial', source: 's', content: 'c', embedding: [1] },
    ]);
    await store.kbDelete(['h1']);
    expect(fake.calls.find((c) => c.op === 'delete.in')!.args).toEqual(['hash', ['h1']]);
  });
});
