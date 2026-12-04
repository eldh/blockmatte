import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test('arrow cluster gaps and padding block world taps without blocking arrows or the map', async ({ page, context }) => {
  await page.goto('./');
  await expect(page.locator('[data-action="move:up"]')).toBeAttached();
  const input = await page.evaluateHandle(() => {
    const received = { worldTaps: 0 };
    document.querySelector('#world canvas')!.addEventListener('pointerdown', () => received.worldTaps++);
    return received;
  });
  for (const [x, y] of [[91, 749], [64, 720], [24, 684], [182, 749], [91, 840]]) {
    await page.touchscreen.tap(x, y);
  }
  expect(await input.evaluate(value => value.worldTaps)).toBe(0);

  const client = await context.newCDPSession(page);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 91, y: 749, id: 1 }] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 260, y: 400, id: 1 }] });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  expect(await input.evaluate(value => value.worldTaps)).toBe(0);

  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 91, y: 695, id: 1 }] });
  try {
    await expect(page.locator('#world')).toHaveAttribute('data-screen', 'problem', { timeout: 30_000 });
  } finally {
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('#world')).toHaveAttribute('data-screen', 'play');
  await page.touchscreen.tap(260, 400);
  expect(await input.evaluate(value => value.worldTaps)).toBe(1);
});
