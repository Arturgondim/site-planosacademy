import { expect, test } from '@playwright/test';

const viewports = [
  { name: '360x740', width: 360, height: 740 },
  { name: '390x844', width: 390, height: 844 },
];

for (const vp of viewports) {
  test.describe(`celular ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, isMobile: true, hasTouch: true });

    for (const path of ['/', '/jornada-do-lider', '/privacidade']) {
      test(`${path}: sem rolagem horizontal`, async ({ page }) => {
        await page.goto(path);
        await page.waitForTimeout(500);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(over).toBeLessThanOrEqual(0);
      });
    }

    test('menu vira botão e abre com Área do aluno', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('nav .dcta')).toBeHidden();
      const burger = page.getByRole('button', { name: 'Abrir menu' });
      await expect(burger).toBeVisible();
      await burger.click();
      await expect(page.locator('nav').getByRole('link', { name: 'Área do aluno' })).toBeVisible();
    });

    test('cartão do assistente não cobre o botão principal do topo', async ({ page }) => {
      await page.goto('/');
      await page.waitForTimeout(4500);
      const cta = page.locator('a[data-wa="topo"]');
      const b = await cta.boundingBox();
      const onTop = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('a[data-wa="topo"]') !== null, [b!.x + b!.width / 2, b!.y + b!.height / 2]);
      expect(onTop).toBe(true);
    });

    test('título do topo cabe na largura', async ({ page }) => {
      await page.goto('/');
      const box = await page.locator('h1').boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width);
    });

    test('chat ocupa a tela toda e o envio não fica coberto', async ({ page }) => {
      await page.goto('/');
      await page.locator('.fab.bot').click();
      const panel = page.getByRole('dialog', { name: 'Assistente Planos' });
      const pb = await panel.boundingBox();
      expect(Math.round(pb!.width)).toBe(vp.width);
      const send = await panel.getByRole('button', { name: 'Enviar' }).boundingBox();
      const topEl = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('.chat') !== null, [send!.x + send!.width / 2, send!.y + send!.height / 2]);
      expect(topEl).toBe(true);
    });
  });
}

test.describe('movimento reduzido', () => {
  test.use({ reducedMotion: 'reduce' });

  test('sem vídeo tocando e todo conteúdo visível', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(800);
    const paused = await page.$$eval('video', (vs) => vs.every((v) => (v as HTMLVideoElement).paused));
    expect(paused).toBe(true);
    const hidden = await page.$$eval('.r, .w', (els) => els.filter((e) => getComputedStyle(e).opacity !== '1').length);
    expect(hidden).toBe(0);
    await expect(page.locator('.stat [data-c]').first()).toHaveText('20.000');
  });

  test('lista de clientes não aparece duplicada', async ({ page }) => {
    await page.goto('/');
    const visible = await page.$$eval('.clients .track span', (els) => els.filter((e) => getComputedStyle(e).display !== 'none').length);
    expect(visible).toBe(6);
  });
});
