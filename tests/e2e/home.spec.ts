import { expect, test } from '@playwright/test';

test.describe('página inicial', () => {
  test('título do topo', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toHaveText('Líderes não nascem prontos. Eles são desenvolvidos.');
  });

  test('todas as seções existem', async ({ page }) => {
    await page.goto('/');
    for (const id of ['solucoes', 'metodo', 'sobre', 'cases', 'jornada', 'contato']) {
      await expect(page.locator(`#${id}`)).toHaveCount(1);
    }
  });

  test('três cartões de soluções', async ({ page }) => {
    await page.goto('/');
    const titles = page.locator('#solucoes .scard h3');
    await expect(titles).toHaveText(['Academia na sua Empresa', 'Jornada do Líder', 'Seminários e programas']);
  });

  test('não publica depoimentos inventados', async ({ page }) => {
    await page.goto('/');
    const body = page.locator('body');
    await expect(body).not.toContainText('A Jornada mudou a forma');
    await expect(body).not.toContainText('segunda-feira seguinte');
    await expect(body).toContainText('Washington Couto');
  });

  test('faixa da Jornada leva à página própria', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#jornada a[href="/jornada-do-lider"]').first()).toBeVisible();
  });

  test('contador chega a 20.000 ao rolar até os números', async ({ page }) => {
    await page.goto('/');
    const first = page.locator('.stat [data-c]').first();
    await first.scrollIntoViewIfNeeded();
    await expect(first).toHaveText('20.000', { timeout: 5000 });
  });

  test('botão principal do topo abre WhatsApp com mensagem da Academia', async ({ page }) => {
    await page.goto('/');
    const href = await page.locator('a[data-wa="topo"]').getAttribute('href');
    expect(new URL(href!).searchParams.get('text')).toBe('Olá! Gostaria de solicitar uma proposta da Planos Academy para a minha empresa.');
  });

  test('o site não chama a empresa só de "Academia"', async ({ page }) => {
    await page.goto('/');
    const text = (await page.locator('body').innerText()).replace(/Planos Academy|Academia na sua Empresa/gi, '');
    expect(text).not.toMatch(/\bAcademia\b/i);
  });
});
