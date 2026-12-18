import { expect, test, type Page } from '@playwright/test';
import { SITE } from '../../src/data/site';

const mockChat = (page: Page, handler: { status?: number; body?: string; delayMs?: number }) =>
  page.route('**/api/chat', async (route) => {
    if (handler.delayMs) await new Promise((r) => setTimeout(r, handler.delayMs));
    const status = handler.status ?? 200;
    await route.fulfill({
      status,
      contentType: status === 200 ? 'text/plain; charset=utf-8' : 'application/json',
      body: handler.body ?? (status === 200 ? 'ok' : JSON.stringify({ error: 'x' })),
    });
  });

const panel = (page: Page) => page.getByRole('dialog', { name: 'Assistente Planos' });

test.describe('assistente', () => {
  test('sugestão abre o painel e mostra pergunta e resposta', async ({ page }) => {
    test.skip(SITE.chatDemo, 'widget só visual: sem o agente');
    await mockChat(page, { body: 'A Jornada do Líder tem cerca de 20 horas.' });
    await page.goto('/');
    await page.locator('.hero .chips').getByRole('button', { name: 'Quanto custa?' }).click();
    await expect(panel(page)).toBeVisible();
    await expect(panel(page).locator('.msg.user').last()).toHaveText('Quanto custa?');
    await expect(panel(page).locator('.msg.model').last()).toContainText('20 horas');
  });

  test('campo fica desabilitado enquanto a resposta chega', async ({ page }) => {
    test.skip(SITE.chatDemo, 'widget só visual: sem o agente');
    await mockChat(page, { body: 'Resposta lenta', delayMs: 1500 });
    await page.goto('/');
    await page.locator('.fab.bot').click();
    const input = panel(page).getByRole('textbox', { name: 'Sua mensagem' });
    await input.fill('Olá');
    await input.press('Enter');
    await expect(input).toBeDisabled();
    await expect(panel(page).locator('.msg.model').last()).toContainText('Resposta lenta');
    await expect(input).toBeEnabled();
  });

  test('marcador mostra o botão do WhatsApp na própria mensagem, sem formulário', async ({ page }) => {
    test.skip(SITE.chatDemo, 'widget só visual: sem o agente');
    await mockChat(page, { body: 'Um consultor pode continuar com você pelo WhatsApp. [[WHATSAPP]]' });
    await page.goto('/');
    await page.locator('.fab.bot').click();
    const input = panel(page).getByRole('textbox', { name: 'Sua mensagem' });
    await input.fill('Quero uma proposta');
    await input.press('Enter');
    const last = panel(page).locator('.msg.model').last();
    await expect(last).toContainText('Um consultor pode continuar com você pelo WhatsApp.');
    await expect(panel(page)).not.toContainText('[[WHATSAPP]]');
    await expect(panel(page).locator('.lead, input[name="nome"]')).toHaveCount(0);
    const href = await last.getByRole('link', { name: 'Falar com um consultor no WhatsApp' }).getAttribute('href');
    expect(href!.startsWith('https://wa.me/5571999633980')).toBe(true);
    expect(new URL(href!).searchParams.get('text')).toBe('Olá! Vim pelo assistente do site da Planos Academy e gostaria de falar com um consultor.');
  });

  test('antes de conversar, o painel não tem nenhum link para o WhatsApp', async ({ page }) => {
    await page.goto('/');
    await page.locator('.fab.bot').click();
    await expect(panel(page)).toBeVisible();
    await expect(panel(page).locator('a[href*="wa.me"]')).toHaveCount(0);
  });

  test('falha do servidor mostra alternativa pelo WhatsApp', async ({ page }) => {
    test.skip(SITE.chatDemo, 'widget só visual: sem o agente');
    await mockChat(page, { status: 503 });
    await page.goto('/');
    await page.locator('.fab.bot').click();
    const input = panel(page).getByRole('textbox', { name: 'Sua mensagem' });
    await input.fill('Olá');
    await input.press('Enter');
    await expect(panel(page).locator('.msg.model').last()).toContainText('um consultor pode continuar com você pelo WhatsApp');
    await expect(panel(page).locator('.msg.model').last().locator('a[href^="https://wa.me/5571999633980"]')).toBeVisible();
  });

  test('resposta vazia mostra alternativa pelo WhatsApp, não uma falsa resposta', async ({ page }) => {
    test.skip(SITE.chatDemo, 'widget só visual: sem o agente');
    await mockChat(page, { body: '' });
    await page.goto('/');
    await page.locator('.fab.bot').click();
    const input = panel(page).getByRole('textbox', { name: 'Sua mensagem' });
    await input.fill('Olá');
    await input.press('Enter');
    const last = panel(page).locator('.msg.model').last();
    await expect(last).toContainText('um consultor pode continuar com você pelo WhatsApp');
    await expect(last.locator('a[href^="https://wa.me/5571999633980"]')).toBeVisible();
  });

  test('resposta longa (>1000) não quebra a pergunta seguinte', async ({ page }) => {
    test.skip(SITE.chatDemo, 'widget só visual: sem o agente');
    const bodies: string[] = [];
    await page.route('**/api/chat', async (route) => {
      bodies.push(route.request().postData() ?? '');
      await route.fulfill({ status: 200, contentType: 'text/plain; charset=utf-8', body: 'x'.repeat(2500) });
    });
    await page.goto('/');
    await page.locator('.fab.bot').click();
    const input = panel(page).getByRole('textbox', { name: 'Sua mensagem' });
    await input.fill('Primeira');
    await input.press('Enter');
    await expect(input).toBeEnabled();
    await input.fill('Segunda');
    await input.press('Enter');
    await expect.poll(() => bodies.length).toBe(2);
    const sent = JSON.parse(bodies[1]).messages as { role: string; text: string }[];
    expect(sent.every((m) => m.role === 'user' ? m.text.length <= 1000 : m.text.length <= 2000)).toBe(true);
  });

  test('limite de mensagens mostra aviso amigável', async ({ page }) => {
    test.skip(SITE.chatDemo, 'widget só visual: sem o agente');
    await mockChat(page, { status: 429 });
    await page.goto('/');
    await page.locator('.fab.bot').click();
    const input = panel(page).getByRole('textbox', { name: 'Sua mensagem' });
    await input.fill('Olá');
    await input.press('Enter');
    await expect(panel(page).locator('.msg.model').last()).toContainText('Muitas mensagens em pouco tempo');
  });

  test('painel abre sem mensagem pré-definida do assistente', async ({ page }) => {
    await page.goto('/');
    await page.locator('.fab.bot').click();
    await expect(panel(page)).toBeVisible();
    await expect(panel(page).locator('.msg.model')).toHaveCount(0);
  });

  test('painel mostra o aviso de privacidade com link', async ({ page }) => {
    await page.goto('/');
    await page.locator('.fab.bot').click();
    const notice = panel(page).locator('.privacy-notice');
    await expect(notice).toContainText('As conversas são guardadas por 180 dias para melhorar o atendimento. Não envie dados sensíveis.');
    await expect(notice.getByRole('link')).toHaveAttribute('href', '/privacidade');
  });

  test('envia o mesmo id de conversa e a página em mensagens seguidas', async ({ page }) => {
    test.skip(SITE.chatDemo, 'widget só visual: sem o agente');
    const bodies: any[] = [];
    await page.route('**/api/chat', async (route) => {
      bodies.push(JSON.parse(route.request().postData() ?? '{}'));
      await route.fulfill({ status: 200, contentType: 'text/plain; charset=utf-8', body: 'ok' });
    });
    await page.goto('/');
    await page.locator('.fab.bot').click();
    const input = panel(page).getByRole('textbox', { name: 'Sua mensagem' });
    await input.fill('Primeira');
    await input.press('Enter');
    await expect(input).toBeEnabled();
    await input.fill('Segunda');
    await input.press('Enter');
    await expect.poll(() => bodies.length).toBe(2);
    expect(bodies[0].conversationId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(bodies[1].conversationId).toBe(bodies[0].conversationId);
    expect(bodies[0].page).toBe('/');
  });

  test('abrir o painel acorda o servidor uma vez (/api/warm)', async ({ page }) => {
    test.skip(SITE.chatDemo, 'widget só visual: sem o agente');
    let warms = 0;
    await page.route('**/api/warm', async (route) => { warms++; await route.fulfill({ status: 204 }); });
    await page.goto('/');
    await page.locator('.fab.bot').click();
    await expect(panel(page)).toBeVisible();
    await expect.poll(() => warms).toBe(1);
    await panel(page).getByRole('button', { name: 'Fechar assistente' }).click();
    await page.locator('.fab.bot').click();
    await page.waitForTimeout(300);
    expect(warms).toBe(1);
  });

  test('resposta demorada mostra só os pontinhos, sem texto de espera', async ({ page }) => {
    test.skip(SITE.chatDemo, 'widget só visual: sem o agente');
    await mockChat(page, { body: 'Resposta', delayMs: 4000 });
    await page.goto('/');
    await page.locator('.fab.bot').click();
    const input = panel(page).getByRole('textbox', { name: 'Sua mensagem' });
    await input.fill('Olá');
    await input.press('Enter');
    const last = panel(page).locator('.msg.model').last();
    await expect(last.locator('.typing')).toBeVisible();
    await page.waitForTimeout(3000);
    await expect(last).toHaveText('');
    await expect(last).toHaveText('Resposta');
  });

  test('Esc fecha o painel', async ({ page }) => {
    await page.goto('/');
    await page.locator('.fab.bot').click();
    await expect(panel(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(panel(page)).toBeHidden();
  });
});

test.describe('widget de demonstração (v2, sem o agente)', () => {
  test.skip(!SITE.chatDemo, 'só quando o widget está em modo demonstração');

  test('botão do topo abre o widget, mostra a pergunta e o aviso, sem chamar o servidor', async ({ page }) => {
    const calls: string[] = [];
    page.on('request', (r) => { if (r.url().includes('/api/')) calls.push(r.url()); });
    await page.goto('/');
    await page.locator('[data-cta="topo"]').first().click();
    await expect(panel(page)).toBeVisible();
    await expect(panel(page).locator('.msg.user').last()).toHaveText('Quero a Planos Academy na minha empresa.');
    await expect(panel(page).locator('.msg.model').last()).toHaveText(SITE.chatDemoAnswer);
    await expect(panel(page).getByRole('textbox', { name: 'Sua mensagem' })).toBeEnabled();
    expect(calls).toEqual([]);
  });

  test('mensagem digitada também recebe o aviso, sem link para o WhatsApp', async ({ page }) => {
    await page.goto('/');
    await page.locator('.fab.bot').click();
    const input = panel(page).getByRole('textbox', { name: 'Sua mensagem' });
    await input.fill('Olá');
    await input.press('Enter');
    await expect(panel(page).locator('.msg.model').last()).toHaveText(SITE.chatDemoAnswer);
    await expect(panel(page).locator('a[href*="wa.me"]')).toHaveCount(0);
  });
});
