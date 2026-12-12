import { expect, test } from '@playwright/test';

test('preparing a board request tracks the neighbor through baking, reload and delivery', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/town');
  await page
    .getByRole('button', { name: 'Village board', exact: true })
    .click();
  const sheet = page.getByRole('dialog');
  const request = sheet.getByRole('article').filter({
    has: page.getByRole('heading', { name: 'Bread for the ferry' }),
  });
  await request.getByRole('button', { name: 'Visit bakery' }).click();
  await sheet.getByRole('button', { name: 'Make bread' }).click();

  const errand = page.getByRole('complementary', {
    name: 'Pinned resident order',
  });
  await expect(errand.getByRole('heading')).toHaveText('Bread for the ferry');
  await expect(errand).toContainText(/Bread ready in \d+s/);
  const bakery = page.getByRole('button', { name: /^Bakery, plot 3/ });
  await expect(bakery).toHaveAccessibleDescription(
    /For Iona Bread ready in \d+s/,
  );
  await page.reload();
  await expect(errand).toContainText('Iona · River cartographer');
  const collect = errand.getByRole('button', { name: 'Collect 2 bread' });
  await expect(collect).toBeVisible({ timeout: 22_000 });
  await expect(bakery).toHaveAccessibleDescription('For Iona');
  await bakery.locator('.wb-site-pin').click();
  await expect(
    page.getByRole('button', { name: /Meet Iona/ }),
  ).toHaveAccessibleDescription('Choose your payment');
  await errand.getByRole('button', { name: 'Take 60 coins' }).click();
  const boat = page.getByRole('dialog', { name: 'The lost landing' });
  await expect(boat).toContainText(/Delivered to Iona!.*60 coins/);
  await expect(
    boat.getByRole('button', { name: 'Board the ferry' }),
  ).toBeVisible();
  await page.reload();
  await expect(errand).toHaveCount(0);
  await expect(
    page.getByRole('complementary', { name: 'Village green story' }),
  ).toBeVisible();
});

test('switching back to the village green releases a prepared resident request across reload', async ({
  page,
}) => {
  await page.goto('/town');
  await page
    .getByRole('button', { name: 'Village board', exact: true })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Visit bakery' })
    .click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Close panel' })
    .click();
  await expect(
    page.getByRole('button', { name: /^Bakery, plot 3/ }),
  ).toHaveAccessibleDescription('For Iona');
  await page.getByRole('button', { name: 'Back to the village green' }).click();
  await page.reload();
  await expect(
    page.getByRole('complementary', { name: 'Village green story' }),
  ).toBeVisible();
  await expect(
    page.getByRole('complementary', { name: 'Pinned resident order' }),
  ).toHaveCount(0);
});
