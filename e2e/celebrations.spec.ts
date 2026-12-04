import { test, expect } from '@playwright/test';
import type { Progress } from '../src/types';
import { generateProblem } from '../src/math';
import { REGIONS } from '../src/regions';

for (const replay of [false, true]) {
  test(`${replay ? 'replayed' : 'first-time'} area completion keeps explanations and can advance immediately`, async ({ page }) => {
    // Resume a saved round with one crystal left; solve that crystal through the real controls.
    const allIds = Array.from({ length: 6 }, (_, index) => `crystal-${index}`);
    const save: Progress = {
      version: 1, seed: 77, region: 0, skin: 'explorer', sound: false,
      solved: REGIONS.map((_, region) => replay ? [...allIds] : region === 0 ? allIds.slice(1) : []),
      replays: REGIONS.map((_, region) => replay && region === 0 ? { seed: 88, solved: allIds.slice(1) } : null),
    };
    await page.addInitScript(value => localStorage.setItem('blockmatte-save-v1', JSON.stringify(value)), save);
    await page.goto('./');
    await expect(page.locator('[data-action=practice]')).toBeAttached();
    await page.keyboard.down('ArrowUp');
    try {
      await expect(page.locator('#world')).toHaveAttribute('data-screen', 'problem', { timeout: 30_000 });
    } finally {
      await page.keyboard.up('ArrowUp');
    }
    await page.locator('#answer').fill('-1');
    await page.keyboard.press('Enter');
    await expect(page.locator('#answer')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('[data-action=continue]')).toHaveCount(0);

    const story = await page.locator('#problem-description').textContent();
    const [a, b] = [...story!.matchAll(/\d+/g)].map(match => Number(match[0]));
    await page.locator('#answer').fill(String(a + b));
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-action=continue]')).toBeEnabled();
    await expect(page.getByRole('status')).toContainText(generateProblem(0, 0, replay ? 88 : 77).explanation);
    await expect(page.locator('#world')).toHaveAttribute('data-screen', 'problem');

    await page.keyboard.press('Enter');
    await expect(page.locator('#world')).toHaveAttribute('data-screen', 'celebration');
    await expect(page.locator('[data-action=next]')).toBeEnabled();
    await page.keyboard.press('Enter');
    await expect(page.locator('#world')).toHaveAttribute('data-screen', 'play');
    const saved: Progress = await page.evaluate(() => JSON.parse(localStorage.getItem('blockmatte-save-v1')!));
    expect(saved.region).toBe(1);
    expect(saved.skin).toBe('explorer');
    if (replay) {
      expect(saved.solved).toEqual(save.solved);
      expect(saved.replays[0]!.solved).toEqual([...allIds.slice(1), 'crystal-0']);
    } else {
      expect(saved.solved[0]).toEqual([...allIds.slice(1), 'crystal-0']);
      expect(saved.solved.slice(1)).toEqual(save.solved.slice(1));
    }
  });
}
