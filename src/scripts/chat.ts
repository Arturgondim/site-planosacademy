import { SITE } from '../data/site';
import { whatsappUrl } from '../lib/whatsapp';

// Mesmo marcador definido no servidor (src/lib/agents/prompts.ts).
const LEAD_MARKER = '[[WHATSAPP]]';
const MAX_HISTORY = 20;
const MAX_MODEL_CHARS = 2000; // mesmo limite do servidor (src/lib/chat/validate.ts)

type Msg = { role: 'user' | 'model'; text: string };

// Id da conversa: o mesmo enquanto a aba estiver aberta (sessionStorage), para o servidor agrupar as mensagens.
function conversationId(): string {
  const KEY = 'pa-conv';
  try {
    const saved = sessionStorage.getItem(KEY);
    if (saved) return saved;
    const id = crypto.randomUUID();
    sessionStorage.setItem(KEY, id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

// Acorda o servidor quando o visitante abre o chat: enquanto ele digita, a função sobe e as conexões abrem.
const WARM_EVERY_MS = 4 * 60_000;
let lastWarm = 0;
function warmUp(): void {
  if (Date.now() - lastWarm < WARM_EVERY_MS) return;
  lastWarm = Date.now();
  fetch('/api/warm', { method: 'GET', cache: 'no-store' }).catch(() => {});
}

export function initChat(): void {
  const panel = document.getElementById('chat-panel');
  const list = document.getElementById('chat-list');
  const form = document.getElementById('chat-form') as HTMLFormElement | null;
  const input = document.getElementById('chat-input') as HTMLTextAreaElement | null;
  if (!panel || !list || !form || !input) return;
  const send = form.querySelector<HTMLButtonElement>('.send')!;

  const history: Msg[] = [];
  let busy = false;
  let opener: HTMLElement | null = null;

  const scrollDown = () => { list.scrollTop = list.scrollHeight; };

  const bubble = (role: Msg['role'], text = '') => {
    const el = document.createElement('div');
    el.className = `msg ${role}`;
    el.textContent = text;
    list.append(el);
    scrollDown();
    return el;
  };

  const waButton = (label = 'Falar com um consultor') => {
    const a = document.createElement('a');
    a.className = 'btn btn-p';
    a.href = whatsappUrl(SITE.waMessages.assistente);
    a.target = '_blank';
    a.rel = 'noopener';
    a.dataset.wa = 'assistente';
    a.textContent = label;
    return a;
  };

  const setBusy = (b: boolean) => {
    busy = b;
    input.disabled = b;
    send.disabled = b;
    if (!b) input.focus();
  };

  async function ask(text: string) {
    const q = text.trim().slice(0, 1000);
    if (!q || busy) return;
    bubble('user', q);
    history.push({ role: 'user', text: q });
    setBusy(true);
    const out = bubble('model');
    out.innerHTML = '<span class="typing" aria-label="digitando"><i></i><i></i><i></i></span>';

    // v2: só o visual do widget. Mostra um aviso fixo e não chama o servidor.
    if (SITE.chatDemo) {
      await new Promise((r) => setTimeout(r, 900));
      out.textContent = SITE.chatDemoAnswer;
      history.pop();
      setBusy(false);
      scrollDown();
      return;
    }

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: history.slice(-MAX_HISTORY), conversationId: conversationId(), page: location.pathname }),
      });
      if (res.status === 429) {
        out.textContent = 'Muitas mensagens em pouco tempo. Tente de novo em alguns minutos ou fale com um consultor:';
        out.append(document.createElement('br'), waButton());
        history.pop();
        return;
      }
      if (!res.ok || !res.body) throw new Error(String(res.status));

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let full = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        full += decoder.decode(value, { stream: true });
        out.textContent = full.replace(LEAD_MARKER, '').replace(/\[\[?W?H?A?T?S?A?P?P?\]?$/, '').trimEnd();
        scrollDown();
      }
      full += decoder.decode();
      const wantsLead = full.includes(LEAD_MARKER);
      const clean = full.split(LEAD_MARKER).join('').trim();
      if (!clean) throw new Error('resposta vazia');
      out.textContent = clean;
      history.push({ role: 'model', text: clean.slice(0, MAX_MODEL_CHARS) });
      // O WhatsApp só aparece quando o agente encaminha para o consultor, dentro da própria mensagem.
      if (wantsLead) out.append(document.createElement('br'), waButton('Falar com um consultor no WhatsApp'));
    } catch {
      out.textContent = 'Desculpe, não consegui concluir a resposta agora, mas um consultor pode continuar com você pelo WhatsApp:';
      out.append(document.createElement('br'), waButton('Continuar no WhatsApp'));
      history.pop();
    } finally {
      setBusy(false);
      scrollDown();
    }
  }

  const open = (question?: string) => {
    panel.hidden = false;
    if (!SITE.chatDemo) warmUp();
    document.dispatchEvent(new CustomEvent('pa:chat-open'));
    if (question) ask(question);
    else input.focus();
  };
  const close = () => {
    panel.hidden = true;
    opener?.focus();
  };

  document.addEventListener('click', (e) => {
    const t = (e.target as Element).closest<HTMLElement>('[data-open-chat]');
    if (!t) return;
    e.preventDefault();
    opener = t;
    open(t.dataset.q);
  });
  panel.querySelector('.close')!.addEventListener('click', close);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) close(); });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = input.value;
    input.value = '';
    ask(v);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
  });
}
