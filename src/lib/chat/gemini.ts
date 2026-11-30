import { GoogleGenAI } from '@google/genai';
import type { ChatMessage } from './validate';

// Modelo reserva, usado quando o principal falha antes de responder (ex.: "alta demanda" no plano gratuito).
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

// Único arquivo que fala com o Gemini. Chave e modelo vêm do ambiente (somente servidor).
export async function* streamAnswer(messages: ChatMessage[], system: string): AsyncIterable<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY ausente');
  const ai = new GoogleGenAI({ apiKey });
  const primary = process.env.GEMINI_MODEL || 'gemini-3.6-flash';
  const models = primary === FALLBACK_MODEL ? [primary] : [primary, FALLBACK_MODEL];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    for (let i = 0; i < models.length; i++) {
      let started = false;
      try {
        const stream = await ai.models.generateContentStream({
          model: models[i],
          contents: messages.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
          // Folga para modelos com "raciocínio", que gastam tokens antes da resposta; o tamanho
          // da resposta é controlado pelo prompt (até 4 frases).
          config: { systemInstruction: system, maxOutputTokens: 1200, temperature: 0.3, abortSignal: controller.signal },
        });
        for await (const chunk of stream) {
          const text = chunk.text;
          if (text) { started = true; yield text; }
        }
        return;
      } catch (err) {
        // Depois de começar a responder não dá para trocar de modelo; o último modelo também propaga.
        if (started || i === models.length - 1 || controller.signal.aborted) throw err;
        console.error(`[chat] modelo ${models[i]} falhou, tentando ${models[i + 1]}:`, (err as Error)?.message?.slice(0, 200));
      }
    }
  } finally {
    clearTimeout(timer);
  }
}
