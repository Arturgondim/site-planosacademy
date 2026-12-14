import { models } from './openai';
import { specialistInstructions } from './prompts';
import type { Store } from './store';
import type { ChatMessage, Chunk, Collection, Llm, SpecialistName, Usage } from './types';

const K = 6;

export function collectionsFor(agent: SpecialistName): Collection[] {
  return agent === 'comercial' ? ['comercial', 'atendimento'] : ['atendimento'];
}

export async function retrieve(llm: Llm, store: Store, query: string, agent: SpecialistName, signal?: AbortSignal): Promise<Chunk[]> {
  const embedding = await llm.embed(query, signal);
  return store.match(embedding, collectionsFor(agent), K);
}

export async function answer(
  llm: Llm, agent: SpecialistName, history: ChatMessage[], chunks: Chunk[], feedback?: string, signal?: AbortSignal,
): Promise<{ text: string; usage: Usage }> {
  const r = await llm.text({
    model: models().main, instructions: specialistInstructions(agent, chunks, feedback),
    input: history.slice(-20), maxTokens: 1200, signal,
  });
  const text = r.text.trim();
  if (!text) throw new Error('resposta vazia do especialista');
  return { text, usage: r.usage };
}
