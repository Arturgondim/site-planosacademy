// Limite simples em memória (por instância). Suficiente para a demonstração;
// o teto de gasto na conta do Gemini é a proteção definitiva.
export function createRateLimiter(opts: { limit: number; windowMs: number; now?: () => number }) {
  const now = opts.now ?? Date.now;
  const hits = new Map<string, number[]>();

  return {
    hit(key: string): boolean {
      const t = now();
      const recent = (hits.get(key) ?? []).filter((ts) => t - ts < opts.windowMs);
      if (recent.length >= opts.limit) {
        hits.set(key, recent);
        return false;
      }
      recent.push(t);
      hits.set(key, recent);
      if (hits.size > 5000) {
        for (const [k, v] of hits) if (!v.some((ts) => t - ts < opts.windowMs)) hits.delete(k);
      }
      return true;
    },
  };
}
