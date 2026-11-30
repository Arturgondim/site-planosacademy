import { track } from '@vercel/analytics';

export type WaOrigem = 'topo' | 'assistente' | 'flutuante' | 'chamada-final' | 'jornada' | 'menu';

// Eventos personalizados só contam no plano Pro da Vercel; no Hobby a chamada é ignorada.
export function trackWhatsApp(origem: WaOrigem): void {
  try {
    track('whatsapp_click', { origem });
  } catch {
    /* medição nunca pode quebrar o clique */
  }
}
