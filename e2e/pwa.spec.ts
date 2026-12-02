import { test, expect } from '@playwright/test';

test('project-scoped app is installable and can solve and save a crystal after offline startup', async ({ page, context }) => {
  await page.goto('./');
  await expect(page.locator('[data-action=practice]')).toBeAttached();
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);

  const client = await context.newCDPSession(page);
  const { manifest, errors } = await client.send('Page.getAppManifest');
  expect(errors).toEqual([]);
  expect(manifest?.id).toBe('http://127.0.0.1:4181/blockmatte/');
  expect(manifest?.scope).toBe('http://127.0.0.1:4181/blockmatte/');
  expect(manifest?.startUrl).toBe('http://127.0.0.1:4181/blockmatte/');
  expect((await client.send('Page.getInstallabilityErrors')).installabilityErrors).toEqual([]);

  await context.setOffline(true);
  const offlineResponse = await page.reload();
  expect(offlineResponse?.fromServiceWorker()).toBe(true);
  await expect(page.locator('#world canvas')).toBeVisible();
  await page.keyboard.down('ArrowUp');
  try {
    await expect(page.locator('#world')).toHaveAttribute('data-screen', 'problem', { timeout: 30_000 });
  } finally {
    await page.keyboard.up('ArrowUp');
  }
  const story = await page.locator('#problem-description').textContent();
  const flowers = [...story!.matchAll(/\d+/g)].map(match => Number(match[0]));
  expect(flowers).toHaveLength(2);
  await page.locator('#answer').fill(String(flowers[0] + flowers[1]));
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-action=continue]')).toBeEnabled();
  await page.reload();
  await expect(page.locator('#world canvas')).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('blockmatte-save-v1')!));
  expect(saved.solved[0]).toEqual(['crystal-0']);
});
