import { test, expect, type Page } from '@playwright/test';
import { REGIONS, TOTAL_CHALLENGES } from '../src/regions';
import { getRegionLayout } from '../src/layouts';
import { generateProblem } from '../src/math';
import type { Progress } from '../src/types';

const ids = Array.from({ length: 6 }, (_, index) => `crystal-${index}`);
const seed = 1937;

async function activate(page: Page, action: string) {
  await page.locator(`[data-action="${action}"]`).focus();
  await page.keyboard.press('Enter');
}

async function solveFirstCrystal(page: Page, region: number) {
  const layout = getRegionLayout(region);
  const dx = layout.challenges[0].x - layout.spawn.x;
  const dz = layout.challenges[0].z - layout.spawn.z;
  const key = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : (dz > 0 ? 'ArrowDown' : 'ArrowUp');
  await page.keyboard.down(key);
  try {
    await expect(page.locator('#world')).toHaveAttribute('data-screen', 'problem', { timeout: 30_000 });
  } finally {
    await page.keyboard.up(key);
  }
  const problem = generateProblem(region, 0, seed);
  await expect(page.locator('#problem-description')).toHaveText(`${problem.title}. ${problem.prompt}`);
  await page.locator('#answer').fill(String(problem.answer).replace('.', ','));
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-action=continue]')).toBeEnabled();
}

test('an original eight-world save can travel onward, equip the new outfit and save a new crystal', async ({ page }) => {
  const legacy: Progress = {
    version: 1, seed, region: 7, skin: 'royal', sound: false,
    solved: Array.from({ length: 8 }, () => [...ids]), replays: Array(8).fill(null),
  };
  await page.addInitScript(save => {
    if (!localStorage.getItem('blockmatte-save-v1')) localStorage.setItem('blockmatte-save-v1', JSON.stringify(save));
  }, legacy);
  await page.goto('./');
  await activate(page, 'map');
  await expect(page.locator('[data-action="region:8"]')).toBeEnabled();
  await expect(page.locator('[data-action="region:9"]')).toBeDisabled();
  await activate(page, 'region:8');
  await activate(page, 'wardrobe');
  await activate(page, `skin:${REGIONS[8].skin}`);
  await page.keyboard.press('Escape');
  await solveFirstCrystal(page, 8);
  await page.reload();
  await expect(page.locator('[data-action=practice]')).toBeAttached();
  const saved: Progress = await page.evaluate(() => JSON.parse(localStorage.getItem('blockmatte-save-v1')!));
  expect(saved.region).toBe(8);
  expect(saved.skin).toBe(REGIONS[8].skin);
  expect(saved.solved.slice(0, 8)).toEqual(legacy.solved);
  expect(saved.solved[8]).toEqual(['crystal-0']);
  expect(saved.solved.slice(9).every(crystals => crystals.length === 0)).toBe(true);
});

test('only the fourteenth world earns the full finale and Enter stays in the completed world', async ({ page }) => {
  const final = REGIONS.length - 1;
  const save: Progress = {
    version: 1, seed, region: final, skin: REGIONS[final].skin, sound: false,
    solved: REGIONS.map((_, region) => region === final ? ids.slice(1) : [...ids]),
    replays: REGIONS.map(() => null),
  };
  await page.addInitScript(value => localStorage.setItem('blockmatte-save-v1', JSON.stringify(value)), save);
  await page.goto('./');
  await expect(page.locator('[data-action=practice]')).toBeAttached();
  await solveFirstCrystal(page, final);
  await page.keyboard.press('Enter');
  await expect(page.locator('#world')).toHaveAttribute('data-screen', 'celebration');
  await expect(page.getByRole('status')).toContainText(String(TOTAL_CHALLENGES));
  await page.keyboard.press('Enter');
  await expect(page.locator('#world')).toHaveAttribute('data-screen', 'play');
  const saved: Progress = await page.evaluate(() => JSON.parse(localStorage.getItem('blockmatte-save-v1')!));
  expect(saved.region).toBe(final);
  expect(saved.solved.flat()).toHaveLength(TOTAL_CHALLENGES);
  expect(saved.solved[final]).toEqual([...ids.slice(1), 'crystal-0']);
});
