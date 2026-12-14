import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

const root = join(__dirname, '..', '..');

function headersFor(source: string): Record<string, string> {
  const cfg = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
  const rule = cfg.headers.find((h: { source: string }) => h.source === source);
  return Object.fromEntries(rule.headers.map((h: { key: string; value: string }) => [h.key, h.value]));
}

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

describe('cabeçalhos de segurança (vercel.json)', () => {
  const h = headersFor('/(.*)');
  test('proteções básicas', () => {
    expect(h['X-Content-Type-Options']).toBe('nosniff');
    expect(h['X-Frame-Options']).toBe('DENY');
    expect(h['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(h['Permissions-Policy']).toBe('camera=(), microphone=(), geolocation=()');
    expect(h['Strict-Transport-Security']).toBe('max-age=63072000; includeSubDomains');
  });
  test('CSP restringe scripts à própria origem e libera só fontes e vídeos usados', () => {
    const csp = h['Content-Security-Policy'];
    expect(csp).toContain("default-src 'self'");
    expect(csp).toMatch(/script-src 'self'(;| [^;]*;)/);
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-eval'/);
    expect(csp).toContain('https://fonts.googleapis.com');
    expect(csp).toContain('https://fonts.gstatic.com');
    expect(csp).toContain('https://assets.mixkit.co');
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
  });
});

describe('as chaves do servidor nunca vão para o navegador', () => {
  test('nenhum arquivo estático do build menciona as chaves ou as APIs do servidor', () => {
    const files = walk(join(root, '.vercel', 'output', 'static')).filter((f) => /\.(js|html|css)$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const txt = readFileSync(f, 'utf8');
      for (const s of ['OPENAI_API_KEY', 'SUPABASE_SECRET_KEY', 'sb_secret_', 'api.openai.com', 'supabase.co', 'GEMINI_API_KEY']) expect(txt, f).not.toContain(s);
    }
  });
  test('nenhuma variável pública expõe a OpenAI ou o Supabase', () => {
    const src = walk(join(root, 'src')).map((f) => readFileSync(f, 'utf8')).join('\n');
    expect(src).not.toMatch(/PUBLIC_(OPENAI|SUPABASE|GEMINI)/);
  });
});

describe('scripts inline (precisam de hash na CSP)', () => {
  test('páginas do build não têm <script> inline sem src', () => {
    const htmls = walk(join(root, '.vercel', 'output', 'static')).filter((f) => f.endsWith('.html'));
    for (const f of htmls) {
      const inline = [...readFileSync(f, 'utf8').matchAll(/<script(?![^>]*\bsrc=)[^>]*>/g)];
      expect(inline.length, f).toBe(0);
    }
  });
});
