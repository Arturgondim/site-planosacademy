import type { ChatMessage } from '../chat/validate';

export type { ChatMessage };

export type Collection = 'atendimento' | 'comercial';
export type Intent = 'atendimento' | 'comercial' | 'aluno' | 'fora_do_escopo' | 'falar_com_pessoa';
export type SpecialistName = 'atendimento' | 'comercial';
export type Usage = { model: string; input: number; output: number };
export type Chunk = { id: string; collection: Collection; source: string; content: string; similarity?: number };

export type TurnResult = {
  text: string;
  intent: Intent | 'saudacao';
  agent: SpecialistName | 'fixo';
  chunkIds: string[];
  verdict: 'aprovado' | 'reprovado' | 'erro' | 'sem_revisao';
  attempts: number;
  usage: Usage[];
  latencyMs: number;
  // Milissegundos gastos em cada etapa (orquestrador, busca, especialista, guardiao), para achar gargalos.
  timings?: Record<string, number>;
};

export type Reasoning = 'none' | 'low' | 'medium' | 'high';

export interface Llm {
  text(o: { model: string; instructions: string; input: ChatMessage[] | string; maxTokens: number; reasoning?: Reasoning; signal?: AbortSignal }): Promise<{ text: string; usage: Usage }>;
  json<T>(o: { model: string; instructions: string; input: string; name: string; schema: Record<string, unknown>; maxTokens: number; reasoning?: Reasoning; signal?: AbortSignal }): Promise<{ data: T; usage: Usage }>;
  embed(text: string, signal?: AbortSignal): Promise<number[]>;
}
