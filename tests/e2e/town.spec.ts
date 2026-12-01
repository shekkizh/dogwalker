import { expect, test, type Page } from '@playwright/test';

const dialog = (page: Page) => page.getByRole('dialog');
const tools = (page: Page) =>
  page.getByRole('navigation', { name: 'Town tools' });

test('a resident delivery funds a new district and its buildings survive reload', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  const pinned = page.getByRole('complementary', {
    name: 'Pinned resident order',
  });
  await pinned.getByRole('button', { name: 'Visit wheat field' }).click();
  await dialog(page).getByRole('button', { name: 'Collect 3 wheat' }).click();
  await pinned.getByRole('button', { name: 'Deliver order' }).click();
  await expect(
    page.getByText('Delivered to Maya!', { exact: false }),
  ).toBeVisible();

  await page.getByRole('button', { name: /Bakery, plot 3/ }).click();
  await dialog(page).getByRole('button', { name: 'Make bread' }).click();
  // Filling a second order also makes a first construction affordable after expansion.
  await tools(page)
    .getByRole('button', { name: /Orders/ })
    .click();
  const picnic = dialog(page)
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'Orchard picnic' }) });
  await picnic.getByRole('button', { name: 'Deliver order' }).click();
  await page.keyboard.press('Escape');
  await tools(page).getByRole('button', { name: 'Explore' }).click();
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

  await tools(page).getByRole('button', { name: 'Build' }).click();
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

  await tools(page).getByRole('button', { name: 'Explore' }).click();
  await dialog(page)
    .getByRole('button', { name: /^Riverbend / })
    .click();
  const bakery = page.getByRole('button', {
    name: /Bakery, plot 3, Ready to collect/,
  });
  await expect(bakery).toBeVisible({ timeout: 22000 });
  await bakery.click();
  await dialog(page).getByRole('button', { name: 'Collect 2 bread' }).click();
  await tools(page).getByRole('button', { name: 'Storage' }).click();
  await expect(
    dialog(page).getByRole('button', { name: /Bread, 2 in stock/ }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test('a compact screen keeps the toolbar, settings and harvest reachable', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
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
  await expect(page.locator('.wb-promenade')).toHaveCSS(
    'animation-name',
    'none',
  );
  await motion.click();
  await expect(page.locator('.wb-promenade')).toHaveCSS(
    'animation-name',
    'wb-promenade',
  );
  await dialog(page).getByRole('button', { name: 'Close panel' }).click();

  await page.getByRole('button', { name: 'Resident order' }).click();
  await page.getByRole('button', { name: 'Visit wheat field' }).click();
  await dialog(page).getByRole('button', { name: 'Collect 3 wheat' }).click();
  await tools(page).getByRole('button', { name: 'Storage' }).click();
  await expect(
    dialog(page).getByRole('button', { name: /Wheat, 5 in stock/ }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(
    tools(page).getByRole('button', { name: 'Storage' }),
  ).toBeFocused();
});

test('a player can leave the town for a 3D walk and return with town progress', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'Visit wheat field' }).click();
  await dialog(page).getByRole('button', { name: 'Collect 3 wheat' }).click();
  await tools(page).getByRole('button', { name: 'Explore' }).click();
  await dialog(page)
    .getByRole('link', { name: /Walk with Maya/ })
    .click();
  await expect(page).toHaveURL(/\/walk$/);
  await page.getByRole('link', { name: /← Willowbrook/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await tools(page).getByRole('button', { name: 'Storage' }).click();
  await expect(
    dialog(page).getByRole('button', { name: /Wheat, 5 in stock/ }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
