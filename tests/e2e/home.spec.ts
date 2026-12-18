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

  for (const [cta, q] of [
    ['topo', 'Quero a Planos Academy na minha empresa.'],
    ['menu', 'Quero falar com um consultor.'],
    ['chamada-final', 'Quero uma proposta para a minha empresa.'],
  ]) {
    test(`botão "${cta}" abre o assistente com a pergunta certa`, async ({ page }) => {
      await page.route('**/api/chat', (r) => r.fulfill({ status: 200, contentType: 'text/plain; charset=utf-8', body: 'ok' }));
      await page.goto('/');
      await page.locator(`[data-cta="${cta}"]:visible`).first().click();
      const panel = page.getByRole('dialog', { name: 'Assistente Planos' });
      await expect(panel).toBeVisible();
      await expect(panel.locator('.msg.user').last()).toHaveText(q);
    });
  }

  test('o site não chama a empresa só de "Academia"', async ({ page }) => {
    await page.goto('/');
    const text = (await page.locator('body').innerText()).replace(/Planos Academy|Academia na sua Empresa/gi, '');
    expect(text).not.toMatch(/\bAcademia\b/i);
  });
});
