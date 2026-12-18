import type { APIRoute } from 'astro';

export const prerender = false;

// Chamada pelo chat assim que o visitante abre o painel. Acorda o servidor (todas as rotas são uma só função)
// e já abre as conexões com a OpenAI e o Supabase, para a primeira pergunta não pagar esse tempo.
// Não envia chaves: os pedidos HEAD sem autenticação só estabelecem a conexão.
const MIN_INTERVAL_MS = 60_000;
let last = 0;

export const GET: APIRoute = async () => {
  const now = Date.now();
  if (now - last >= MIN_INTERVAL_MS) {
    last = now;
    const targets = ['https://api.openai.com/v1/models'];
    if (process.env.SUPABASE_URL) targets.push(`${process.env.SUPABASE_URL}/rest/v1/`);
    await Promise.allSettled(targets.map((u) => fetch(u, { method: 'HEAD', signal: AbortSignal.timeout(3_000) })));
  }
  return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
};
