import { review } from './guardian';
import { classify } from './orchestrator';
import { isGreeting } from './greeting';
import { ALUNO_ANSWER, GREETING_ANSWER, OUT_OF_SCOPE_ANSWER, SAFE_ANSWER } from './prompts';
import { answer, pickFor, retrieve, retrieveAll } from './specialists';
import type { Store } from './store';
import type { ChatMessage, Llm, SpecialistName, TurnResult, Usage } from './types';

const MAX_ATTEMPTS = 2;

// Um turno do chat: Orquestrador (com a busca em paralelo na primeira pergunta) → (resposta fixa | especialista + Guardião).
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
  const timings = { orquestrador: 0, busca: 0, especialista: 0, guardiao: 0 };
  const timed = async <T>(stage: keyof typeof timings, f: () => Promise<T>): Promise<T> => {
    const t0 = performance.now();
    try { return await f(); } finally { timings[stage] += Math.round(performance.now() - t0); }
  };
  const lastUser = [...history].reverse().find((m) => m.role === 'user')?.text ?? '';
  if (isGreeting(lastUser)) {
    return { text: GREETING_ANSWER, intent: 'saudacao', agent: 'fixo', chunkIds: [], verdict: 'sem_revisao', attempts: 0, usage, latencyMs: now() - start, timings };
  }

  // Na primeira pergunta, o texto do visitante já serve para a busca: ela roda junto com o Orquestrador.
  // Nas seguintes ("e quanto custa?"), a busca espera a pergunta reescrita pelo Orquestrador.
  const firstQuestion = history.filter((m) => m.role === 'user').length === 1;
  const early = firstQuestion ? timed('busca', () => retrieveAll(deps.llm, deps.store, lastUser, signal)) : null;
  early?.catch(() => {}); // a falha é tratada quando (e se) o resultado for usado

  const route = await timed('orquestrador', () => classify(deps.llm, history, signal));
  usage.push(...route.usage);
  const done = (r: Omit<TurnResult, 'intent' | 'usage' | 'latencyMs' | 'timings'>): TurnResult =>
    ({ ...r, intent: route.intent, usage, latencyMs: now() - start, timings });

  if (route.intent === 'aluno') return done({ text: ALUNO_ANSWER, agent: 'fixo', chunkIds: [], verdict: 'sem_revisao', attempts: 0 });
  if (route.intent === 'fora_do_escopo') return done({ text: OUT_OF_SCOPE_ANSWER, agent: 'fixo', chunkIds: [], verdict: 'sem_revisao', attempts: 0 });

  const agent: SpecialistName = route.intent === 'comercial' || route.intent === 'falar_com_pessoa' ? 'comercial' : 'atendimento';
  const chunks = early
    ? pickFor(await early, agent)
    : await timed('busca', () => retrieve(deps.llm, deps.store, route.query, agent, signal));
  const chunkIds = chunks.map((c) => c.id);

  let feedback: string | undefined;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const a = await timed('especialista', () => answer(deps.llm, agent, history, chunks, feedback, signal));
    usage.push(a.usage);
    let v: Awaited<ReturnType<typeof review>>;
    try {
      v = await timed('guardiao', () => review(deps.llm, { question: lastUser, answer: a.text, chunks, conversation: history.slice(0, -1) }, signal));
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
