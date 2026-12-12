import { expect, test, type Page } from '@playwright/test';
import { openTownTools, pinResidentOrder } from './town-tools';

const dialog = (page: Page) => page.getByRole('dialog');

test('a resident delivery funds a new district and its buildings survive reload', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/town');
  const pinned = await pinResidentOrder(page, 'The morning market');
  await pinned.getByRole('button', { name: 'Harvest 3 wheat' }).click();
  await pinned.getByRole('button', { name: 'Deliver order' }).click();
  await expect(
    page.getByText('Delivered to Bea!', { exact: false }),
  ).toBeVisible();

  await page.getByRole('button', { name: /Bakery, plot 3/ }).click();
  await dialog(page).getByRole('button', { name: 'Make bread' }).click();
  // Filling a second order also makes a first construction affordable after expansion.
  const tools = await openTownTools(page);
  await tools
    .getByRole('button', { name: 'Village board', exact: true })
    .click();
  const picnic = dialog(page)
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Orchard picnic' }) });
  await picnic.getByRole('button', { name: 'Take 44 coins' }).click();
  await expect(dialog(page).getByText(/Delivered to Ravi!/)).toBeVisible();
  await page.keyboard.press('Escape');
  await tools.getByRole('button', { name: 'Explore' }).click();
  await dialog(page)
    .getByRole('button', { name: /Claim district/ })
    .click();
  await expect(
    page.getByRole('region', { name: 'Clover Meadow interactive map' }),
  ).toBeVisible();
  await expect(page.getByText('Level 2', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('status').filter({ hasText: /Dairy farm/i }),
  ).toBeVisible();

  await tools.getByRole('button', { name: 'Build' }).click();
  await dialog(page)
    .getByRole('button', { name: 'Build Wheat field for 55 coins' })
    .click();
  await expect(
    page.getByRole('button', { name: /Wheat field, plot 1/ }),
  ).toHaveCount(1);
  await page.reload();
  await expect(
    page.getByRole('region', { name: 'Clover Meadow interactive map' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Wheat field, plot 1/ }),
  ).toHaveCount(1);

  await openTownTools(page);
  await tools.getByRole('button', { name: 'Explore' }).click();
  await dialog(page)
    .getByRole('button', { name: /^Riverbend / })
    .click();
  const bakery = page.getByRole('button', {
    name: /Bakery, plot 3, Ready to collect/,
  });
  await expect(bakery).toBeVisible({ timeout: 22000 });
  await bakery.click();
  await tools.getByRole('button', { name: 'Storage' }).click();
  await expect(
    dialog(page).getByRole('button', { name: /2 Bread Bakery/ }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test('a compact screen keeps the toolbar, settings and harvest reachable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/town');
  await expect(
    page.getByRole('heading', { name: 'Willowbrook' }),
  ).toBeVisible();
  const settings = page.getByRole('button', { name: 'Town settings' });
  const bounds = await settings.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(319);
  await settings.click();
  const sounds = dialog(page).getByRole('switch', { name: 'Game sounds' });
  await sounds.click();
  await expect(sounds).not.toBeChecked();
  const motion = dialog(page).getByRole('switch', { name: 'World animations' });
  await expect(motion).not.toBeChecked();
  const walkingSprite = page.locator('.wb-hero[data-actor="maya"] img').first();
  const playingAnimations = () =>
    walkingSprite.evaluate((sprite) => sprite.getAnimations().length);
  await expect.poll(playingAnimations).toBe(0);
  await motion.click();
  await expect.poll(playingAnimations).toBeGreaterThan(0);
  await dialog(page).getByRole('button', { name: 'Close panel' }).click();

  await expect(
    page.getByRole('button', { name: 'Town tools', exact: true }),
  ).toHaveAttribute('aria-expanded', 'false');
  await expect(
    page.getByRole('button', { name: 'Storage', exact: true }),
  ).toBeHidden();
  const wallet = page.locator('.wb-wallet');
  const level = page.getByRole('progressbar', { name: 'Town level progress' });
  await expect(wallet).toBeHidden();
  await expect(level).toBeHidden();
  const tools = await openTownTools(page);
  await expect(wallet).toBeVisible();
  await expect(level).toBeVisible();
  const pinned = await pinResidentOrder(page, 'The morning market');
  const fold = pinned.getByRole('button', { name: 'Resident order' });
  await fold.click();
  await expect(fold).toHaveAttribute('aria-expanded', 'false');
  await fold.click();
  await pinned.getByRole('button', { name: 'Harvest 3 wheat' }).click();
  await tools.getByRole('button', { name: 'Storage' }).click();
  await expect(
    dialog(page).getByRole('button', { name: /5 Wheat Wheat field/ }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tools.getByRole('button', { name: 'Storage' })).toBeFocused();
});
