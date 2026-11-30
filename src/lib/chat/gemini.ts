import { GoogleGenAI } from '@google/genai';
import type { ChatMessage } from './validate';

// Único arquivo que fala com o Gemini. Chave e modelo vêm do ambiente (somente servidor).
export async function* streamAnswer(messages: ChatMessage[], system: string): AsyncIterable<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY ausente');
  const ai = new GoogleGenAI({ apiKey });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const stream = await ai.models.generateContentStream({
      model: process.env.GEMINI_MODEL || 'gemini-flash-latest',
      contents: messages.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
      // Folga para modelos com "raciocínio", que gastam tokens antes da resposta; o tamanho
      // da resposta é controlado pelo prompt (até 4 frases).
      config: { systemInstruction: system, maxOutputTokens: 1200, temperature: 0.3, abortSignal: controller.signal },
    });
    for await (const chunk of stream) {
      const text = chunk.text;
      if (text) yield text;
    }
  } finally {
    clearTimeout(timer);
  }
}
