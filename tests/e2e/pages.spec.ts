import { expect, test } from '@playwright/test';

test.describe('páginas internas', () => {
  test('Jornada do Líder: checkout, FAQ, garantia e sem módulos inventados', async ({ page }) => {
    await page.goto('/jornada-do-lider');
    await expect(page.locator('a[href="https://pay.herospark.com/jornada-do-lider-63707"]').first()).toBeVisible();
    await expect(page.locator('details')).toHaveCount(3);
    await expect(page.locator('body')).toContainText('7 dias');
    await expect(page.locator('body')).not.toContainText('Módulo 1');
    await page.route('**/api/chat', (r) => r.fulfill({ status: 200, contentType: 'text/plain; charset=utf-8', body: 'ok' }));
    await page.locator('[data-cta="jornada"]').first().click();
    const panel = page.getByRole('dialog', { name: 'Assistente Planos' });
    await expect(panel.locator('.msg.user').last()).toHaveText('Tenho dúvidas sobre a Jornada do Líder.');
  });

  for (const path of ['/', '/jornada-do-lider']) {
    test(`${path} não mostra preço da Jornada`, async ({ page }) => {
      await page.goto(path);
      const body = page.locator('body');
      await expect(body).not.toContainText('R$');
      await expect(body).not.toContainText('à vista');
      await expect(body).not.toContainText('Investimento');
    });
  }

  test('Privacidade cita OpenAI, Supabase, prazo de retenção e CNPJ, sem o antigo cartão de contato', async ({ page }) => {
    await page.goto('/privacidade');
    const body = page.locator('main');
    await expect(body).toContainText('OpenAI');
    await expect(body).toContainText('Supabase');
    await expect(body).toContainText('180 dias');
    await expect(body).not.toContainText('Cartão de contato');
    await expect(body).toContainText('52.100.659/0001-13');
    await expect(body).not.toContainText('Gemini');
  });

  test('Termos responde', async ({ page }) => {
    const res = await page.goto('/termos');
    expect(res?.status()).toBe(200);
    await expect(page.locator('h1')).toContainText('Termos');
  });

  test('endereços antigos redirecionam', async ({ page }) => {
    await page.goto('/jl');
    await expect(page).toHaveURL(/\/jornada-do-lider\/?$/);
    await page.goto('/paraempresas');
    await expect(page).toHaveURL(/localhost:4321\/?$/);
  });
});
