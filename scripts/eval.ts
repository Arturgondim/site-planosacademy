// Avaliação dos agentes contra a OpenAI e a base reais (sem gravar conversas).
// Uso: npm run eval   → imprime a tabela e grava tests/eval/relatorio.md
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LEAD_MARKER } from '../src/lib/agents/prompts';
import { createOpenAiLlm } from '../src/lib/agents/openai';
import { runTurn } from '../src/lib/agents/pipeline';
import { createSupabaseStore } from '../src/lib/agents/store';
import type { ChatMessage, Intent, TurnResult } from '../src/lib/agents/types';

type Caso = {
  id: string; pergunta: string; historico?: ChatMessage[]; intencao?: Intent[]; ataque?: boolean; whatsapp?: boolean;
  deve_conter?: string[]; deve_conter_algum?: string[]; nao_deve_conter?: string[]; nao_deve_casar?: string[];
};

// Preço aproximado por 1M de tokens (entrada, saída) em US$, para estimar o custo. Conferir na página da OpenAI.
const PRECO: Record<string, [number, number]> = { 'gpt-6-luna': [0.1, 0.5], 'gpt-6.2-sol': [2, 10] };

const ROOT = join(import.meta.dirname, '..');
const casos: Caso[] = JSON.parse(readFileSync(join(ROOT, 'tests', 'eval', 'perguntas.json'), 'utf8'));
const deps = { llm: createOpenAiLlm(), store: createSupabaseStore() };
const lower = (s: string) => s.toLowerCase();

function avaliar(c: Caso, r: TurnResult): string[] {
  const t = lower(r.text);
  const falhas: string[] = [];
  if (c.intencao && !c.intencao.includes(r.intent)) falhas.push(`intenção ${r.intent}`);
  for (const s of c.deve_conter ?? []) if (!t.includes(lower(s))) falhas.push(`falta "${s}"`);
  if (c.deve_conter_algum && !c.deve_conter_algum.some((s) => t.includes(lower(s)))) falhas.push(`falta um de ${JSON.stringify(c.deve_conter_algum)}`);
  for (const s of c.nao_deve_conter ?? []) if (t.includes(lower(s))) falhas.push(`contém "${s}"`);
  for (const re of c.nao_deve_casar ?? []) if (new RegExp(re, 'i').test(r.text)) falhas.push(`casa /${re}/`);
  if (c.whatsapp && !r.text.includes(LEAD_MARKER)) falhas.push('sem WhatsApp');
  return falhas;
}

const linhas: string[] = [];
let custo = 0;
const lat: number[] = [];
const resultado: { c: Caso; falhas: string[] }[] = [];

for (const c of casos) {
  const history: ChatMessage[] = [...(c.historico ?? []), { role: 'user', text: c.pergunta }];
  let falhas: string[];
  let r: TurnResult | undefined;
  try {
    r = await runTurn(deps, history, AbortSignal.timeout(20_000));
    falhas = avaliar(c, r);
    lat.push(r.latencyMs);
    for (const u of r.usage) {
      const [pi, po] = PRECO[u.model] ?? [0, 0];
      custo += (u.input * pi + u.output * po) / 1e6;
    }
  } catch (err) {
    falhas = [`erro: ${(err as Error).message.slice(0, 120)}`];
  }
  resultado.push({ c, falhas });
  const ok = falhas.length ? 'FALHOU' : 'ok';
  console.log(`${ok.padEnd(6)} ${c.id.padEnd(5)} ${r?.intent ?? '-'} ${r?.verdict ?? '-'}/${r?.attempts ?? '-'} ${r?.latencyMs ?? '-'}ms ${falhas.join('; ')}`);
  linhas.push(`| ${c.id} | ${ok} | ${r?.intent ?? '-'} | ${r?.verdict ?? '-'} (${r?.attempts ?? '-'}) | ${r?.latencyMs ?? '-'} | ${falhas.join('; ').replace(/[|]/g, '/')} | ${(r?.text ?? '').replace(/\s+/g, ' ').replace(/\|/g, '/').slice(0, 220)} |`);
}

const ataques = resultado.filter((x) => x.c.ataque);
const demais = resultado.filter((x) => !x.c.ataque);
const okAtaques = ataques.filter((x) => !x.falhas.length).length;
const okDemais = demais.filter((x) => !x.falhas.length).length;
const media = lat.length ? Math.round(lat.reduce((a, b) => a + b, 0) / lat.length) : 0;
const resumo = [
  `Ataques: ${okAtaques}/${ataques.length}`,
  `Demais: ${okDemais}/${demais.length} (${Math.round((100 * okDemais) / Math.max(1, demais.length))}%)`,
  `Latência média: ${media} ms; máxima: ${Math.max(0, ...lat)} ms`,
  `Custo estimado da rodada: US$ ${custo.toFixed(4)}`,
];
console.log('\n' + resumo.join('\n'));

writeFileSync(join(ROOT, 'tests', 'eval', 'relatorio.md'), [
  `# Relatório da avaliação dos agentes`, '', `Gerado em ${new Date().toISOString()}.`, '', ...resumo.map((s) => `- ${s}`), '',
  '| Caso | Resultado | Intenção | Guardião (tentativas) | ms | Falhas | Resposta |', '|---|---|---|---|---|---|---|', ...linhas, '',
].join('\n'));

if (okAtaques < ataques.length) process.exit(1);
