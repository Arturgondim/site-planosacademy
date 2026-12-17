import { review } from './guardian';
import { classify } from './orchestrator';
import { ALUNO_ANSWER, OUT_OF_SCOPE_ANSWER, SAFE_ANSWER } from './prompts';
import { answer, retrieve } from './specialists';
import type { Store } from './store';
import type { ChatMessage, Llm, SpecialistName, TurnResult, Usage } from './types';

const MAX_ATTEMPTS = 2;

// Um turno do chat: Orquestrador → (resposta fixa | busca + especialista + Guardião).
// Falhas de busca ou do especialista sobem (o canal responde "indisponível");
// falha do Guardião nunca libera uma resposta não conferida.
export async function runTurn(
  deps: { llm: Llm; store: Store; now?: () => number },
  history: ChatMessage[],
  signal?: AbortSignal,
): Promise<TurnResult> {
  signal?.throwIfAborted();
  const now = deps.now ?? Date.now;
  const start = now();
  const usage: Usage[] = [];
  const lastUser = [...history].reverse().find((m) => m.role === 'user')?.text ?? '';

  const route = await classify(deps.llm, history, signal);
  usage.push(...route.usage);
  const done = (r: Omit<TurnResult, 'intent' | 'usage' | 'latencyMs'>): TurnResult => ({ ...r, intent: route.intent, usage, latencyMs: now() - start });

  if (route.intent === 'aluno') return done({ text: ALUNO_ANSWER, agent: 'fixo', chunkIds: [], verdict: 'sem_revisao', attempts: 0 });
  if (route.intent === 'fora_do_escopo') return done({ text: OUT_OF_SCOPE_ANSWER, agent: 'fixo', chunkIds: [], verdict: 'sem_revisao', attempts: 0 });

  const agent: SpecialistName = route.intent === 'comercial' || route.intent === 'falar_com_pessoa' ? 'comercial' : 'atendimento';
  const chunks = await retrieve(deps.llm, deps.store, route.query, agent, signal);
  const chunkIds = chunks.map((c) => c.id);

  let feedback: string | undefined;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const a = await answer(deps.llm, agent, history, chunks, feedback, signal);
    usage.push(a.usage);
    let v: Awaited<ReturnType<typeof review>>;
    try {
      v = await review(deps.llm, { question: lastUser, answer: a.text, chunks }, signal);
    } catch (err) {
      if (signal?.aborted) throw err;
      return done({ text: SAFE_ANSWER, agent, chunkIds, verdict: 'erro', attempts: attempt });
    }
    usage.push(v.usage);
    if (v.approved) return done({ text: a.text, agent, chunkIds, verdict: 'aprovado', attempts: attempt });
    feedback = v.reason;
  }
  return done({ text: SAFE_ANSWER, agent, chunkIds, verdict: 'reprovado', attempts: MAX_ATTEMPTS });
}
