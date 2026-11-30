// Animações de entrada, contadores, título palavra a palavra e vídeos de fundo.
// Com "reduzir movimento": tudo aparece de imediato e os vídeos ficam só na imagem de capa.

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function formatNumber(n: number): string {
  return n.toLocaleString('pt-BR');
}

function runCounter(el: HTMLElement, instant: boolean): void {
  const target = Number(el.dataset.c);
  if (instant) { el.textContent = formatNumber(target); return; }
  const t0 = performance.now();
  const step = (now: number) => {
    const p = Math.min(1, (now - t0) / 2000);
    el.textContent = formatNumber(Math.round(target * (1 - Math.pow(1 - p, 3))));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function splitWords(root: HTMLElement): void {
  let i = 0;
  const walk = (node: Node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        (child.textContent ?? '').split(/(\s+)/).forEach((part) => {
          if (!part.trim()) { frag.append(part); return; }
          const s = document.createElement('span');
          s.className = 'w';
          s.style.animationDelay = `${0.25 + i++ * 0.08}s`;
          s.textContent = part;
          frag.append(s);
        });
        child.replaceWith(frag);
      } else {
        walk(child);
      }
    });
  };
  walk(root);
}

export function initReveal(): void {
  const instant = reduced();
  if (!instant) document.querySelectorAll<HTMLElement>('.split').forEach(splitWords);

  const items = document.querySelectorAll<HTMLElement>('.r');
  const reveal = (el: HTMLElement) => {
    el.classList.add('in');
    el.querySelectorAll<HTMLElement>('[data-c]').forEach((c) => runCounter(c, instant));
    el.dispatchEvent(new CustomEvent('pa:reveal'));
  };

  if (instant || !('IntersectionObserver' in window)) {
    items.forEach(reveal);
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        reveal(e.target as HTMLElement);
        io.unobserve(e.target);
      });
    }, { threshold: 0.2 });
    items.forEach((el) => io.observe(el));
  }

  document.querySelectorAll<HTMLVideoElement>('video[data-bg]').forEach((v) => {
    v.muted = true;
    if (instant) { v.removeAttribute('autoplay'); v.pause(); return; }
    v.play().catch(() => { /* navegador bloqueou: fica a imagem de capa */ });
  });
}
