import { expect, test } from '@playwright/test';
import { openTownTools } from './town-tools';

test('a board delivery saves Iona’s passage for another day and her chart for later reading', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const sheet = page.getByRole('dialog');
  await page.getByRole('button', { name: /Bakery, plot 3/ }).click();
  await sheet.getByRole('button', { name: 'Make bread' }).click();
  await page
    .getByRole('button', { name: 'Bakery, plot 3, Ready to collect' })
    .click({ timeout: 30000 });
  await expect(page.getByText(/\+2 bread/).first()).toBeVisible();

  await page
    .getByRole('button', { name: 'Meet Ravi · Orchard picnic' })
    .click();
  const pinned = page.getByRole('complementary', {
    name: 'Pinned resident order',
  });
  await expect(
    pinned.getByRole('heading', { name: 'Orchard picnic' }),
  ).toBeVisible();
  const tools = await openTownTools(page);
  await tools.getByRole('button', { name: 'Village board' }).click();
  const order = sheet.getByRole('article').filter({
    has: page.getByRole('heading', { name: 'Bread for the ferry' }),
  });
  await order.getByRole('button', { name: 'Take 60 coins' }).click();
  const ferry = page.getByRole('dialog', { name: 'The lost landing' });
  await expect(
    ferry.getByRole('button', { name: 'Board the ferry' }),
  ).toBeVisible();
  await ferry.getByRole('button', { name: 'Sail another day' }).click();
  await expect(
    page.getByRole('dialog', { name: 'Village board' }),
  ).toBeVisible();
  await sheet.getByRole('button', { name: 'Close panel' }).click();
  await expect(
    pinned.getByRole('heading', { name: 'Orchard picnic' }),
  ).toBeVisible();

  await page.reload();
  const journal = page.getByRole('button', {
    name: 'Open Maya’s field journal',
  });
  await journal.click();
  await sheet.getByRole('button', { name: 'Take Iona’s ferry' }).click();
  await ferry.getByRole('button', { name: 'Board the ferry' }).click();
  await ferry.getByRole('button', { name: 'Trace the mooring ring' }).click();
  await expect(
    ferry.getByRole('heading', { name: 'The mooring ring' }),
  ).toBeVisible();
  await ferry.getByRole('button', { name: 'Return to shore' }).click();
  await expect(
    page.getByRole('dialog', { name: 'Maya’s journal' }),
  ).toBeVisible();
  await sheet.getByRole('button', { name: 'Close panel' }).click();
  await expect(
    pinned.getByRole('heading', { name: 'Orchard picnic' }),
  ).toBeVisible();
  await page.reload();
  await journal.click();
  await sheet.getByRole('button', { name: 'Read the landing chart' }).click();
  await expect(
    ferry.getByRole('heading', { name: 'The mooring ring' }),
  ).toBeVisible();
  await expect(ferry.getByRole('blockquote')).toContainText(
    'Approach from downstream',
  );
});

test('on a 320px map, trading bread for apples leads straight onto the ferry and back to shore', async ({
  page,
}) => {
  const { createTown, applyAction } = await import('../../lib/town/simulation');
  const now = Date.now();
  const batch = applyAction(
    createTown(now - 60000),
    { type: 'produce', plot: 2 },
    now - 50000,
  );
  const harvest = applyAction(
    batch.town,
    { type: 'collect', plot: 2 },
    now - 1000,
  );
  expect(harvest.ok, harvest.message).toBe(true);
  await page.addInitScript((raw) => {
    if (!localStorage.getItem('willowbrook-town-v1'))
      localStorage.setItem('willowbrook-town-v1', raw);
  }, JSON.stringify(harvest.town));
  await page.setViewportSize({ width: 320, height: 600 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Hide story', exact: true }).click();
  const iona = page.getByRole('button', {
    name: 'Meet Iona · Bread for the ferry',
  });
  // A returning player's camera follows Maya. Pan to the station before meeting Iona.
  const map = page.getByRole('button', { name: /Pan with arrow keys or drag/ });
  const bounds = await iona.boundingBox();
  const steps = Math.round((bounds!.x + bounds!.width / 2 - 160) / 80);
  for (let i = 0; i < Math.abs(steps); i++)
    await map.press(steps > 0 ? 'ArrowRight' : 'ArrowLeft');
  await expect(iona).toBeInViewport({ ratio: 0.8 });
  await iona.click();
  await page
    .getByRole('complementary', { name: 'Pinned resident order' })
    .getByRole('button', { name: 'Trade for 2 apples + 36 coins' })
    .click();
  const ferry = page.getByRole('dialog', { name: 'The lost landing' });
  await ferry.getByRole('button', { name: 'Board the ferry' }).click();
  await ferry.getByRole('button', { name: 'Read the tide marks' }).click();
  await expect(
    ferry.getByRole('heading', { name: 'The tide marks' }),
  ).toBeVisible();
  await expect(ferry.getByRole('blockquote')).toContainText(
    'Land on a falling tide',
  );
  await page.screenshot({ path: '/private/tmp/wb-ferry-landing-phone.png' });
  await ferry.getByRole('button', { name: 'Return to shore' }).click();
  await expect(ferry).toHaveCount(0);
  await expect(
    page.getByRole('region', { name: 'Riverbend interactive map' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Meet Iona · Bread for the ferry' }),
  ).toHaveCount(0);
});
