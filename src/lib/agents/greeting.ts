// Mensagem que é só um cumprimento ("olá", "oi, tudo bem?", "bom dia"): responde na hora, sem chamar a IA.
const START = new Set(['oi', 'oii', 'oie', 'ola', 'olaa', 'hello', 'hi', 'hey', 'opa', 'salve', 'bom', 'boa', 'e']);
const WORDS = new Set([...START, 'dia', 'tarde', 'noite', 'ai', 'tudo', 'td', 'bem', 'beleza', 'blz', 'tranquilo', 'como', 'vai', 'voce', 'vc']);

export function isGreeting(text: string): boolean {
  const words = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
  return words.length > 0 && words.length <= 6 && START.has(words[0]) && words.every((w) => WORDS.has(w));
}
