import { expect, test } from '@playwright/test';

test.describe('layout comum', () => {
  test('menu leva a Área do aluno em nova aba', async ({ page }) => {
    await page.goto('/');
    const link = page.locator('nav').getByRole('link', { name: 'Área do aluno' }).first();
    await expect(link).toHaveAttribute('href', 'https://cursos.planos.academy/');
    await expect(link).toHaveAttribute('target', '_blank');
  });

  test('linha legal tem CNPJ e links de privacidade e termos', async ({ page }) => {
    await page.goto('/');
    const legal = page.locator('.legal');
    await expect(legal).toContainText('CNPJ 52.100.659/0001-13');
    await expect(legal.getByRole('link', { name: 'Política de privacidade' })).toHaveAttribute('href', '/privacidade');
    await expect(legal.getByRole('link', { name: 'Termos de uso' })).toHaveAttribute('href', '/termos');
  });

  test('demonstração fica fora do Google', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex,nofollow');
  });

  test('não há balão de boas-vindas nem botão flutuante do WhatsApp: só o do assistente', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(4500);
    await expect(page.locator('.float .chatcard')).toHaveCount(0);
    await expect(page.getByText('Quer desenvolver os líderes da sua empresa?')).toHaveCount(0);
    await expect(page.locator('.fab.bot')).toBeVisible();
    await expect(page.locator('.float a[href*="wa.me"]')).toHaveCount(0);
  });

  for (const path of ['/', '/jornada-do-lider', '/privacidade']) {
    test(`${path}: nenhum link direto para o WhatsApp antes de falar com o agente`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('a[href*="wa.me"]')).toHaveCount(0);
    });
  }
});
