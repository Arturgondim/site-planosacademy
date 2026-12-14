import { expect, test } from '@playwright/test';

test.describe('páginas internas', () => {
  test('Jornada do Líder: checkout, FAQ, garantia e sem módulos inventados', async ({ page }) => {
    await page.goto('/jornada-do-lider');
    await expect(page.locator('a[href="https://pay.herospark.com/jornada-do-lider-63707"]').first()).toBeVisible();
    await expect(page.locator('details')).toHaveCount(3);
    await expect(page.locator('body')).toContainText('7 dias');
    await expect(page.locator('body')).not.toContainText('Módulo 1');
    const wa = await page.locator('a[data-wa="jornada"]').first().getAttribute('href');
    expect(new URL(wa!).searchParams.get('text')).toBe('Olá! Tenho interesse na Jornada do Líder.');
  });

  test('Privacidade cita OpenAI, Supabase, prazos de retenção e CNPJ', async ({ page }) => {
    await page.goto('/privacidade');
    const body = page.locator('main');
    await expect(body).toContainText('OpenAI');
    await expect(body).toContainText('Supabase');
    await expect(body).toContainText('180 dias');
    await expect(body).toContainText('12 meses');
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
