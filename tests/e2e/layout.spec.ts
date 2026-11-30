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

  test('botão flutuante do WhatsApp aponta para o número oficial', async ({ page }) => {
    await page.goto('/');
    const href = await page.locator('a[data-wa="flutuante"]').getAttribute('href');
    expect(href?.startsWith('https://wa.me/5571999633980')).toBe(true);
  });

  test('demonstração fica fora do Google', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex,nofollow');
  });

  test('cartão de boas-vindas aparece e, fechado, não volta na mesma visita', async ({ page }) => {
    await page.goto('/');
    const card = page.locator('#welcome-card');
    await expect(card).toBeVisible({ timeout: 6000 });
    await page.getByRole('button', { name: 'Fechar mensagem' }).click();
    await expect(card).toBeHidden();
    await page.reload();
    await page.waitForTimeout(3500);
    await expect(card).toBeHidden();
  });
});
