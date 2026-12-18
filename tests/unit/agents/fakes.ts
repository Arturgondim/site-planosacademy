import { vi } from 'vitest';
import type { Chunk, Llm, Usage } from '../../../src/lib/agents/types';
import type { Store } from '../../../src/lib/agents/store';

export const usage = (model = 'm'): Usage => ({ model, input: 1, output: 1 });

export function fakeLlm(over: Partial<Record<keyof Llm, any>> = {}) {
  return {
    text: vi.fn(async (o: any) => ({ text: 'resposta', usage: usage(o.model) })),
    json: vi.fn(async (o: any) => ({ data: {}, usage: usage(o.model) })),
    embed: vi.fn(async () => [0.1, 0.2]),
    ...over,
  } satisfies Llm;
}

export function fakeStore(over: Partial<Store> = {}): Store {
  return {
    match: vi.fn(async () => [] as Chunk[]),
    saveTurn: vi.fn(async () => {}),
    saveFailure: vi.fn(async () => {}),
    saveLead: vi.fn(async () => {}),
    kbHashes: vi.fn(async () => []),
    kbInsert: vi.fn(async () => {}),
    kbDelete: vi.fn(async () => {}),
    ...over,
  };
}

export const chunk = (id: string, content: string, collection: Chunk['collection'] = 'atendimento'): Chunk =>
  ({ id, collection, source: `${id}.md#S`, content });
