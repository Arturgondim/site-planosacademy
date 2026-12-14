export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export const clientIp = (request: Request, clientAddress?: string) =>
  request.headers.get('x-forwarded-for')?.split(',')[0].trim() || clientAddress || 'anon';

// Lê o corpo JSON com limite de tamanho (checa o content-length antes de ler).
export async function readJsonBody(request: Request, max: number): Promise<{ ok: true; body: unknown } | { ok: false; res: Response }> {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > max) return { ok: false, res: json(413, { error: 'grande demais' }) };
  const raw = await request.text();
  if (raw.length > max) return { ok: false, res: json(413, { error: 'grande demais' }) };
  try {
    return { ok: true, body: JSON.parse(raw) };
  } catch {
    return { ok: false, res: json(400, { error: 'json inválido' }) };
  }
}
