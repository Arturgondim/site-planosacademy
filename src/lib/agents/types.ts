import type { ChatMessage } from '../chat/validate';

export type { ChatMessage };

export type Collection = 'atendimento' | 'comercial';
export type Intent = 'atendimento' | 'comercial' | 'aluno' | 'fora_do_escopo' | 'falar_com_pessoa';
export type SpecialistName = 'atendimento' | 'comercial';
export type Usage = { model: string; input: number; output: number };
export type Chunk = { id: string; collection: Collection; source: string; content: string; similarity?: number };

export type TurnResult = {
  text: string;
  intent: Intent;
  agent: SpecialistName | 'fixo';
  chunkIds: string[];
  verdict: 'aprovado' | 'reprovado' | 'erro' | 'sem_revisao';
  attempts: number;
  usage: Usage[];
  latencyMs: number;
};

export interface Llm {
  text(o: { model: string; instructions: string; input: ChatMessage[] | string; maxTokens: number; signal?: AbortSignal }): Promise<{ text: string; usage: Usage }>;
  json<T>(o: { model: string; instructions: string; input: string; name: string; schema: Record<string, unknown>; maxTokens: number; reasoning?: 'none' | 'low' | 'medium' | 'high'; signal?: AbortSignal }): Promise<{ data: T; usage: Usage }>;
  embed(text: string, signal?: AbortSignal): Promise<number[]>;
}
