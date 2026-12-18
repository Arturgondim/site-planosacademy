import { expect, test, type Page } from '@playwright/test';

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
    await mockChat(page, { body: 'A Jornada custa 12x de R$ 146,10.' });
    await page.goto('/');
    await page.locator('.hero .chips').getByRole('button', { name: 'Quanto custa?' }).click();
    await expect(panel(page)).toBeVisible();
    await expect(panel(page).locator('.msg.user').last()).toHaveText('Quanto custa?');
    await expect(panel(page).locator('.msg.model').last()).toContainText('146,10');
  });

  test('campo fica desabilitado enquanto a resposta chega', async ({ page }) => {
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

  test('marcador abre o cartão de contato e monta a mensagem do WhatsApp', async ({ page }) => {
    await mockChat(page, { body: 'Claro! Me diga seu nome, empresa e nº de líderes. [[WHATSAPP]]' });
    await page.goto('/');
    await page.locator('.fab.bot').click();
    const input = panel(page).getByRole('textbox', { name: 'Sua mensagem' });
    await input.fill('Quero uma proposta');
    await input.press('Enter');
    await expect(panel(page).locator('.lead')).toBeVisible();
    await expect(panel(page)).not.toContainText('[[WHATSAPP]]');
    await panel(page).getByLabel('Nome').fill('José');
    await panel(page).getByLabel('Empresa').fill('Ação & Cia');
    await panel(page).getByLabel('Nº de líderes').fill('12');
    const href = await panel(page).getByRole('link', { name: 'Abrir WhatsApp' }).getAttribute('href');
    expect(new URL(href!).searchParams.get('text')).toBe(
      'Olá! Sou José, da Ação & Cia. Temos cerca de 12 líderes e gostaria de saber sobre a Planos Academy.',
    );
  });

  test('falha do servidor mostra alternativa pelo WhatsApp', async ({ page }) => {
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

  const openLeadCard = async (page: Page) => {
    await mockChat(page, { body: 'Claro! [[WHATSAPP]]' });
    await page.goto('/');
    await page.locator('.fab.bot').click();
    const input = panel(page).getByRole('textbox', { name: 'Sua mensagem' });
    await input.fill('Quero uma proposta');
    await input.press('Enter');
    await expect(panel(page).locator('.lead')).toBeVisible();
  };

  test('cartão de contato tem consentimento desmarcado por padrão', async ({ page }) => {
    await openLeadCard(page);
    const box = panel(page).getByLabel('Autorizo a Planos Academy a guardar esses dados para retornar meu contato.');
    await expect(box).not.toBeChecked();
  });

  test('com consentimento, registra o lead e segue para o WhatsApp', async ({ page }) => {
    const leads: any[] = [];
    await page.route('**/api/lead', async (route) => {
      leads.push(JSON.parse(route.request().postData() ?? '{}'));
      await route.fulfill({ status: 204 });
    });
    await openLeadCard(page);
    await panel(page).getByLabel('Nome').fill('José');
    await panel(page).getByLabel('Autorizo a Planos Academy a guardar esses dados para retornar meu contato.').check();
    const popup = page.waitForEvent('popup');
    await panel(page).getByRole('link', { name: 'Abrir WhatsApp' }).click();
    await (await popup).close();
    await expect.poll(() => leads.length).toBe(1);
    expect(leads[0]).toMatchObject({ consent: true, nome: 'José', empresa: '', lideres: '' });
    expect(leads[0].conversationId).toMatch(/^[0-9a-f-]{36}$/);
  });

  test('sem consentimento, não registra o lead', async ({ page }) => {
    const leads: any[] = [];
    await page.route('**/api/lead', async (route) => { leads.push(1); await route.fulfill({ status: 204 }); });
    await openLeadCard(page);
    await panel(page).getByLabel('Nome').fill('José');
    const popup = page.waitForEvent('popup');
    await panel(page).getByRole('link', { name: 'Abrir WhatsApp' }).click();
    await (await popup).close();
    await page.waitForTimeout(500);
    expect(leads.length).toBe(0);
  });

  test('abrir o painel acorda o servidor uma vez (/api/warm)', async ({ page }) => {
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
