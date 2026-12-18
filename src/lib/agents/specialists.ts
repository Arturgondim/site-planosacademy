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

// Primeira pergunta da conversa: a busca começa junto com o Orquestrador, com o texto do próprio visitante,
// nas duas coleções; depois que o assunto é conhecido, pickFor fica só com as coleções do especialista.
const K_ALL = 12;

export async function retrieveAll(llm: Llm, store: Store, text: string, signal?: AbortSignal): Promise<Chunk[]> {
  const embedding = await llm.embed(text, signal);
  return store.match(embedding, ['atendimento', 'comercial'], K_ALL);
}

export function pickFor(chunks: Chunk[], agent: SpecialistName): Chunk[] {
  const allowed = collectionsFor(agent);
  return chunks.filter((c) => allowed.includes(c.collection)).slice(0, K);
}

// Atendimento usa o modelo rápido (respostas factuais e curtas, conferidas pelo Guardião);
// o Comercial, que conduz a pré-venda, usa o modelo principal.
const MODEL_FOR = {
  atendimento: () => ({ model: models().fast, reasoning: 'low' as const, maxTokens: 1000 }),
  comercial: () => ({ model: models().main, reasoning: undefined, maxTokens: 600 }),
};

export async function answer(
  llm: Llm, agent: SpecialistName, history: ChatMessage[], chunks: Chunk[], feedback?: string, signal?: AbortSignal,
): Promise<{ text: string; usage: Usage }> {
  const r = await llm.text({
    ...MODEL_FOR[agent](), instructions: specialistInstructions(agent, chunks, feedback),
    input: history.slice(-20), signal,
  });
  const text = r.text.trim();
  if (!text) throw new Error('resposta vazia do especialista');
  return { text, usage: r.usage };
}
