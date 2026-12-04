import { test, expect, type Page } from '@playwright/test';
import type { GameWorld, WorldSnapshot } from '../src/types';

declare global {
  interface Window { world: GameWorld; interaction: string | null }
}

const snapshot = (page: Page) => page.evaluate(() => window.world.getSnapshot());

async function settle(page: Page) {
  let previous: WorldSnapshot | undefined;
  await expect.poll(async () => {
    const current = await snapshot(page);
    const distance = previous && current.frames > previous.frames ?
      Math.hypot(current.cameraX - previous.cameraX, current.cameraZ - previous.cameraZ) : Infinity;
    previous = current;
    return distance;
  }, { timeout: 30_000 }).toBeLessThan(0.005);
  return snapshot(page);
}

function projection(s: WorldSnapshot, width: number, height: number) {
  const aspect = width / height;
  const groundScale = Math.hypot(40, 26) / 40;
  const span = Math.min(Math.max(26, 18 / aspect), 63.8 / aspect, 63.8 / groundScale);
  return {
    x: width / 2 + (s.x - s.cameraX) * height / span,
    y: height / 2 + (s.z - s.cameraZ) / groundScale * height / span,
    pixelsPerUnit: height / span,
    groundScale,
  };
}

function expectVisible(s: WorldSnapshot, width: number, height: number) {
  const p = projection(s, width, height);
  const radius = 1.1 * p.pixelsPerUnit;
  const depth = radius / p.groundScale;
  const headroom = 4.4 * 26 / Math.hypot(40, 26) * p.pixelsPerUnit;
  expect(p.x - radius).toBeGreaterThan(0);
  expect(p.x + radius).toBeLessThan(width);
  expect(p.y - depth - headroom).toBeGreaterThan(0);
  expect(p.y + depth).toBeLessThan(height);
}

for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
  test.describe(`camera gestures at ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport, isMobile: true, hasTouch: true });
    test('swipes rubber-band without walking or hiding the avatar; cancelling and rotating preserve taps', async ({ page, context }) => {
      test.setTimeout(90_000);
      await page.goto('http://127.0.0.1:4182/e2e/fixtures/world.html');
      await page.waitForFunction(() => window.world?.getSnapshot().frames > 1);
      const client = await context.newCDPSession(page);
      const original = await settle(page);
      const start = { x: viewport.width / 2, y: viewport.height / 2, id: 1 };
      for (const [x, y] of [[20, 20], [viewport.width - 20, 20], [20, viewport.height - 20], [viewport.width - 20, viewport.height - 20]]) {
        const before = await snapshot(page);
        await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
        await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id: 1 }] });
        const dragged = await snapshot(page);
        expect(Math.hypot(dragged.cameraX - before.cameraX, dragged.cameraZ - before.cameraZ)).toBeGreaterThan(0.1);
        expectVisible(dragged, viewport.width, viewport.height);
        expect([dragged.x, dragged.z]).toEqual([original.x, original.z]);
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        const released = await settle(page);
        expect(Math.hypot(released.cameraX - dragged.cameraX, released.cameraZ - dragged.cameraZ)).toBeGreaterThan(0.01);
        expectVisible(released, viewport.width, viewport.height);
        expect([released.x, released.z]).toEqual([original.x, original.z]);
      }

      // A drag returning to its origin must not become a map tap on release.
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...start, x: start.x + 60 }] });
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [start] });
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      const returned = await settle(page);
      expect([returned.x, returned.z]).toEqual([original.x, original.z]);

      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...start, y: start.y + 70 }] });
      await client.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      const rotated = { width: viewport.height, height: viewport.width };
      await page.setViewportSize(rotated);
      const afterRotation = await settle(page);
      expectVisible(afterRotation, rotated.width, rotated.height);
      expect([afterRotation.x, afterRotation.z]).toEqual([original.x, original.z]);
      expect(await page.evaluate(() => window.interaction)).toBeNull();

      const p = projection(afterRotation, rotated.width, rotated.height);
      await page.touchscreen.tap(p.x + 1.5 * p.pixelsPerUnit, p.y);
      await expect.poll(async () => (await snapshot(page)).x, { timeout: 30_000 }).toBeGreaterThan(original.x + 0.5);
      expectVisible(await snapshot(page), rotated.width, rotated.height);
    });
  });
}
